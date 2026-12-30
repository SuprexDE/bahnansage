import { useEffect, useState } from "react";

const idleMs = 4000;
const signs = ["pointermove", "pointerdown", "keydown"] as const;

export function useIdle(): boolean {
  const [isIdle, setIdle] = useState(false);
  useEffect(() => {
    const rest = () => {
      setIdle(true);
    };
    let waiting = setTimeout(rest, idleMs);
    const wake = () => {
      clearTimeout(waiting);
      waiting = setTimeout(rest, idleMs);
      setIdle(false);
    };
    for (const sign of signs) {
      window.addEventListener(sign, wake);
    }
    return () => {
      clearTimeout(waiting);
      for (const sign of signs) {
        window.removeEventListener(sign, wake);
      }
    };
  }, []);
  return isIdle;
}
