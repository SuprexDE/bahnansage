import { useLayoutEffect, useRef } from "react";

const visibleAlpha = 105;
const lineHeight = 1.2;
const baseline = 0.94;
const dotsPerUnit = 14;

function draw(target: HTMLCanvasElement, text: string, colour: string): void {
  const context = target.getContext("2d");
  const letters = document.createElement("canvas");
  const pen = letters.getContext("2d", { willReadFrequently: true });
  const height = Math.round(target.clientHeight * devicePixelRatio);
  if (context === null || pen === null || height === 0) {
    return;
  }
  const unit = parseFloat(getComputedStyle(target).getPropertyValue("--unit"));
  const dot = Math.max(
    1,
    Math.round((unit * devicePixelRatio) / dotsPerUnit) || 1,
  );
  const size = height / dot / lineHeight;
  const font = `500 ${String(size)}px Helvetica, Arial, sans-serif`;
  pen.font = font;
  letters.width = Math.max(1, Math.ceil(pen.measureText(text).width));
  letters.height = Math.ceil(height / dot);
  pen.font = font;
  pen.fillStyle = colour;
  pen.fillText(text, 0, Math.round(size * baseline));
  const image = pen.getImageData(0, 0, letters.width, letters.height);
  for (let alpha = 3; alpha < image.data.length; alpha += 4) {
    image.data[alpha] = (image.data[alpha] ?? 0) >= visibleAlpha ? 255 : 0;
  }
  pen.putImageData(image, 0, 0);
  target.width = letters.width * dot;
  target.height = height;
  context.imageSmoothingEnabled = false;
  context.drawImage(letters, 0, 0, letters.width * dot, letters.height * dot);
}

interface PixelTextProps {
  text: string;
  colour: string;
}

export function PixelText({ text, colour }: PixelTextProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const target = canvas.current;
    if (target === null) {
      return;
    }
    let drawnHeight = target.clientHeight;
    draw(target, text, colour);
    const resized = new ResizeObserver(() => {
      if (target.clientHeight !== drawnHeight) {
        drawnHeight = target.clientHeight;
        draw(target, text, colour);
      }
    });
    resized.observe(target);
    return () => {
      resized.disconnect();
    };
  }, [text, colour]);
  return <canvas ref={canvas} className="classic-text" aria-hidden="true" />;
}
