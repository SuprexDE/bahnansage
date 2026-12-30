import { useEffect, useState } from "react";
import { berlinMinute } from "../live/trains";

const tickMs = 1000;
const marks = Array.from({ length: 60 }, (_, index) => index);

export function StationClock() {
  const [minute, setMinute] = useState(() => berlinMinute(new Date()));
  useEffect(() => {
    const ticking = setInterval(() => {
      setMinute(berlinMinute(new Date()));
    }, tickMs);
    return () => {
      clearInterval(ticking);
    };
  }, []);
  const whole = Math.floor(minute);
  const turned = (degrees: number) => `rotate(${String(degrees)} 50 50)`;
  return (
    <svg className="classic-clock" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="49" fill="#f7f7f4" />
      {marks.map((mark) => (
        <path
          key={mark}
          d={mark % 5 === 0 ? "M50 4v13" : "M50 4v4"}
          stroke="#111"
          strokeWidth={mark % 5 === 0 ? 4 : 1.6}
          transform={turned(mark * 6)}
        />
      ))}
      <path
        d="M50 60V24"
        stroke="#111"
        strokeWidth="7"
        transform={turned(whole / 2)}
      />
      <path
        d="M50 62V9"
        stroke="#111"
        strokeWidth="5"
        transform={turned(whole * 6)}
      />
      <g transform={turned((minute - whole) * 360)} stroke="#d3201f">
        <path d="M50 64V30M50 20V12" strokeWidth="2" />
        <circle cx="50" cy="25" r="5" fill="none" strokeWidth="2" />
      </g>
      <circle cx="50" cy="50" r="3" fill="#d3201f" />
    </svg>
  );
}
