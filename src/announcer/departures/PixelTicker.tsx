import { PixelText } from "./PixelText";

const secondsPerLetter = 0.16;
const shortestText = 60;

interface PixelTickerProps {
  text: string;
  colour: string;
}

export function PixelTicker({ text, colour }: PixelTickerProps) {
  const once = `${text} +++ `;
  const run = once.repeat(Math.ceil(shortestText / once.length));
  const seconds = Math.round(run.length * secondsPerLetter);
  return (
    <span className="pixel-ticker">
      <span style={{ animationDuration: `${String(seconds)}s` }}>
        <PixelText text={run} colour={colour} />
        <PixelText text={run} colour={colour} />
      </span>
    </span>
  );
}
