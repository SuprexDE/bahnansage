import { chainHolding, chainWith, changedBlocks, withoutBlock } from "./chains";
import {
  headHeight,
  placeBelow,
  sizeOf,
  widthOfRow,
  type PlacedChain,
} from "./layout";
import type { Block, Chain } from "./model";

const reach = 46;
const rowStretch = 1.3;
const leftmost = 2;

export interface Lifted {
  remaining: Chain[];
  carried: Block[];
}

export function lifted(
  chains: readonly Chain[],
  blockId: string,
  carriesRest: boolean,
): Lifted {
  let carried: Block[] = [];
  const remaining = changedBlocks(chains, blockId, (blocks, index) => {
    const end = carriesRest ? blocks.length : index + 1;
    carried = blocks.slice(index, end);
    return blocks.toSpliced(index, end - index);
  });
  return { remaining, carried };
}

export function takenOut(
  chains: readonly Chain[],
  block: Block,
  areaWidth: number,
): readonly Chain[] {
  const chain = chainHolding(chains, block.id);
  if (chain === null) {
    return chains;
  }
  const place = placeBelow(chains, areaWidth);
  return [
    ...withoutBlock(chains, block.id),
    chainWith([block], chain.language, place),
  ];
}

export function splitBefore(
  chains: readonly Chain[],
  block: Block,
  areaWidth: number,
): readonly Chain[] {
  const chain = chainHolding(chains, block.id);
  if (chain === null) {
    return chains;
  }
  const { remaining, carried } = lifted(chains, block.id, true);
  const place = placeBelow(remaining, areaWidth);
  return [...remaining, chainWith(carried, chain.language, place)];
}

export interface SnapTarget {
  chainId: string;
  index: number;
  x: number;
  y: number;
}

export function snapTarget(
  placed: readonly PlacedChain[],
  carried: readonly Block[],
  left: number,
  top: number,
): SnapTarget | null {
  const [first] = carried;
  if (first === undefined) {
    return null;
  }
  const firstWidth = sizeOf(first).width;
  const carriedWidth = widthOfRow(carried);
  const distanceTo = (x: number, y: number) =>
    Math.hypot(left - x, (top - y) * rowStretch);
  let best: SnapTarget | null = null;
  let closest = reach;
  for (const { chain, blocks } of placed) {
    for (let index = 0; index <= blocks.length; index += 1) {
      const block = blocks[index];
      const last = blocks[index - 1];
      const point =
        block ??
        (last === undefined
          ? undefined
          : { x: last.x + last.width + 1, y: last.y });
      if (point === undefined) {
        continue;
      }
      const inFront = Math.max(leftmost, point.x - firstWidth);
      const distance =
        index === 0
          ? Math.min(
              distanceTo(Math.max(leftmost, point.x - carriedWidth), point.y),
              distanceTo(inFront, point.y),
            )
          : distanceTo(point.x, point.y);
      if (distance < closest) {
        closest = distance;
        const x = index === 0 ? inFront : point.x;
        best = { chainId: chain.id, index, x, y: point.y };
      }
    }
  }
  return best;
}

export function snapped(
  placed: readonly PlacedChain[],
  chains: readonly Chain[],
  carried: readonly Block[],
  { chainId, index }: SnapTarget,
): Chain[] {
  const [anchor] =
    placed.find(({ chain }) => chain.id === chainId)?.blocks ?? [];
  return chains.map((chain) => {
    if (chain.id !== chainId) {
      return chain;
    }
    const blocks = chain.blocks.toSpliced(index, 0, ...carried);
    const shift = index === 0 ? widthOfRow(carried) : 0;
    return anchor === undefined
      ? { ...chain, blocks }
      : {
          ...chain,
          x: Math.max(6, anchor.x - shift),
          y: anchor.y - headHeight,
          blocks,
        };
  });
}
