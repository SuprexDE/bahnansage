import { paints, type Paint } from "./looks";
import { outline } from "./shape";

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
        fill={paints[paint]}
        fillOpacity={isHollow ? 0.72 : 1}
        strokeDasharray={isHollow ? "5 3" : undefined}
      />
    </svg>
  );
}
