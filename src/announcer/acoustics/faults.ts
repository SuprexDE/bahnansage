import {
  connectInARow,
  filterOf,
  gainOf,
  overdriven,
  repeatableNoise,
  shareOf,
} from "./nodes";
import { reverbOf, secondsOfEcho } from "./room";
import type { Heard, Timing } from "../timing";
import { hanging, undisturbed, type Playback } from "./hanging";
import type { Fault, Loudspeaker } from "./settings";

interface Span {
  begin: number;
  end: number;
}

export interface FaultyLine {
  speech: AudioNode;
  gong: AudioNode;
  hall: AudioNode | null;
  sources: AudioScheduledSourceNode[];
}

const hallLoudness = 0.4;
const clippedAt = 0.3;
const hissLoudness = 0.035;
const hissFade = 0.08;

export function faultOf(loudspeaker: Loudspeaker): Fault | null {
  return loudspeaker === "working" ? null : loudspeaker;
}

export function faultMidway(fault: Fault | null): Fault | null {
  return fault === "hanging" ? null : fault;
}

export function playbackOf(
  fault: Fault | null,
  heard: readonly Heard[],
  timing: Timing,
): Playback {
  return fault === "hanging"
    ? hanging(heard, timing)
    : undisturbed(heard, timing);
}

function mufflingOf(context: BaseAudioContext, hertz: number): AudioNode[] {
  return [
    filterOf(context, "lowpass", hertz),
    filterOf(context, "lowpass", hertz),
    filterOf(context, "lowpass", hertz),
  ];
}

function clipperOf(context: BaseAudioContext, drive: number): WaveShaperNode {
  const shaper = context.createWaveShaper();
  shaper.curve = overdriven(drive);
  shaper.oversample = "4x";
  return shaper;
}

function chained(nodes: readonly AudioNode[], output: AudioNode): AudioNode {
  connectInARow([...nodes, output]);
  return nodes[0] ?? output;
}

function smeared(
  context: BaseAudioContext,
  delays: readonly number[],
  output: AudioNode,
): AudioNode {
  const input = gainOf(context, 1);
  input.connect(output);
  for (const seconds of delays) {
    const delay = context.createDelay(1);
    delay.delayTime.value = seconds;
    connectInARow([input, delay, gainOf(context, 0.8), output]);
  }
  return input;
}

function played(
  context: BaseAudioContext,
  samples: Float32Array<ArrayBuffer>,
  begin: number,
  output: AudioNode,
): AudioBufferSourceNode {
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.copyToChannel(samples, 0);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(output);
  source.start(begin);
  return source;
}

function samplesFor(
  context: BaseAudioContext,
  seconds: number,
): Float32Array<ArrayBuffer> {
  return new Float32Array(Math.ceil(seconds * context.sampleRate));
}

function addBursts(
  samples: Float32Array,
  rate: number,
  noise: () => number,
  { perSecond, seconds, loudness, brightness }: Burst,
): void {
  const count = Math.round((samples.length / rate) * perSecond);
  for (let index = 0; index < count; index += 1) {
    const begin = Math.floor(shareOf(noise) * samples.length);
    const length = Math.ceil(seconds * (0.4 + shareOf(noise)) * rate);
    const peak = loudness * (0.4 + 0.6 * shareOf(noise));
    const end = Math.min(samples.length, begin + length);
    let level = 0;
    for (let at = begin; at < end; at += 1) {
      level += brightness * (noise() - level);
      const fading = Math.exp((-5 * (at - begin)) / length);
      samples[at] = (samples[at] ?? 0) + peak * fading * level;
    }
  }
}

interface Burst {
  perSecond: number;
  seconds: number;
  loudness: number;
  brightness: number;
}

const thump: Burst = {
  perSecond: 1.3,
  seconds: 0.12,
  loudness: 4,
  brightness: 0.02,
};

function disturbance(
  context: BaseAudioContext,
  { begin, end }: Span,
  noise: () => number,
  bursts: readonly Burst[],
  output: AudioNode,
): AudioBufferSourceNode {
  const samples = samplesFor(context, end - begin);
  for (const burst of bursts) {
    addBursts(samples, context.sampleRate, noise, burst);
  }
  return played(context, samples, begin, output);
}

function whistle(
  context: BaseAudioContext,
  { begin, end }: Span,
  noise: () => number,
  output: AudioNode,
): OscillatorNode {
  const oscillator = context.createOscillator();
  const seconds = Math.min(end - begin, 1.1 + 0.6 * shareOf(noise));
  const hertz = 1900 + 900 * shareOf(noise);
  oscillator.frequency.setValueAtTime(hertz, begin);
  oscillator.frequency.linearRampToValueAtTime(hertz * 1.03, begin + seconds);
  const gain = gainOf(context, 0);
  gain.gain.setValueAtTime(0.0005, begin);
  gain.gain.exponentialRampToValueAtTime(0.16, begin + seconds * 0.75);
  gain.gain.linearRampToValueAtTime(0, begin + seconds);
  connectInARow([oscillator, gain, output]);
  oscillator.start(begin);
  oscillator.stop(begin + seconds);
  return oscillator;
}

function overloaded(
  context: BaseAudioContext,
  span: Span,
  noise: () => number,
  voice: AudioNode,
): FaultyLine {
  const membrane = chained(
    [
      clipperOf(context, 16),
      filterOf(context, "highpass", 140),
      filterOf(context, "peaking", 420, 9),
      filterOf(context, "lowpass", 4200),
      gainOf(context, 0.09),
    ],
    voice,
  );
  const mouth = smeared(context, [0.035], membrane);
  return {
    speech: chained(mufflingOf(context, 2600), mouth),
    gong: chained([clipperOf(context, 4), gainOf(context, 0.5)], voice),
    hall: null,
    sources: [
      disturbance(context, span, noise, [thump], voice),
      whistle(context, span, noise, voice),
    ],
  };
}

