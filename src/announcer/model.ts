import { clipWith, type Clip, type Language, type Tone } from "./catalogue";

export interface ClipBlock {
  kind: "clip";
  id: string;
  key: string;
  tone: Tone;
}

export interface WordBlock {
  kind: "word";
  id: string;
  word: string;
}

export interface PauseBlock {
  kind: "pause";
  id: string;
  seconds: number;
}

export type Block = ClipBlock | WordBlock | PauseBlock;

export const pauseLengths: readonly number[] = [0.5, 1, 2, 5];

export interface Chain {
  id: string;
  language: Language;
  x: number;
  y: number;
  blocks: Block[];
}

export function newId(): string {
  return crypto.randomUUID();
}

export function blockOf(clip: Clip, tone: Tone = "hoch"): ClipBlock {
  return { kind: "clip", id: newId(), key: clip.key, tone };
}

export function wordBlock(word: string): WordBlock {
  return { kind: "word", id: newId(), word };
}

export function pauseBlock(seconds: number): PauseBlock {
  return { kind: "pause", id: newId(), seconds };
}

export function clipOf(block: Block | undefined): Clip | null {
  return block?.kind === "clip" ? clipWith(block.key) : null;
}

export function copyOf<T extends Block>(block: T): T {
  return { ...block, id: newId() };
}

export function isGong(block: Block): boolean {
  return clipOf(block)?.group === "gongs";
}
