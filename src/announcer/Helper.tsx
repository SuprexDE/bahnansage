import { useEffect, useRef, useState } from "react";
import { replayAnimations } from "../ui/replayAnimations";
import { isHelperOpen, keepHelperOpen } from "./storage";
import type { Chain } from "./model";
import { areAllSeen, nextTip } from "./tips";

function Cap() {
  return (
    <svg width="70" height="76" viewBox="0 0 84 90" aria-hidden="true">
      <ellipse cx="42" cy="84" rx="28" ry="5" fill="#000" opacity=".18" />
      <path
        d="M14 34C10 8 74 8 70 34l-5 16H19z"
        fill="#b3231c"
        stroke="#5d0f0b"
        strokeWidth="2"
      />
      <path
        d="M17 24c8-10 34-12 48-2"
        stroke="#e8695e"
        strokeWidth="3"
        fill="none"
      />
      <path d="M19 46h46v11H19z" fill="#1d2430" />
      <path d="M19 50h46" stroke="#e8b73a" strokeWidth="2.5" />
      <circle
        cx="42"
        cy="28"
        r="7"
        fill="#ffd86a"
        stroke="#8f6a08"
        strokeWidth="1.5"
      />
      <path
        d="M17 57c12 8 38 8 50 0l5 8c-16 11-44 11-60 0z"
        fill="#11151d"
        stroke="#000"
      />
      <g className="ab-eyes">
        <ellipse cx="33" cy="62" rx="9" ry="11" fill="#fff" stroke="#333" />
        <ellipse cx="52" cy="62" rx="9" ry="11" fill="#fff" stroke="#333" />
        <circle cx="35" cy="64" r="3.8" fill="#111" />
        <circle cx="50" cy="64" r="3.8" fill="#111" />
      </g>
    </svg>
  );
}

interface HelperProps {
  chains: readonly Chain[];
  isHidden: boolean;
}

export function Helper({ chains, isHidden }: HelperProps) {
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const [isTalking, setTalking] = useState(isHelperOpen);
  const mascot = useRef<HTMLButtonElement>(null);
  const tip = nextTip(chains, seen);

  useEffect(() => {
    if (isTalking && mascot.current !== null) {
      replayAnimations(mascot.current);
    }
  }, [isTalking, tip]);

  if (isHidden) {
    return null;
  }
  const talk = (next: boolean) => {
    setTalking(next);
    keepHelperOpen(next);
  };
  const showAnother = () => {
    const shown = new Set([...seen, tip]);
    setSeen(areAllSeen(chains, shown) ? new Set() : shown);
  };
  return (
    <div className="ab-helper">
      <button
        ref={mascot}
        type="button"
        className="ab-mascot"
        aria-label="Show another tip"
        onPointerEnter={(event) => {
          replayAnimations(event.currentTarget);
        }}
        onClick={() => {
          if (isTalking) {
            showAnother();
          }
          talk(true);
        }}
      >
        <Cap />
      </button>
      {isTalking && (
        <div className="ab-bubble">
          <p>{tip}</p>
          <button type="button" className="ab-button" onClick={showAnother}>
            Next tip
          </button>{" "}
          <button
            type="button"
            className="ab-button"
            onClick={() => {
              talk(false);
            }}
          >
            Got it
          </button>
        </div>
      )}
    </div>
  );
}
