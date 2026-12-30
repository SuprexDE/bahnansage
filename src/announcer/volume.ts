const decibelsPerFactorOfTen = 20;

export function changeVolume(recording: AudioBuffer, decibels: number): void {
  const factor = 10 ** (decibels / decibelsPerFactorOfTen);
  for (let channel = 0; channel < recording.numberOfChannels; channel += 1) {
    const samples = recording.getChannelData(channel);
    samples.forEach((sample, index) => {
      samples[index] = sample * factor;
    });
  }
}
