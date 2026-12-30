export function repeatableNoise(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0x8000_0000 - 1;
  };
}

export function overdriven(drive: number): Float32Array<ArrayBuffer> {
  const steps = 1025;
  return Float32Array.from({ length: steps }, (_, index) => {
    const level = (2 * index) / (steps - 1) - 1;
    return Math.tanh(level * drive) / Math.tanh(drive);
  });
}

export function filterOf(
  context: BaseAudioContext,
  type: BiquadFilterType,
  hertz: number,
  gain = 0,
): BiquadFilterNode {
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = Math.min(hertz, context.sampleRate / 2);
  filter.Q.value = 0.8;
  filter.gain.value = gain;
  return filter;
}

export function gainOf(context: BaseAudioContext, loudness: number): GainNode {
  const gain = context.createGain();
  gain.gain.value = loudness;
  return gain;
}

export function connectInARow(nodes: readonly AudioNode[]): void {
  nodes.slice(1).forEach((node, index) => {
    nodes[index]?.connect(node);
  });
}

export function shareOf(noise: () => number): number {
  return (noise() + 1) / 2;
}
