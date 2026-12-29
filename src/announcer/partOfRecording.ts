import type { Part } from "./knownClips";

const fadeSeconds = 0.008;

function fadeIn(samples: Float32Array, length: number): void {
  for (let index = 0; index < Math.min(length, samples.length); index += 1) {
    samples[index] = (samples[index] ?? 0) * (index / length);
  }
}

function fadeOut(samples: Float32Array, length: number): void {
  fadeIn(samples.reverse(), length);
  samples.reverse();
}

export function partOfRecording(
  recording: AudioBuffer,
  { start, end }: Part,
): AudioBuffer {
  const { sampleRate, numberOfChannels, length } = recording;
  const first = Math.round(start * sampleRate);
  const last = Math.min(
    length,
    end === null ? length : Math.round(end * sampleRate),
  );
  if (first >= last) {
    return recording;
  }
  const part = new AudioBuffer({
    length: last - first,
    numberOfChannels,
    sampleRate,
  });
  const fade = Math.round(fadeSeconds * sampleRate);
  for (let channel = 0; channel < numberOfChannels; channel += 1) {
    const samples = recording.getChannelData(channel).slice(first, last);
    if (first > 0) {
      fadeIn(samples, fade);
    }
    if (last < length) {
      fadeOut(samples, fade);
    }
    part.copyToChannel(samples, channel);
  }
  return part;
}
