import { useEffect, useState } from "react";

const clockMs = 1000;
const minuteLetters = 5;

function berlinClock(): string {
  return new Date().toLocaleTimeString("en-GB", { timeZone: "Europe/Berlin" });
}

export function Clock({ hasSeconds }: { hasSeconds: boolean }) {
  const [time, setTime] = useState(berlinClock);
  useEffect(() => {
    const ticking = setInterval(() => {
      setTime(berlinClock());
    }, clockMs);
    return () => {
      clearInterval(ticking);
    };
  }, []);
  return <time>{hasSeconds ? time : time.slice(0, minuteLetters)}</time>;
}
