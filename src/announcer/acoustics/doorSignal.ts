const seconds = 3.6;
const beepsPerSecond = 9;
const beepShare = 0.55;
const hertz = 1896;
const overtones: readonly number[] = [0.6, 1, 0.8, 0, 0.3, 0.35];
const loudness = 0.09;
const edge = 0.002;

function toneAt(time: number): number {
  const turn = 2 * Math.PI * hertz * time;
  return overtones.reduce(
    (sum, strength, index) => sum + strength * Math.sin((index + 1) * turn),
    0,
  );
}

export function doorSignalOf(context: BaseAudioContext): AudioBuffer {
  const rate = context.sampleRate;
  const length = Math.ceil(seconds * rate);
  const buffer = context.createBuffer(1, length, rate);
  const samples = buffer.getChannelData(0);
  const beepSeconds = beepShare / beepsPerSecond;
  for (let index = 0; index < length; index += 1) {
    const time = index / rate;
    const inBeep = time % (1 / beepsPerSecond);
    const toEdge = Math.min(inBeep, beepSeconds - inBeep);
    const opening = Math.max(0, Math.min(1, toEdge / edge));
    samples[index] = loudness * opening * toneAt(time);
  }
  return buffer;
}
