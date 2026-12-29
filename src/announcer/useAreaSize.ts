import { useLayoutEffect, useState, type RefObject } from "react";

const usualSize = { width: 900, height: 500 };

export function useAreaSize(
  root: RefObject<HTMLElement | null>,
  selector: string,
) {
  const [size, setSize] = useState(usualSize);
  useLayoutEffect(() => {
    const current = root.current?.querySelector(selector) ?? null;
    if (current === null || !("ResizeObserver" in window)) {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (current.clientWidth > 0) {
        setSize({
          width: current.clientWidth - 12,
          height: current.clientHeight,
        });
      }
    });
    observer.observe(current);
    return () => {
      observer.disconnect();
    };
  }, [root, selector]);
  return size;
}
