import type { ReactNode } from "react";

const shapes: Record<string, ReactNode> = {
  play: <path d="M7 4.500l12 7.500-12 7.500z" fill="currentColor" />,
  stop: <path d="M6 6h12v12H6z" fill="currentColor" />,
  undo: <path d="M8 5L4 9l4 4M4 9h10a5 5 0 010 10H9" />,
  redo: <path d="M16 5l4 4-4 4M20 9H10a5 5 0 000 10h5" />,
  tidy: <path d="M4 6h16M4 12h10M4 18h13" />,
  random: (
    <path d="M3 7h4l9 10h5M3 17h4l2.500-2.800M13.500 9.800L16 7h5M18 4l3 3-3 3M18 14l3 3-3 3" />
  ),
  live: (
    <path d="M6 5q6-2 12 0v11q-6 2-12 0zM6 11h12M9 17l-3 4M15 17l3 4M9 14h.01M15 14h.01" />
  ),
  write: <path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />,
  template: <path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h4" />,
  place: <path d="M4 9h4l5-4v14l-5-4H4zM16 9q2 3 0 6M19 6q4 6 0 12" />,
  volume: <path d="M4 9h4l5-4v14l-5-4H4zM16 9q2 3 0 6" />,
  save: <path d="M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6" />,
  open: <path d="M3 19V5h6l2 3h9v3M3 19l3-8h16l-3 8z" />,
  export: <path d="M12 3v12M7 10l5 5 5-5M4 16v5h16v-5" />,
  clear: <path d="M6 3h8l4 4v14H6zM14 3v4h4" />,
  bin: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />,
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {shapes[name]}
    </svg>
  );
}
