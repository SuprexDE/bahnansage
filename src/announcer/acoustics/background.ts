import {
  beds,
  doorsCloseAfter,
  doorsShut,
  trains,
  type Sound,
  type TrainMove,
} from "./scenes";
import { doorSignalOf } from "./doorSignal";
import type { NoisyPlace } from "./settings";

const loopOverlap = 2;
const fadeIn = 0.8;
const fadeOut = 3;
const trainFade = 1.5;
const doorFade = 0.03;
const trainAfterSpeech = 1.2;
const quickFade = 0.4;
const longestStay = 24 * 60 * 60;

export type LoadSound = (sound: Sound) => Promise<AudioBuffer | null>;

export async function doorsShutOf(
  load: LoadSound,
  move: TrainMove | null,
): Promise<AudioBuffer | null> {
  return move === null || doorsCloseAfter[move] === null
    ? null
    : load(doorsShut);
}

export function endlessLoop(
  context: BaseAudioContext,
  recording: AudioBuffer,
  { from, to }: Sound,
): AudioBuffer {
  const rate = recording.sampleRate;
  const first = Math.round(from * rate);
  const last = Math.min(recording.length, Math.round(to * rate));
  const overlap = Math.round(loopOverlap * rate);
  const length = Math.max(1, last - first - overlap);
  const loop = context.createBuffer(recording.numberOfChannels, length, rate);
  for (let channel = 0; channel < recording.numberOfChannels; channel += 1) {
    const read = recording.getChannelData(channel);
    const written = loop.getChannelData(channel);
    written.set(read.subarray(first, first + length));
    for (let index = 0; index < Math.min(overlap, length); index += 1) {
      const share = index / overlap;
      const ending = read[first + length + index] ?? 0;
      written[index] =
        (written[index] ?? 0) * Math.sqrt(share) +
        ending * Math.sqrt(1 - share);
    }
  }
  return loop;
}

interface Playing {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

function connected(
  context: BaseAudioContext,
  output: AudioNode,
  buffer: AudioBuffer,
): Playing {
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  gain.gain.value = 0;
  source.connect(gain);
  gain.connect(output);
  return { source, gain };
}

export function startBed(
  context: BaseAudioContext,
  output: AudioNode,
  loop: AudioBuffer,
  place: NoisyPlace,
  begin: number,
): Playing {
  const bed = beds[place];
  const playing = connected(context, output, loop);
  playing.source.loop = true;
  playing.gain.gain.setValueAtTime(0, begin);
  playing.gain.gain.linearRampToValueAtTime(bed.loudness, begin + fadeIn);
  playing.source.start(begin);
  return playing;
}

export function endBed(
  { source, gain }: Playing,
  place: NoisyPlace,
  end: number,
): void {
  const { loudness } = beds[place];
  gain.gain.setValueAtTime(loudness, Math.max(0, end - fadeOut));
  gain.gain.linearRampToValueAtTime(0, end);
  source.stop(end);
}

export function trainStart(speechEnd: number): number {
  return speechEnd + trainAfterSpeech;
}

export function sceneEnd(speechEnd: number, move: TrainMove | null): number {
  if (move === null) {
    return speechEnd + fadeOut;
  }
  const { from, to } = trains[move];
  return trainStart(speechEnd) + to - from + fadeOut / 2;
}

function startSound(
  context: BaseAudioContext,
  output: AudioNode,
  recording: AudioBuffer,
  { from, to, loudness }: Sound,
  at: number,
  fade: number,
): Playing {
  const seconds = Math.min(to, recording.duration) - from;
  const playing = connected(context, output, recording);
  const { gain } = playing.gain;
  gain.setValueAtTime(0, at);
  gain.linearRampToValueAtTime(loudness, at + fade);
  gain.setValueAtTime(loudness, at + seconds - fade);
  gain.linearRampToValueAtTime(0, at + seconds);
  playing.source.start(at, from, seconds);
  return playing;
}

export function startTrain(
  context: BaseAudioContext,
  output: AudioNode,
  recording: AudioBuffer,
  move: TrainMove,
  at: number,
): Playing {
  return startSound(context, output, recording, trains[move], at, trainFade);
}

export function startDoors(
  context: BaseAudioContext,
  output: AudioNode,
  shut: AudioBuffer | null,
  move: TrainMove,
  trainAt: number,
): Train[] {
  const after = doorsCloseAfter[move];
  if (after === null) {
    return [];
  }
  const at = trainAt + after;
  const signal = doorSignalOf(context);
  const signalled = connected(context, output, signal);
  signalled.gain.gain.value = 1;
  signalled.source.start(at);
  const signals = [{ playing: signalled, at }];
  if (shut === null) {
    return signals;
  }
  const shutAt = at + signal.duration;
  const playing = startSound(
    context,
    output,
    shut,
    doorsShut,
    shutAt,
    doorFade,
  );
  return [...signals, { playing, at: shutAt }];
}

function fadeTo(
  { gain }: Playing,
  loudness: number,
  now: number,
  seconds: number,
): void {
  const { value } = gain.gain;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(value, now);
  gain.gain.linearRampToValueAtTime(loudness, now + seconds);
}

interface Train {
  playing: Playing;
  at: number;
}

export class Background {
  readonly #load: LoadSound;
  readonly #changed: () => void;
  readonly #trains = new Set<Train>();
  #bed: Playing | null = null;
  #wantedPlace: NoisyPlace | null = null;
  #scene = 0;
  #isStaying = false;

