import { clipWith } from "./catalogue";
import type { Block, Chain } from "./model";

export const blockHeight = 66;
const rowHeight = 78;
export const headHeight = 32;
const margin = 24;
const edge = 6;
const headWidth = 340;
const largeFont = 34;
const smallFont = 19;
const longestLarge = 330;
const widestSmall = 316;
const leastWidth = 84;
const leastWordWidth = 112;
const sidePadding = 24;

export interface PlacedBlock {
  block: Block;
  x: number;
  y: number;
  width: number;
}

export interface PlacedChain {
  chain: Chain;
  x: number;
  y: number;
  right: number;
  bottom: number;
  blocks: readonly PlacedBlock[];
}

export interface BlockSize {
  width: number;
  isLong: boolean;
}

export function textOf(block: Block): string {
  if (block.kind === "word") {
    return block.word;
  }
  if (block.kind === "pause") {
    return `Pause ${String(block.seconds)} s`;
  }
  return clipWith(block.key)?.text ?? block.key;
}

const largeWidths = new Map<string, number>();
const usualLetterWidth = 0.46;
let canvas: CanvasRenderingContext2D | null = null;

function measured(text: string): number {
  if (typeof document === "undefined") {
    return text.length * largeFont * usualLetterWidth;
  }
  canvas ??= document.createElement("canvas").getContext("2d");
  if (canvas === null) {
    return text.length * largeFont * usualLetterWidth;
  }
  canvas.font = `700 ${String(largeFont)}px "Archivo Narrow", "Arial Narrow", Arial, sans-serif`;
  return canvas.measureText(text).width;
}

function largeWidth(text: string): number {
  const known = largeWidths.get(text);
  if (known !== undefined) {
    return known;
  }
  const width = Math.ceil(measured(text));
  largeWidths.set(text, width);
  return width;
}

export function sizeOf(block: Block): BlockSize {
  const large = largeWidth(textOf(block));
  const least = block.kind === "word" ? leastWordWidth : leastWidth;
  if (large <= longestLarge) {
    return { width: Math.max(least, large + sidePadding + 2), isLong: false };
  }
  const twoLines = Math.ceil((large * smallFont) / largeFont / 2) + 36;
  return {
    width: Math.min(widestSmall, twoLines) + sidePadding,
    isLong: true,
  };
}

export function widthOfRow(blocks: readonly Block[]): number {
  return blocks.reduce((width, block) => width + sizeOf(block).width, 0);
}

export function placedChain(chain: Chain, areaWidth: number): PlacedChain {
  const isJoined = chain.blocks.length > 1;
  const least = isJoined
    ? Math.min(headWidth, areaWidth - 2 * margin)
    : widthOfRow(chain.blocks) + 10;
  const x = Math.max(edge, Math.min(chain.x, areaWidth - least));
  const y = Math.max(edge, chain.y);
  let left = x;
  let top = y + (isJoined ? headHeight : 0);
  let right = x + (isJoined ? least : 0);
  const blocks = chain.blocks.map((block) => {
    const { width } = sizeOf(block);
    if (left > x && left + width > areaWidth) {
      left = x;
      top += rowHeight;
    }
    const placed = { block, x: left, y: top, width };
    left += width;
    right = Math.max(right, left + 10);
    return placed;
  });
  return { chain, x, y, right, bottom: top + blockHeight, blocks };
}

function overlaps(a: PlacedChain, b: PlacedChain): boolean {
  return (
    a.x < b.right && a.right > b.x && a.y < b.bottom + 4 && a.bottom > b.y - 4
  );
}

export function arranged(
  chains: readonly Chain[],
  areaWidth: number,
): PlacedChain[] {
  const placed: PlacedChain[] = [];
  for (const chain of chains.toSorted((a, b) => a.y - b.y)) {
    let next = placedChain(chain, areaWidth);
    let hit = placed.find((other) => overlaps(next, other));
    while (hit !== undefined) {
      next = placedChain({ ...chain, y: hit.bottom + 8 }, areaWidth);
      const current = next;
      hit = placed.find((other) => overlaps(current, other));
    }
    placed.push(next);
  }
  return placed;
}

export function placedAfter(
  chain: PlacedChain,
  blocks: readonly Block[],
  others: readonly PlacedChain[],
  areaWidth: number,
): readonly PlacedBlock[] {
  const last = chain.blocks.at(-1);
  const longer = placedChain(
    { ...chain.chain, y: chain.y, blocks: [...chain.chain.blocks, ...blocks] },
    areaWidth,
  );
  const same = longer.blocks[chain.blocks.length - 1];
  if (last === undefined || same === undefined) {
    return [];
  }
  const added = longer.blocks.slice(chain.blocks.length).map((placed) => ({
    ...placed,
    x: placed.x + last.x - same.x,
    y: placed.y + last.y - same.y,
  }));
  const isCovered = added.some(({ x, y, width }) =>
    others.some(
      (other) =>
        other !== chain &&
        x < other.right &&
        x + width > other.x &&
        y < other.bottom &&
        y + blockHeight > other.y,
    ),
  );
  return isCovered ? [] : added;
}

function bottomOf(chains: readonly Chain[], areaWidth: number): number {
  return arranged(chains, areaWidth).reduce(
    (bottom, placed) => Math.max(bottom, placed.bottom),
    0,
  );
}

export function placeBelow(
  chains: readonly Chain[],
  areaWidth: number,
): { x: number; y: number } {
  const bottom = bottomOf(chains, areaWidth);
  return { x: margin, y: bottom === 0 ? 12 : bottom + margin };
}

export function tidied(
  chains: readonly Chain[],
  areaWidth: number,
): readonly Chain[] {
  let y = 12;
  const joined = chains
    .filter((chain) => chain.blocks.length > 1)
    .map((chain) => {
      const next = { ...chain, x: margin, y };
      y = placedChain(next, areaWidth).bottom + margin;
      return next;
    });
  let x = margin;
  const loose = chains
    .filter((chain) => chain.blocks.length === 1)
    .map((chain) => {
      const width = widthOfRow(chain.blocks) + 17;
      if (x > margin && x + width > areaWidth) {
        x = margin;
        y += rowHeight;
      }
      const next = { ...chain, x, y };
      x += width + 4;
      return next;
    });
  const next = [...joined, ...loose];
  const isTidy = next.every(({ id, x, y }, index) => {
    const before = chains[index];
    return before?.id === id && before.x === x && before.y === y;
  });
  return isTidy ? chains : next;
}

export function helperWouldCover(
  placed: readonly PlacedChain[],
  areaHeight: number,
): boolean {
  return placed.some(({ blocks }) =>
    blocks.some(
      ({ x, y }) => x < 360 && y + headHeight + blockHeight > areaHeight - 110,
    ),
  );
}
