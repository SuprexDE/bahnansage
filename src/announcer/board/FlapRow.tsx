import { memo, useEffect, useState } from "react";

const letters = " ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789:+-.,()/";
const flipsAtMost = 5;
const flipMs = 90;
const staggerMs = 13;

function nextLetter(shown: string, target: string): string {
  const to = letters.indexOf(target);
  if (to < 0) {
    return target;
  }
  const from = Math.max(0, letters.indexOf(shown));
  const away = (to - from + letters.length) % letters.length;
  const start =
    away > flipsAtMost
      ? (to - flipsAtMost + letters.length) % letters.length
      : from;
  return letters.charAt((start + 1) % letters.length);
}

function Half({ place, char }: { place: string; char: string }) {
  return (
    <span className={`ansage-board-half ansage-board-${place}`}>
      <span>{char}</span>
    </span>
  );
}

function Flap({ target, column }: { target: string; column: number }) {
  const [{ now, before }, setShown] = useState({ now: " ", before: " " });

  useEffect(() => {
    if (now === target && before === now) {
      return undefined;
    }
    const isStarting = before === now;
    const timer = setTimeout(
      () => {
        setShown({
          before: now,
          now: now === target ? now : nextLetter(now, target),
        });
      },
      isStarting ? column * staggerMs : flipMs,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [now, before, target, column]);

  const isFlipping = now !== before;
  return (
    <span className="ansage-board-cell">
      <Half place="top" char={now} />
      <Half place="bottom" char={before} />
      {isFlipping && (
        <span key={`${before}${now}`}>
          <Half place="top ansage-board-falling" char={before} />
          <Half place="bottom ansage-board-landing" char={now} />
        </span>
      )}
    </span>
  );
}

function StillFlap({ char }: { char: string }) {
  return (
    <span className="ansage-board-cell">
      <Half place="top" char={char} />
      <Half place="bottom" char={char} />
    </span>
  );
}

interface FlapRowProps {
  text: string;
  width: number;
  column: number;
  isStill: boolean;
  isRightAligned?: boolean;
}

export const FlapRow = memo(function FlapRow({
  text,
  width,
  column,
  isStill,
  isRightAligned = false,
}: FlapRowProps) {
  const upper = text.toLocaleUpperCase("de").slice(0, width);
  const filled = isRightAligned ? upper.padStart(width) : upper.padEnd(width);
  return (
    <span className="ansage-board-cells">
      {Array.from(filled, (char, index) =>
        isStill ? (
          <StillFlap key={index} char={char} />
        ) : (
          <Flap key={index} target={char} column={column + index} />
        ),
      )}
    </span>
  );
});