  constructor(load: LoadSound, changed: () => void) {
    this.#load = load;
    this.#changed = changed;
  }

  get isAudible(): boolean {
    return this.#bed !== null || this.#trains.size > 0;
  }

  async stay(
    context: AudioContext,
    output: AudioNode,
    place: NoisyPlace,
  ): Promise<void> {
    this.#isStaying = true;
    await this.#keepBed(context, output, place);
  }

  async play(
    context: AudioContext,
    output: AudioNode,
    place: NoisyPlace,
    move: TrainMove | null,
    speechEnd: number,
  ): Promise<void> {
    this.#scene += 1;
    const scene = this.#scene;
    const [, recording, shut] = await Promise.all([
      this.#keepBed(context, output, place),
      move === null ? null : this.#load(trains[move]),
      doorsShutOf(this.#load, move),
    ]);
    if (scene !== this.#scene) {
      return;
    }
    const now = context.currentTime;
    const at = trainStart(speechEnd);
    const heardMove = recording !== null && at > now ? move : null;
    if (recording !== null && heardMove !== null) {
      const playing = startTrain(context, output, recording, heardMove, at);
      this.#follow({ playing, at });
      startDoors(context, output, shut, heardMove, at).forEach((door) => {
        this.#follow(door);
      });
    }
    if (this.#bed !== null && !this.#isStaying) {
      const end = Math.max(sceneEnd(speechEnd, heardMove), now + fadeOut);
      endBed(this.#bed, place, end);
    }
    this.#changed();
  }

  interrupt(): void {
    this.#scene += 1;
    for (const train of this.#trains) {
      if (train.at > train.playing.source.context.currentTime) {
        train.playing.source.stop();
        train.playing.gain.disconnect();
        this.#trains.delete(train);
      }
    }
    if (this.#isStaying) {
      return;
    }
    this.#wantedPlace = null;
    if (this.#bed !== null) {
      const now = this.#bed.source.context.currentTime;
      fadeTo(this.#bed, 0, now, fadeOut);
      this.#bed.source.stop(now + fadeOut);
    }
  }

  stop(): void {
    this.#scene += 1;
    this.#isStaying = false;
    this.#wantedPlace = null;
    if (!this.isAudible) {
      return;
    }
    const all = Array.from(this.#trains, ({ playing }) => playing);
    if (this.#bed !== null) {
      all.push(this.#bed);
    }
    for (const playing of all) {
      const now = playing.source.context.currentTime;
      fadeTo(playing, 0, now, quickFade);
      playing.source.stop(now + quickFade);
    }
    this.#trains.clear();
    this.#bed = null;
    this.#changed();
  }

  async #keepBed(
    context: AudioContext,
    output: AudioNode,
    place: NoisyPlace,
  ): Promise<void> {
    this.#wantedPlace = place;
    if (this.#bed === null) {
      const loop = await this.#load(beds[place]);
      if (loop === null || this.#wantedPlace !== place) {
        return;
      }
      this.#bed ??= this.#madeBed(context, output, loop, place);
      this.#changed();
      return;
    }
    const now = context.currentTime;
    fadeTo(this.#bed, beds[place].loudness, now, fadeIn);
    this.#bed.source.stop(now + longestStay);
  }

  #madeBed(
    context: AudioContext,
    output: AudioNode,
    loop: AudioBuffer,
    place: NoisyPlace,
  ): Playing {
    const playing = startBed(context, output, loop, place, context.currentTime);
    playing.source.onended = () => {
      playing.gain.disconnect();
      if (this.#bed === playing) {
        this.#bed = null;
        this.#changed();
      }
    };
    return playing;
  }

  #follow(train: Train): void {
    this.#trains.add(train);
    train.playing.source.onended = () => {
      train.playing.gain.disconnect();
      if (this.#trains.delete(train)) {
        this.#changed();
      }
    };
  }
}
