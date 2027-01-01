import {
  clipWith,
  frenchGong,
  mainRecordings,
  pathsOf,
  type Voice,
} from "./catalogue";
import { isGong, type Block, type ClipBlock } from "./model";
import { RecordingError, Recordings } from "./recordings";
import { Background, doorsShutOf, endlessLoop } from "./acoustics/background";
import {
  directLine,
  faultMidway,
  faultOf,
  faultyLine,
  playbackOf,
  type FaultyLine,
} from "./acoustics/faults";
import { sourcesOf } from "./acoustics/hanging";
import { plugOf, type Plug } from "./acoustics/plug";
import { acousticsOf, limiterOf, type Acoustics } from "./acoustics/room";
import {
  beds,
  stationSounds,
  trainMoveOf,
  trains,
  type Sound,
} from "./acoustics/scenes";
import {
  noisyPlaceOf,
  roomOf,
  type Fault,
  type SoundSettings,
} from "./acoustics/settings";
import { frenchGongRate, frenchGongSamples } from "./synthesis";
import { timingOf, type Heard } from "./timing";
import { changeVolume } from "./volume";
import { partOfRecording } from "./partOfRecording";

const leadSeconds = 0.05;
const keptSounds = 300;
const levelBoost = 3;
const silenceRate = 8000;
const retryAfterMs = 10_000;

export type SoundState = "loading" | "ready" | "missing" | "offline";

type Problem = "offline" | "unreadable";

export interface PlayerState {
  playing: string | null;
  isPlaying: boolean;
  fault: Fault | null;
  isBackgroundAudible: boolean;
  isStationOpen: boolean;
  sounds: ReadonlyMap<string, SoundState>;
  problem: Problem | null;
}

export function soundKey(block: ClipBlock): string {
  const hasTones = clipWith(block.key)?.hasTones ?? false;
  return hasTones ? `${block.key}|${block.tone}` : block.key;
}

interface Failure {
  block: ClipBlock;
  state: "missing" | "offline";
  problem: Problem | null;
  at: number;
}

interface Wiring {
  speech: GainNode;
  gong: GainNode;
  disturbances: AudioScheduledSourceNode[];
  end: number;
}

interface Run {
  fault: Fault | null;
  wiring: Wiring | null;
  sources: AudioScheduledSourceNode[];
  finish: () => void;
}

function failureOf(block: ClipBlock, error: unknown): Failure {
  const at = Date.now();
  const problem =
    error instanceof RecordingError ? error.problem : "unreadable";
  if (problem === "missing") {
    return { block, state: "missing", problem: null, at };
  }
  const isRecordingError = error instanceof RecordingError;
  const isFurtherVoice = clipWith(block.key)?.voice != null;
  return {
    block,
    state: isRecordingError ? "offline" : "missing",
    problem: isFurtherVoice ? null : problem,
    at,
  };
}

function clipBlocksOf(blocks: readonly Block[]): ClipBlock[] {
  return blocks.filter((block) => block.kind === "clip");
}

function silenceOf(context: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.round(seconds * silenceRate));
  return context.createBuffer(1, length, silenceRate);
}

export async function heardOf(
  player: Pick<AnnouncementPlayer, "soundOf">,
  blocks: readonly Block[],
): Promise<Heard[]> {
  const sounds = await Promise.all(
    blocks.map(async (block) => ({
      block,
      buffer: await player.soundOf(block),
    })),
  );
  return sounds.flatMap(({ block, buffer }) =>
    buffer === null ? [] : [{ block, buffer }],
  );
}

