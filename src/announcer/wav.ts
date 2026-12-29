const headerBytes = 44;
const bytesPerSample = 2;

function writeText(view: DataView, offset: number, text: string) {
  Array.from(text).forEach((letter, index) => {
    view.setUint8(offset + index, letter.charCodeAt(0));
  });
}

export function wavOf(
  channels: readonly Float32Array[],
  sampleRate: number,
): Blob {
  const frameBytes = channels.length * bytesPerSample;
  const contentBytes = (channels[0]?.length ?? 0) * frameBytes;
  const view = new DataView(new ArrayBuffer(headerBytes + contentBytes));
  writeText(view, 0, "RIFF");
  view.setUint32(4, headerBytes - 8 + contentBytes, true);
  writeText(view, 8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * frameBytes, true);
  view.setUint16(32, frameBytes, true);
  view.setUint16(34, 8 * bytesPerSample, true);
  writeText(view, 36, "data");
  view.setUint32(40, contentBytes, true);
  channels.forEach((samples, channel) => {
    samples.forEach((sample, index) => {
      const limited = Math.max(-1, Math.min(1, sample));
      view.setInt16(
        headerBytes + index * frameBytes + channel * bytesPerSample,
        Math.round(limited * 0x7f_ff),
        true,
      );
    });
  });
  return new Blob([view.buffer], { type: "audio/wav" });
}