function shaperOf(
  context: BaseAudioContext,
  shape: (level: number) => number,
): WaveShaperNode {
  const shaper = context.createWaveShaper();
  shaper.curve = Float32Array.from({ length: 2049 }, (_, index) =>
    shape(index / 1024 - 1),
  );
  return shaper;
}

function rubbingCoil(level: number): number {
  const stuck = 0.035;
  const moved = Math.sign(level) * Math.max(0, Math.abs(level) - stuck);
  return moved > 0 ? Math.tanh(moved * 5) * 0.55 : Math.tanh(moved * 2.2);
}

function rattling(level: number): number {
  const stroke = Math.max(0, level - 0.05);
  return Math.min(1, stroke * 5) ** 1.5;
}

function saggingCone(
  context: BaseAudioContext,
  { begin, end }: Span,
  noise: () => number,
): GainNode {
  const cone = gainOf(context, 1);
  let time = begin + 0.5 + 0.8 * shareOf(noise);
  while (time < end) {
    cone.gain.setTargetAtTime(0.12 + 0.2 * shareOf(noise), time, 0.006);
    time += 0.06 + 0.16 * shareOf(noise);
    cone.gain.setTargetAtTime(0.75 + 0.25 * shareOf(noise), time, 0.012);
    time += 0.6 + 1.3 * shareOf(noise);
  }
  return cone;
}

function rattleOf(
  context: BaseAudioContext,
  { begin, end }: Span,
  noise: () => number,
  cone: AudioNode,
  output: AudioNode,
): AudioBufferSourceNode {
  const tornPaper = gainOf(context, 0);
  cone
    .connect(filterOf(context, "lowpass", 700))
    .connect(gainOf(context, 2))
    .connect(shaperOf(context, rattling))
    .connect(tornPaper.gain);
  connectInARow([
    tornPaper,
    filterOf(context, "highpass", 1100),
    filterOf(context, "peaking", 2400, 8),
    filterOf(context, "lowpass", 4500),
    gainOf(context, 0.45),
    output,
  ]);
  const samples = samplesFor(context, end - begin);
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = noise();
  }
  return played(context, samples, begin, tornPaper);
}

function broken(
  context: BaseAudioContext,
  span: Span,
  noise: () => number,
  voice: AudioNode,
): FaultyLine {
  const box = gainOf(context, 0.8);
  box.connect(voice);
  const cone = saggingCone(context, span, noise);
  connectInARow([
    cone,
    gainOf(context, 1.6),
    shaperOf(context, rubbingCoil),
    filterOf(context, "highpass", 380),
    filterOf(context, "peaking", 850, 11),
    filterOf(context, "peaking", 1900, 5),
    filterOf(context, "lowpass", 2800),
    gainOf(context, 0.4),
    box,
  ]);
  return {
    speech: cone,
    gong: cone,
    hall: null,
    sources: [rattleOf(context, span, noise, cone, box)],
  };
}

function clipped(level: number): number {
  return Math.max(-clippedAt, Math.min(clippedAt, level));
}

function hissOf(
  context: BaseAudioContext,
  { begin, end }: Span,
  noise: () => number,
  output: AudioNode,
): AudioBufferSourceNode {
  const samples = samplesFor(context, end - begin);
  const fading = hissFade * context.sampleRate;
  for (let index = 0; index < samples.length; index += 1) {
    const fromEdge = Math.min(index, samples.length - index);
    const share = Math.min(1, fromEdge / fading);
    samples[index] = hissLoudness * share * noise();
  }
  return played(context, samples, begin, output);
}

function megaphone(
  context: BaseAudioContext,
  span: Span,
  noise: () => number,
  voice: AudioNode,
): FaultyLine {
  const horn = chained(
    [
      filterOf(context, "highpass", 420),
      filterOf(context, "highpass", 420),
      filterOf(context, "peaking", 1700, 7),
      filterOf(context, "lowpass", 2900),
      filterOf(context, "lowpass", 2900),
      gainOf(context, 0.7),
    ],
    voice,
  );
  const microphone = chained(
    [
      filterOf(context, "highpass", 300),
      gainOf(context, 3),
      shaperOf(context, clipped),
    ],
    horn,
  );
  return {
    speech: microphone,
    gong: microphone,
    hall: null,
    sources: [hissOf(context, span, noise, horn)],
  };
}

export function directLine(voice: AudioNode): FaultyLine {
  return { speech: voice, gong: voice, hall: null, sources: [] };
}

function hallOf(context: BaseAudioContext, voice: AudioNode): AudioNode {
  return chained(
    [gainOf(context, hallLoudness), reverbOf(context, "hall")],
    voice,
  );
}

export function secondsOfHall(fault: Fault | null): number {
  return fault === "hanging" ? secondsOfEcho("hall") : 0;
}

export function faultyLine(
  context: BaseAudioContext,
  fault: Fault,
  span: Span,
  voice: AudioNode,
): FaultyLine {
  const noise = repeatableNoise(Math.floor(Math.random() * 0x1_0000_0000));
  switch (fault) {
    case "overloaded":
      return overloaded(context, span, noise, voice);
    case "broken":
      return broken(context, span, noise, voice);
    case "megaphone":
      return megaphone(context, span, noise, voice);
    case "plug":
      return directLine(voice);
    case "hanging":
      return { ...directLine(voice), hall: hallOf(context, voice) };
  }
}