export class AnnouncementPlayer {
  readonly #recordings = new Map<string, Recordings>();
  readonly #buffers = new Map<string, AudioBuffer>();
  readonly #loading = new Map<string, Promise<AudioBuffer | null>>();
  readonly #failures = new Map<string, Failure>();
  readonly #listeners = new Set<() => void>();
  #prepared: ReadonlySet<string> = new Set();
  #played: ReadonlySet<string> = new Set();
  #context: AudioContext | null = null;
  #voice: AnalyserNode | null = null;
  #acoustics: Acoustics | null = null;
  #sound: SoundSettings = {
    place: "recording",
    loudspeaker: "working",
    hasBackground: false,
  };
  #isStationOpen = false;
  readonly #background = new Background(
    (sound) => this.stationSound(sound),
    () => {
      this.#changed();
    },
  );
  readonly #stationSounds = new Map<string, Promise<AudioBuffer | null>>();
  #stationRecordings: Recordings | null = null;
  #limiter: DynamicsCompressorNode | null = null;
  #plug: Plug | null = null;
  #speaker: GainNode | null = null;
  #volume = 1;
  #run: Run | null = null;
  #playing: string | null = null;
  #snapshot: PlayerState | null = null;
  #isClosed = false;

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  state = (): PlayerState => {
    this.#snapshot ??= {
      playing: this.#playing,
      isPlaying: this.#run !== null,
      fault: this.#run?.fault ?? null,
      isBackgroundAudible: this.#background.isAudible,
      isStationOpen: this.#isStationOpen,
      sounds: this.#soundStates(),
      problem: this.#problem(),
    };
    return this.#snapshot;
  };

  prepare(blocks: readonly Block[]): void {
    const wanted = clipBlocksOf(blocks);
    this.#prepared = new Set(wanted.map(soundKey));
    this.#played = new Set();
    wanted.forEach((block) => void this.soundOf(block));
    if (this.#failures.size > 0) {
      this.#changed();
    }
  }

  soundOf(block: Block): Promise<AudioBuffer | null> {
    if (block.kind === "word" || this.#isClosed) {
      return Promise.resolve(null);
    }
    if (block.kind === "pause") {
      return Promise.resolve(silenceOf(this.#audio(), block.seconds));
    }
    const key = soundKey(block);
    const buffer = this.#buffers.get(key);
    if (buffer !== undefined) {
      this.#buffers.delete(key);
      this.#buffers.set(key, buffer);
      return Promise.resolve(buffer);
    }
    if (this.#failures.has(key)) {
      return Promise.resolve(null);
    }
    return this.#loading.get(key) ?? this.#startLoading(key, block);
  }

  play(blocks: readonly Block[]): Promise<void> {
    if (this.#isClosed) {
      return Promise.resolve();
    }
    this.#stopVoice();
    this.#background.interrupt();
    const context = this.#audio();
    void context.resume().catch(() => undefined);
    this.#played = new Set(clipBlocksOf(blocks).map(soundKey));
    this.#forgetOldFailures();
    this.#prepareScene(blocks);
    return new Promise((finish) => {
      const run: Run = {
        fault: faultOf(this.#sound.loudspeaker),
        wiring: null,
        sources: [],
        finish,
      };
      this.#run = run;
      this.#changed();
      void heardOf(this, blocks).then((heard) => {
        this.#schedule(run, heard);
      });
    });
  }

  stop(): void {
    this.#stopVoice();
    this.#background.stop();
    if (this.#isStationOpen) {
      this.#isStationOpen = false;
      this.#changed();
    }
  }

  openStation(): void {
    this.#isStationOpen = true;
    this.#enterStation();
    this.#changed();
  }

  stationSound(sound: Sound): Promise<AudioBuffer | null> {
    const { path } = sound;
    const known = this.#stationSounds.get(path);
    if (known !== undefined) {
      return known;
    }
    this.#stationRecordings ??= new Recordings(stationSounds);
    const loading = this.#stationRecordings
      .load([path])
      .then((bytes) => this.#decodedStationSound(sound, bytes))
      .catch((error: unknown) => {
        if (error instanceof RecordingError && error.problem !== "missing") {
          setTimeout(() => {
            this.#stationSounds.delete(path);
          }, retryAfterMs);
        }
        return null;
      });
    this.#stationSounds.set(path, loading);
    return loading;
  }

  async #decodedStationSound(
    sound: Sound,
    bytes: ArrayBuffer,
  ): Promise<AudioBuffer | null> {
    if (this.#isClosed) {
      return null;
    }
    const context = this.#audio();
    const recording = await context.decodeAudioData(bytes);
    return sound.isEndless === true
      ? endlessLoop(context, recording, sound)
      : recording;
  }

  #stopVoice(): void {
    const run = this.#run;
    if (run === null) {
      return;
    }
    for (const source of run.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.#finish(run);
  }

  retry(): void {
    const failed = [...this.#failures.values()].filter(({ block }) =>
      this.#isUsed(soundKey(block)),
    );
    this.#failures.clear();
    this.#changed();
    failed.forEach(({ block }) => void this.soundOf(block));
  }

  setVolume(volume: number): void {
    this.#volume = volume;
    if (this.#speaker !== null) {
      this.#speaker.gain.value = volume;
    }
  }

  setSound(sound: SoundSettings): void {
    const before = this.#sound;
    const isMoving =
      before.place !== sound.place ||
      roomOf(before) !== roomOf(sound) ||
      (before.loudspeaker === "working") !== (sound.loudspeaker === "working");
    const isChanging = isMoving || before.hasBackground !== sound.hasBackground;
    this.#sound = sound;
    if (isMoving && this.#context !== null && this.#voice !== null) {
      this.#enterPlace(this.#context, this.#voice);
    }
    if (before.loudspeaker !== sound.loudspeaker) {
      this.#swapLoudspeaker(faultOf(sound.loudspeaker));
    }
    if (isChanging) {
      this.#background.stop();
      this.#enterStation();
    }
  }

  #swapLoudspeaker(fault: Fault | null): void {
    const run = this.#run;
    if (run === null) {
      return;
    }
    const { wiring } = run;
    if (wiring === null) {
      run.fault = fault;
      this.#changed();
      return;
    }
    run.fault = faultMidway(fault);
    this.#plugBackIn();
    wiring.disturbances.forEach((source) => {
      source.stop();
      source.disconnect();
    });
    wiring.speech.disconnect();
    wiring.gong.disconnect();
    const context = this.#audio();
    this.#connectLine(context, run, wiring, context.currentTime);
    this.#changed();
  }

  #connectLine(
    context: AudioContext,
    run: Run,
    wiring: Wiring,
    begin: number,
  ): FaultyLine {
    const line = this.#lineOf(context, run.fault, begin, wiring.end);
    wiring.speech.connect(line.speech);
    wiring.gong.connect(line.gong);
    wiring.disturbances = line.sources;
    run.sources.push(...line.sources);
    return line;
  }

  #lineOf(
    context: AudioContext,
    fault: Fault | null,
    begin: number,
    end: number,
  ): FaultyLine {
    const voice = this.#voiceOf(context);
    if (fault === null || end <= begin) {
      return directLine(voice);
    }
    if (fault === "plug") {
      this.#turnPlug(context, begin, end - begin);
    }
    return faultyLine(context, fault, { begin, end }, voice);
  }

  level = (): number => {
    if (this.#run === null || this.#voice === null) {
      return 0;
    }
    const samples = new Float32Array(this.#voice.fftSize);
    this.#voice.getFloatTimeDomainData(samples);
    const power = samples.reduce((sum, sample) => sum + sample * sample, 0);
    return Math.min(1, levelBoost * Math.sqrt(power / samples.length));
  };

  close(): void {
    if (this.#isClosed) {
      return;
    }
    this.#listeners.clear();
    this.stop();
    this.#isClosed = true;
    this.#recordings.forEach((recordings) => {
      recordings.close();
    });
    this.#stationRecordings?.close();
    this.#stationSounds.clear();
    this.#buffers.clear();
    void this.#context?.close().catch(() => undefined);
  }

  #isUsed(key: string): boolean {
    return this.#prepared.has(key) || this.#played.has(key);
  }

  #forgetOldFailures(): void {
    for (const key of this.#played) {
      const failure = this.#failures.get(key);
      if (
        failure?.state === "offline" &&
        Date.now() - failure.at >= retryAfterMs
      ) {
        this.#failures.delete(key);
      }
    }
  }

  #audio(): AudioContext {
    this.#context ??= new AudioContext();
    return this.#context;
  }

  #speakerOf(context: AudioContext): GainNode {
    if (this.#speaker === null) {
      this.#speaker = context.createGain();
      this.#speaker.gain.value = this.#volume;
      this.#speaker.connect(context.destination);
    }
    return this.#speaker;
  }

  #limiterOf(context: AudioContext): DynamicsCompressorNode {
    if (this.#limiter === null) {
      this.#limiter = limiterOf(context);
      this.#limiter.connect(this.#speakerOf(context));
    }
    return this.#limiter;
  }

  #turnPlug(context: AudioContext, begin: number, seconds: number): void {
    const plug = plugOf(context, begin, seconds);
    const limiter = this.#limiterOf(context);
    limiter.disconnect();
    limiter.connect(plug.input);
    plug.output.connect(this.#speakerOf(context));
    this.#plug = plug;
  }

  #plugBackIn(): void {
    if (this.#plug === null || this.#context === null) {
      return;
    }
    const limiter = this.#limiterOf(this.#context);
    limiter.disconnect();
    limiter.connect(this.#speakerOf(this.#context));
    this.#plug.sources.forEach((source) => {
      source.stop();
    });
    this.#plug.output.disconnect();
    this.#plug = null;
  }

  #enterStation(): void {
    const place = noisyPlaceOf(this.#sound);
    if (!this.#isStationOpen || place === null) {
      return;
    }
    const context = this.#audio();
    void context.resume().catch(() => undefined);
    void this.#background.stay(context, this.#limiterOf(context), place);
  }

  #prepareScene(blocks: readonly Block[]): void {
    const place = noisyPlaceOf(this.#sound);
    if (place === null || blocks.length < 2) {
      return;
    }
    void this.stationSound(beds[place]);
    const move = trainMoveOf(blocks);
    if (move !== null) {
      void this.stationSound(trains[move]);
      void doorsShutOf((sound) => this.stationSound(sound), move);
    }
  }

  #playScene(
    context: AudioContext,
    heard: readonly Heard[],
    speechEnd: number,
  ): void {
    const isOnlyListening = heard.length < 2;
    const place = noisyPlaceOf(this.#sound);
    if (isOnlyListening || place === null) {
      return;
    }
    void this.#background.play(
      context,
      this.#limiterOf(context),
      place,
      trainMoveOf(heard.map(({ block }) => block)),
      speechEnd,
    );
  }

  #voiceOf(context: AudioContext): AnalyserNode {
    if (this.#voice === null) {
      this.#voice = context.createAnalyser();
      this.#voice.fftSize = 1024;
      this.#enterPlace(context, this.#voice);
    }
    return this.#voice;
  }

  #enterPlace(context: AudioContext, voice: AnalyserNode): void {
    voice.disconnect();
    this.#acoustics?.output.disconnect();
    this.#acoustics = acousticsOf(context, roomOf(this.#sound));
    voice.connect(this.#acoustics.input);
    this.#acoustics.output.connect(
      this.#sound.place === "recording" && this.#sound.loudspeaker === "working"
        ? this.#speakerOf(context)
        : this.#limiterOf(context),
    );
  }

  #startLoading(key: string, block: ClipBlock): Promise<AudioBuffer | null> {
    const loading = this.#load(block).then(
      (buffer) => {
        this.#loading.delete(key);
        if (this.#isClosed) {
          return null;
        }
        this.#keep(key, buffer);
        this.#changed();
        return buffer;
      },
      (error: unknown) => {
        this.#loading.delete(key);
        if (!this.#isClosed) {
          this.#failures.set(key, failureOf(block, error));
          this.#changed();
        }
        return null;
      },
    );
    this.#loading.set(key, loading);
    this.#changed();
    return loading;
  }

  async #load(block: ClipBlock): Promise<AudioBuffer> {
    const clip = clipWith(block.key);
    if (clip === null) {
      throw new RecordingError("missing");
    }
    if (clip.key === frenchGong) {
      const samples = frenchGongSamples();
      const buffer = this.#audio().createBuffer(
        1,
        samples.length,
        frenchGongRate,
      );
      buffer.getChannelData(0).set(samples);
      return buffer;
    }
    const bytes = await this.#recordingsOf(clip.voice).load(
      pathsOf(clip, block.tone),
    );
    if (this.#isClosed) {
      throw new RecordingError("unreadable");
    }
    const recording = await this.#audio().decodeAudioData(bytes);
    if (clip.voice?.decibels !== undefined) {
      changeVolume(recording, clip.voice.decibels);
    }
    return clip.part === undefined
      ? recording
      : partOfRecording(recording, clip.part);
  }

  #recordingsOf(voice: Voice | null): Recordings {
    const set = voice ?? mainRecordings;
    const known = this.#recordings.get(set.folder);
    if (known !== undefined) {
      return known;
    }
    const made = new Recordings(set);
    this.#recordings.set(set.folder, made);
    return made;
  }

  #keep(key: string, buffer: AudioBuffer): void {
    this.#buffers.set(key, buffer);
    for (const old of this.#buffers.keys()) {
      if (this.#buffers.size <= keptSounds) {
        return;
      }
      if (old !== key && !this.#prepared.has(old)) {
        this.#buffers.delete(old);
      }
    }
  }

  #schedule(run: Run, heard: readonly Heard[]): void {
    if (this.#run !== run) {
      return;
    }
    const [first] = heard;
    if (first === undefined) {
      this.#finish(run);
      return;
    }
    const context = this.#audio();
    const { pieces, end } = playbackOf(run.fault, heard, timingOf(heard));
    const begin = context.currentTime + leadSeconds;
    const wiring: Wiring = {
      speech: context.createGain(),
      gong: context.createGain(),
      disturbances: [],
      end: begin + end,
    };
    run.wiring = wiring;
    const line = this.#connectLine(context, run, wiring, begin);
    heard.forEach(({ block, buffer }, index) => {
      const sources = sourcesOf(
        context,
        buffer,
        pieces[index] ?? [],
        begin,
        isGong(block) ? wiring.gong : wiring.speech,
        line.hall,
      );
      const last = sources.at(-1);
      if (last !== undefined) {
        last.onended = () => {
          const next = heard[index + 1];
          if (next === undefined) {
            this.#finish(run);
          } else {
            this.#playing = next.block.id;
            this.#changed();
          }
        };
      }
      run.sources.push(...sources);
    });
    this.#playScene(context, heard, begin + end);
    this.#playing = first.block.id;
    this.#changed();
  }

  #finish(run: Run): void {
    this.#plugBackIn();
    this.#run = null;
    this.#playing = null;
    this.#changed();
    run.finish();
  }

  #soundStates(): ReadonlyMap<string, SoundState> {
    const states = new Map<string, SoundState>();
    for (const key of this.#buffers.keys()) {
      states.set(key, "ready");
    }
    for (const key of this.#loading.keys()) {
      states.set(key, "loading");
    }
    for (const [key, { state }] of this.#failures) {
      states.set(key, state);
    }
    return states;
  }

  #problem(): Problem | null {
    const isAnySoundThere = [
      ...this.#buffers.keys(),
      ...this.#loading.keys(),
    ].some((key) => key !== frenchGong && this.#isUsed(key));
    if (isAnySoundThere) {
      return null;
    }
    const problems = Array.from(this.#failures, ([key, { problem }]) =>
      this.#isUsed(key) ? problem : null,
    );
    if (problems.includes("unreadable")) {
      return "unreadable";
    }
    return problems.includes("offline") ? "offline" : null;
  }

  #changed(): void {
    this.#snapshot = null;
    this.#listeners.forEach((listener) => {
      listener();
    });
  }
}
