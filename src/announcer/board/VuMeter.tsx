import { useEffect, useRef } from "react";

const restingAngle = -46;
const sweep = 92;

function angled(level: number): string {
  return `rotate(${(restingAngle + level * sweep).toFixed(1)} 40 46)`;
}

export function VuMeter({
  isOnAir,
  level,
}: {
  isOnAir: boolean;
  level: () => number;
}) {
  const needle = useRef<SVGLineElement>(null);
  const shown = useRef(0);

  useEffect(() => {
    const line = needle.current;
    if (!isOnAir) {
      shown.current = 0;
      line?.setAttribute("transform", angled(0));
      return undefined;
    }
    let frame = 0;
    const follow = () => {
      shown.current += (level() - shown.current) * 0.3;
      line?.setAttribute("transform", angled(shown.current));
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [isOnAir, level]);

  return (
    <svg className="ansage-board-vu" viewBox="0 0 80 48" aria-hidden="true">
      <rect x="1" y="1" width="78" height="46" rx="4" />
      <path className="ansage-board-scale" d="M13 25 A34 34 0 0 1 67 25" />
      <path className="ansage-board-loud" d="M54 17 A34 34 0 0 1 67 25" />
      <path
        className="ansage-board-scale"
        d="M17 21l3 4M28 14l2 5M40 12v5M52 14l-2 5"
      />
      <text x="40" y="34">
        VU
      </text>
      <line
        ref={needle}
        x1="40"
        y1="46"
        x2="40"
        y2="11"
        transform={angled(0)}
      />
      <path className="ansage-board-hub" d="M31 47a9 8 0 0 1 18 0z" />
    </svg>
  );
}
