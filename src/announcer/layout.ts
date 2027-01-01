import { clipWith } from "./catalogue";
import type { Block, Chain } from "./model";

export const blockHeight = 52;
const rowHeight = 64;
export const headHeight = 28;
const margin = 14;
const edge = 6;
const headWidth = 475;
const wrapIndent = 18;
const longestLabel = 126;
const widestLabel = 188;
const leastClipWidth = 72;
const leastWordWidth = 104;
const pauseWidth = 76;
const sidePadding = 34;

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
  labelWidth: number;
  isSmall: boolean;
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

function letterWidth(letter: string): number {
  if (" .,:;!'|ijlI".includes(letter)) {
    return 4;
  }
  if ("frt()-".includes(letter)) {
    return 5.2;
  }
  if ("mwMW".includes(letter)) {
    return 11;
  }
  return letter !== letter.toLowerCase() ? 9 : 7.4;
}

function textWidth(text: string): number {
  return Math.ceil(
    Array.from(text).reduce((width, letter) => width + letterWidth(letter), 0),
  );
}

export function sizeOf(block: Block, widest = Infinity): BlockSize {
  const full = textWidth(textOf(block)) + 4;
  const wanted =
    full > longestLabel
      ? Math.min(widestLabel, Math.max(longestLabel, Math.ceil(full / 2) + 22))
      : full;
  const least = block.kind === "word" ? leastWordWidth : leastClipWidth;
  const fitting =
    block.kind === "pause" ? pauseWidth : Math.max(least, wanted + sidePadding);
  const width = Math.min(widest, fitting);
  const labelWidth = width - sidePadding + 4;
  return { width, labelWidth, isSmall: full > 2 * labelWidth - 14 };
}

export function widthOfRow(blocks: readonly Block[]): number {
  return blocks.reduce((width, block) => width + sizeOf(block).width + 1, 0);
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
    if (left > x && left + width + 10 > areaWidth) {
      left = x + wrapIndent;
      top += rowHeight;
    }
    const placed = { block, x: left, y: top, width };
    left += width + 1;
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

const helperSpace = { width: 320, height: 143 };

export function helperWouldCover(
  placed: readonly PlacedChain[],
  areaHeight: number,
): boolean {
  return placed.some(({ blocks }) =>
    blocks.some(
      ({ x, y }) =>
        x < helperSpace.width &&
        y + blockHeight > areaHeight - helperSpace.height,
    ),
  );
}
