import {
  connectInARow,
  filterOf,
  gainOf,
  overdriven,
  repeatableNoise,
} from "./nodes";
import type { NoisyPlace, Place } from "./settings";

interface Loudspeaker {
  after: number;
  loudness: number;
  side: number;
}

interface Room {
  seconds: number;
  firstReflection: number;
  brightAtStart: number;
  brightAtEnd: number;
  wet: number;
  lowest: number;
  highest: number;
  presence: number;
  drive: number;
  loudspeakers: readonly Loudspeaker[];
}

const rooms: Record<NoisyPlace, Room> = {
  platform: {
    seconds: 1.3,
    firstReflection: 0.024,
    brightAtStart: 3800,
    brightAtEnd: 900,
    wet: 0.2,
    lowest: 260,
    highest: 6200,
    presence: 4,
    drive: 1.6,
    loudspeakers: [
      { after: 0.041, loudness: 0.34, side: -0.6 },
      { after: 0.087, loudness: 0.2, side: 0.7 },
      { after: 0.176, loudness: 0.09, side: -0.3 },
    ],
  },
  hall: {
    seconds: 3.6,
    firstReflection: 0.038,
    brightAtStart: 3200,
    brightAtEnd: 500,
    wet: 0.5,
    lowest: 220,
    highest: 5600,
    presence: 3,
    drive: 1.4,
    loudspeakers: [
      { after: 0.058, loudness: 0.36, side: 0.6 },
      { after: 0.121, loudness: 0.24, side: -0.7 },
      { after: 0.214, loudness: 0.13, side: 0.3 },
    ],
  },
  underground: {
    seconds: 2.1,
    firstReflection: 0.011,
    brightAtStart: 5200,
    brightAtEnd: 1100,
    wet: 0.42,
    lowest: 320,
    highest: 5200,
    presence: 5,
    drive: 2.2,
    loudspeakers: [
      { after: 0.029, loudness: 0.4, side: -0.4 },
      { after: 0.063, loudness: 0.26, side: 0.4 },
    ],
  },
};

const reflectionsPerSide = 9;
const tailLoudness = 0.32;
const headroom = 0.8;
const quietEnding = Math.log(1000);

function addReflections(
  samples: Float32Array,
  room: Room,
  rate: number,
  noise: () => number,
): void {
  for (let index = 0; index < reflectionsPerSide; index += 1) {
    const spread = index * 0.011 + (noise() + 1) * 0.005;
    const at = Math.round((room.firstReflection + spread) * rate);
    const direction = index % 2 === 0 ? 1 : -1;
    const loudness = (0.9 * direction) / (1 + index * 0.55);
    samples[at] = (samples[at] ?? 0) + loudness;
  }
}

function addTail(
  samples: Float32Array,
  room: Room,
  rate: number,
  noise: () => number,
): void {
  const begin = Math.round(room.firstReflection * rate);
  const darkening = Math.log(room.brightAtEnd / room.brightAtStart);
  let dampened = 0;
  for (let index = begin; index < samples.length; index += 1) {
    const time = (index - begin) / rate;
    const share = time / room.seconds;
    const brightness = room.brightAtStart * Math.exp(darkening * share);
    const follow = 1 - Math.exp((-2 * Math.PI * brightness) / rate);
    dampened += follow * (noise() - dampened);
    const buildUp = Math.min(1, time / 0.05);
    const fading = Math.exp(-quietEnding * share);
    samples[index] =
      (samples[index] ?? 0) + tailLoudness * buildUp * fading * dampened;
  }
}

function impulseOf(context: BaseAudioContext, room: Room): AudioBuffer {
  const rate = context.sampleRate;
  const length = Math.ceil((room.seconds + room.firstReflection) * rate);
  const impulse = context.createBuffer(2, length, rate);
  for (let side = 0; side < 2; side += 1) {
    const samples = impulse.getChannelData(side);
    const noise = repeatableNoise(40_003 + side * 7919);
    addReflections(samples, room, rate, noise);
    addTail(samples, room, rate, noise);
  }
  return impulse;
}

function hornOf(context: BaseAudioContext, room: Room): AudioNode[] {
  const shaper = context.createWaveShaper();
  shaper.curve = overdriven(room.drive);
  return [
    filterOf(context, "highpass", room.lowest),
    shaper,
    filterOf(context, "highpass", room.lowest * 0.8),
    filterOf(context, "peaking", 1900, room.presence),
    filterOf(context, "lowpass", room.highest),
  ];
}

export function limiterOf(context: BaseAudioContext): DynamicsCompressorNode {
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 3;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  return limiter;
}

export function secondsOfEcho(place: Place): number {
  return place === "recording" ? 0 : rooms[place].seconds + 0.25;
}

export function reverbOf(
  context: BaseAudioContext,
  place: NoisyPlace,
): ConvolverNode {
  const reverb = context.createConvolver();
  reverb.buffer = impulseOf(context, rooms[place]);
  return reverb;
}

export interface Acoustics {
  input: AudioNode;
  output: AudioNode;
}

export function acousticsOf(
  context: BaseAudioContext,
  place: Place,
): Acoustics {
  if (place === "recording") {
    const plain = context.createGain();
    return { input: plain, output: plain };
  }
  const room = rooms[place];
  const input = gainOf(context, 1);
  const spoken = gainOf(context, 0.6);
  const output = gainOf(context, headroom);
  connectInARow([input, ...hornOf(context, room), spoken, output]);

  const air = reverbOf(context, place);
  connectInARow([spoken, air, gainOf(context, room.wet), output]);

  for (const { after, loudness, side } of room.loudspeakers) {
    const delay = context.createDelay(1);
    delay.delayTime.value = after;
    const distance = filterOf(context, "lowpass", room.highest * 0.6);
    const panner = context.createStereoPanner();
    panner.pan.value = side;
    connectInARow([
      spoken,
      delay,
      distance,
      gainOf(context, loudness),
      panner,
      output,
    ]);
    panner.connect(air);
  }
  return { input, output };
}
