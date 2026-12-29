const sampleRate = 44_100;
const seconds = 3.2;

interface Note {
  hertz: number;
  at: number;
  loudness: number;
}

const notes: readonly Note[] = [
  { hertz: 523.25, at: 0, loudness: 0.7 },
  { hertz: 783.99, at: 0.17, loudness: 0.8 },
  { hertz: 987.77, at: 0.34, loudness: 0.8 },
  { hertz: 880, at: 0.62, loudness: 1 },
  { hertz: 1174.66, at: 0.62, loudness: 0.45 },
];

const partials = [
  { multiple: 1, loudness: 1, fading: 1.6 },
  { multiple: 2.003, loudness: 0.35, fading: 2.6 },
  { multiple: 3.01, loudness: 0.12, fading: 4.5 },
  { multiple: 0.5, loudness: 0.18, fading: 1.2 },
];

function noteAt({ hertz, at, loudness }: Note, time: number): number {
  const age = time - at;
  if (age < 0) {
    return 0;
  }
  const attack = Math.min(1, age / 0.012);
  const vibrato = Math.sin(2 * Math.PI * 5 * age) * 0.0015 * age;
  const phase = 2 * Math.PI * hertz * (1 + vibrato) * age;
  const sum = partials.reduce(
    (total, partial) =>
      total +
      partial.loudness *
        Math.exp(-partial.fading * age) *
        Math.sin(phase * partial.multiple),
    0,
  );
  return attack * loudness * sum;
}

export function frenchGongSamples(): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(sampleRate * seconds));
  let loudest = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const time = index / sampleRate;
    const fadeOut = Math.min(1, (seconds - time) / 0.4);
    const value =
      fadeOut * notes.reduce((total, note) => total + noteAt(note, time), 0);
    samples[index] = value;
    loudest = Math.max(loudest, Math.abs(value));
  }
  return samples.map((value) => (value / loudest) * 0.6);
}

export const frenchGongRate = sampleRate;
