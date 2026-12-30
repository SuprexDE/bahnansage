import { useEffect, useRef } from "react";
import type { Fault } from "../acoustics/settings";
import { useReducedMotion } from "./useReducedMotion";

const attack = 0.55;
const release = 0.18;
const stretch = 0.2;
const swell = 0.24;
const rattleAngle = 7;
const rattleSpeed = 0.055;
const waveSpeed = 0.0022;
const waveReach = 13;
const waveCount = 3;
const audibleWave = 0.05;

function hornPose(level: number, time: number): string {
  const angle = Math.sin(time * rattleSpeed) * rattleAngle * level;
  const width = 1 + stretch * level;
  const height = 1 + swell * level;
  return `translate(63 25) rotate(${angle.toFixed(2)}) scale(${width.toFixed(3)} ${height.toFixed(3)}) translate(-63 -25)`;
}

function showWave(
  wave: SVGPathElement,
  index: number,
  level: number,
  time: number,
): void {
  const progress = (time * waveSpeed + index / waveCount) % 1;
  const size = 0.6 + 0.55 * progress;
  const strength =
    level < audibleWave
      ? 0
      : Math.min(1, level * 2.5) * Math.sin(Math.PI * progress);
  wave.setAttribute(
    "transform",
    `translate(${(21 - waveReach * progress).toFixed(1)} 25) scale(${size.toFixed(2)})`,
  );
  wave.setAttribute("opacity", strength.toFixed(2));
}

export function WallSpeaker({
  isOnAir,
  fault,
  level,
}: {
  isOnAir: boolean;
  fault: Fault | null;
  level: () => number;
}) {
  const horn = useRef<SVGGElement>(null);
  const waves = useRef<SVGGElement>(null);
  const isStill = useReducedMotion();

  useEffect(() => {
    let shown = 0;
    let frame = 0;
    const draw = (time: number) => {
      horn.current?.setAttribute(
        "transform",
        hornPose(isStill ? 0 : shown, time),
      );
      waves.current?.querySelectorAll("path").forEach((wave, index) => {
        showWave(wave, index, shown, isStill ? 0.5 / waveSpeed : time);
      });
    };
    draw(0);
    if (!isOnAir) {
      return undefined;
    }
    const follow = (time: number) => {
      const target = level();
      shown += (target - shown) * (target > shown ? attack : release);
      draw(time);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [isOnAir, isStill, level]);

  return (
    <svg
      className="ansage-board-speaker"
      viewBox="0 0 80 50"
      data-fault={fault ?? undefined}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ansage-horn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#d5dbe3" />
          <stop offset="0.55" stopColor="#aeb7c3" />
          <stop offset="1" stopColor="#7d8896" />
        </linearGradient>
      </defs>
      <g ref={waves} className="ansage-board-waves">
        {Array.from({ length: waveCount }, (_, index) => (
          <path key={index} d="M0 -16 Q-9 0 0 16" opacity="0" />
        ))}
      </g>
      <path className="ansage-board-arm" d="M60 25h12" />
      <rect
        className="ansage-board-plate"
        x="70"
        y="10"
        width="8"
        height="30"
        rx="2"
      />
      <path className="ansage-board-screws" d="M74 15v0M74 35v0" />
      <g ref={horn}>
        <rect
          className="ansage-board-metal"
          x="52"
          y="17"
          width="13"
          height="16"
          rx="3"
        />
        <path
          className="ansage-board-metal"
          d="M54 19C44 18 37 14 30 6V44C37 36 44 32 54 31Z"
        />
        <ellipse
          className="ansage-board-metal"
          cx="30"
          cy="25"
          rx="6"
          ry="20"
        />
        <ellipse
          className="ansage-board-throat"
          cx="29.5"
          cy="25"
          rx="3.8"
          ry="16"
        />
      </g>
      {fault === "hanging" && (
        <path
          className="ansage-board-hourglass"
          d="M42 4h14M42 24h14M44 4c0 7 10 13 10 20M54 4c0 7 -10 13 -10 20"
        />
      )}
      {(fault === "broken" || fault === "overloaded" || fault === "plug") && (
        <g className="ansage-board-sparks">
          <path d="M58 14l-3 -6l5 1l-2 -7" />
          <path d="M66 36l4 4l-5 2l4 6" />
          <path d="M48 34l-4 5l5 1l-4 7" />
        </g>
      )}
    </svg>
  );
}
