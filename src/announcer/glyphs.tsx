import type { ReactNode } from "react";

const shapes: Record<string, ReactNode> = {
  play: (
    <>
      <path
        d="M7 3v27"
        stroke="#dfe8ee"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M8 5c7-5 11 5 20 0v14c-9 5-13-5-20 0z"
        fill="#4cc22f"
        stroke="#14640c"
        strokeWidth="1.6"
      />
    </>
  ),
  stop: (
    <>
      <path
        d="M10 3h12l7 7v12l-7 7H10l-7-7V10z"
        fill="#e03b25"
        stroke="#fff"
        strokeWidth="1.6"
      />
      <path d="M11 11h10v10H11z" fill="#fff" />
    </>
  ),
  undo: (
    <path
      d="M11 6L4 13l7 7M5 13h13c10 0 10 14 0 14h-4"
      stroke="#fff"
      strokeWidth="3.6"
      fill="none"
    />
  ),
  redo: (
    <path
      d="M21 6l7 7-7 7M27 13H14C4 13 4 27 14 27h4"
      stroke="#fff"
      strokeWidth="3.6"
      fill="none"
    />
  ),
  random: (
    <>
      <rect
        x="4"
        y="4"
        width="24"
        height="24"
        rx="6"
        fill="#fff"
        stroke="#31405c"
        strokeWidth="1.6"
      />
      <path
        d="M11 8.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM21 8.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM16 13.500a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM11 18.500a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM21 18.500a2.5 2.5 0 100 5 2.5 2.5 0 000-5z"
        fill="#c02a1a"
      />
    </>
  ),
  live: (
    <>
      <path
        d="M6 5q10-4 20 0v17q-10 4-20 0z"
        fill="#e03b25"
        stroke="#fff"
        strokeWidth="1.6"
      />
      <path d="M9 8q7-2 14 0v6H9z" fill="#dff1ff" />
      <path
        d="M11 25l-4 5M21 25l4 5"
        stroke="#7f9db9"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M9 17h4v3H9zM19 17h4v3h-4z" fill="#ffe59a" />
    </>
  ),
  write: (
    <>
      <path d="M4 5h24v18H15l-6 5v-5H4z" fill="#fff" stroke="#55657f" />
      <path
        d="M9 11h14M9 16h9"
        stroke="#2e73cf"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  templates: (
    <>
      <path d="M5 3h22v26H5z" fill="#fff" stroke="#55657f" strokeWidth="1.5" />
      <path d="M9 8h14" stroke="#2e73cf" strokeWidth="2.6" />
      <path
        d="M9 13h14v4H9zM9 21h8v4H9z"
        fill="#ffe59a"
        stroke="#a87c1c"
        strokeWidth="1.2"
      />
    </>
  ),
  place: (
    <>
      <path
        d="M4 12h7l9-7v22l-9-7H4z"
        fill="#dfe9f7"
        stroke="#31405c"
        strokeWidth="1.6"
      />
      <path
        d="M23.500 11q3 5 0 10M27 8q5 8 0 16"
        stroke="#ffd25a"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  save: (
    <>
      <path d="M4 4h20l4 4v20H4z" fill="#3b7fd4" stroke="#14325e" />
      <path d="M9 4h13v9H9z" fill="#e8f0fb" />
      <path d="M8 18h16v10H8z" fill="#fff" />
    </>
  ),
  open: (
    <>
      <path
        d="M3 8h10l3 3h13v16H3z"
        fill="#f4cf6a"
        stroke="#8a6a1c"
        strokeWidth="1.5"
      />
      <path
        d="M3 14h26l-2 13H3z"
        fill="#ffe59a"
        stroke="#8a6a1c"
        strokeWidth="1.5"
      />
    </>
  ),
  export: (
    <>
      <path d="M7 3h13l6 6v20H7z" fill="#fff" stroke="#55657f" />
      <path
        d="M16 11v11M11 18l5 6 5-6"
        stroke="#1f9a10"
        strokeWidth="3.4"
        fill="none"
      />
    </>
  ),
  copy: (
    <>
      <path
        d="M4 3h16v20H4z"
        fill="#cdebfa"
        stroke="#3f6b8c"
        strokeWidth="2.4"
      />
      <path
        d="M12 10h16v19H12z"
        fill="#fff"
        stroke="#3f6b8c"
        strokeWidth="2.4"
      />
    </>
  ),
  bin: (
    <>
      <path
        d="M7 10h18l-2 19H9z"
        fill="#cdebfa"
        stroke="#3f6b8c"
        strokeWidth="2"
      />
      <path d="M13 14l.5 11M19 14l-.5 11" stroke="#3f6b8c" strokeWidth="2" />
      <path
        d="M4 8.500h24M12 8V4h8v4"
        fill="none"
        stroke="#3f6b8c"
        strokeWidth="2.6"
      />
    </>
  ),
  clear: (
    <>
      <path
        d="M7 3h13l6 6v20H7z"
        fill="#fff"
        stroke="#55657f"
        strokeWidth="1.5"
      />
      <path d="M20 3v6h6" fill="none" stroke="#55657f" />
    </>
  ),
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {shapes[name]}
    </svg>
  );
}

export function Bin() {
  return (
    <svg width="44" height="48" viewBox="0 0 44 48" aria-hidden="true">
      <path
        d="M7 12h30l-3 33q-12 4-24 0z"
        fill="rgba(205,235,250,.85)"
        stroke="#3f6b8c"
        strokeWidth="1.6"
      />
      <path
        d="M14 18l2 24M22 18v25M30 18l-2 24"
        stroke="#6c9ab8"
        strokeWidth="2"
        fill="none"
      />
      <ellipse
        cx="22"
        cy="12"
        rx="17"
        ry="5"
        fill="#eaf6fd"
        stroke="#3f6b8c"
        strokeWidth="1.6"
      />
    </svg>
  );
}
