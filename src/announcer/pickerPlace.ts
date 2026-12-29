export const pickerWidth = 230;
export const pickerHeight = 270;
const margin = 4;

export function pickerPlace(
  left: number,
  top: number,
  window: { width: number; height: number },
): { left: number; top: number } {
  const within = (wanted: number, most: number) =>
    Math.max(margin, Math.min(wanted, most - margin));
  return {
    left: within(left - pickerWidth / 2, window.width - pickerWidth),
    top: within(top + margin, window.height - pickerHeight),
  };
}
