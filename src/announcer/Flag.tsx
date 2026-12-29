import type { ReactNode } from "react";
import type { Language } from "./catalogue";

const stripes: Record<Language, ReactNode> = {
  dt: (
    <>
      <path fill="#111" d="M0 0h36v8H0z" />
      <path fill="#d00" d="M0 8h36v8H0z" />
      <path fill="#fc0" d="M0 16h36v8H0z" />
    </>
  ),
  en: (
    <>
      <path fill="#012169" d="M0 0h36v24H0z" />
      <path stroke="#fff" strokeWidth="5" d="M0 0l36 24M36 0L0 24" />
      <path stroke="#c8102e" strokeWidth="2" d="M0 0l36 24M36 0L0 24" />
      <path stroke="#fff" strokeWidth="8" d="M18 0v24M0 12h36" />
      <path stroke="#c8102e" strokeWidth="4.5" d="M18 0v24M0 12h36" />
    </>
  ),
  fr: (
    <>
      <path fill="#0055a4" d="M0 0h12v24H0z" />
      <path fill="#fff" d="M12 0h12v24H12z" />
      <path fill="#ef4135" d="M24 0h12v24H24z" />
    </>
  ),
};

interface FlagProps {
  language: Language;
  width?: number;
}

export function Flag({ language, width = 33 }: FlagProps) {
  return (
    <svg
      className="ab-flag"
      width={width}
      height={(width * 2) / 3}
      viewBox="0 0 36 24"
      aria-hidden="true"
    >
      {stripes[language]}
    </svg>
  );
}
