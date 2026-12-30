import { useEffect, useState } from "react";

const clockMs = 1000;

function berlinClock(): string {
  return new Date().toLocaleTimeString("en-GB", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function Clock() {
  const [time, setTime] = useState(berlinClock);
  useEffect(() => {
    const ticking = setInterval(() => {
      setTime(berlinClock());
    }, clockMs);
    return () => {
      clearInterval(ticking);
    };
  }, []);
  return <time>{time}</time>;
}
