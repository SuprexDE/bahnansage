import { paints, type Paint } from "./looks";
import { outline } from "./shape";

export function Gradients() {
  return (
    <svg className="ab-gradients" width="0" height="0" aria-hidden="true">
      <defs>
        {Object.entries(paints).map(([name, [light, middle, dark]]) => (
          <linearGradient
            key={name}
            id={`ab-paint-${name}`}
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0" stopColor={light} />
            <stop offset="0.5" stopColor={middle} />
            <stop offset="0.52" stopColor={dark} />
            <stop offset="1" stopColor={middle} />
          </linearGradient>
        ))}
      </defs>
    </svg>
  );
}

interface ShapeProps {
  width: number;
  hasNotch: boolean;
  isOpen: boolean;
  paint: Paint;
  isHollow: boolean;
}

export function BlockShape({
  width,
  hasNotch,
  isOpen,
  paint,
  isHollow,
}: ShapeProps) {
  return (
    <svg className="ab-shape" width={width + 10} height="52" aria-hidden="true">
      <path
        d={outline(width, hasNotch, isOpen)}
        fill={`url(#ab-paint-${paint})`}
        fillOpacity={isHollow ? 0.62 : 1}
        stroke={isHollow ? "#3f4650" : "rgba(10,20,40,.62)"}
        strokeWidth="1.3"
        strokeDasharray={isHollow ? "5 3" : undefined}
      />
      <path
        d={`M ${hasNotch ? "3" : "6"} 2.5 H ${String(width - (isOpen ? 4 : 14))}`}
        stroke="rgba(255,255,255,.7)"
        strokeWidth="1.4"
        fill="none"
      />
    </svg>
  );
}

export function Flag({ language }: { language: string }) {
  return <i className={`ab-flag ab-flag-${language}`} aria-hidden="true" />;
}
