import { useEffect, useRef } from "react";

export function VuMeter({
  isOnAir,
  level,
}: {
  isOnAir: boolean;
  level: () => number;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const shown = useRef(0);

  useEffect(() => {
    const show = (loudness: number) => {
      shown.current = loudness;
      if (bar.current !== null) {
        bar.current.style.transform = `scaleX(${loudness.toFixed(3)})`;
      }
    };
    if (!isOnAir) {
      show(0);
      return undefined;
    }
    let frame = 0;
    const follow = () => {
      show(shown.current + (level() - shown.current) * 0.3);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [isOnAir, level]);

  return (
    <div className="ansage-board-vu" aria-hidden="true">
      <div ref={bar} />
    </div>
  );
}
