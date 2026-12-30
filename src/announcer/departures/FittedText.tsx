import { useLayoutEffect, useRef, useState } from "react";

export function FittedText({ text }: { text: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const outer = box.current;
    const inner = line.current;
    if (outer === null || inner === null || !("ResizeObserver" in window)) {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (inner.offsetWidth > 0) {
        setScale(Math.min(1, outer.clientWidth / inner.offsetWidth));
      }
    });
    observer.observe(outer);
    observer.observe(inner);
    return () => {
      observer.disconnect();
    };
  }, []);
  return (
    <span ref={box} className="screen-fitted">
      <span ref={line} style={{ transform: `scaleX(${String(scale)})` }}>
        {text}
      </span>
    </span>
  );
}
