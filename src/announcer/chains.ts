import type { Language, Tone } from "./catalogue";
import { arranged, headHeight, placeBelow } from "./layout";
import { copyOf, newId, type Block, type Chain } from "./model";

export function chainWith(
  blocks: Block[],
  language: Language,
  { x, y }: { x: number; y: number },
): Chain {
  return { id: newId(), language, x, y, blocks };
}

export type Snippet = Pick<Chain, "language" | "blocks">;

export function snippetsOf(
  chains: readonly Chain[],
  taken: ReadonlySet<string>,
): Snippet[] {
  return chains.flatMap(({ language, blocks }) => {
    const chosen = blocks.filter(({ id }) => taken.has(id));
    return chosen.length === 0 ? [] : [{ language, blocks: chosen }];
  });
}

export function pasted(
  chains: readonly Chain[],
  snippets: readonly Snippet[],
  areaWidth: number,
): { chains: Chain[]; made: Chain[] } {
  const made: Chain[] = [];
  for (const { language, blocks } of snippets) {
    const place = placeBelow([...chains, ...made], areaWidth);
    made.push(chainWith(blocks.map(copyOf), language, place));
  }
  return { chains: [...chains, ...made], made };
}

export function chainHolding(
  chains: readonly Chain[],
  blockId: string | null,
): Chain | null {
  return (
    chains.find(({ blocks }) => blocks.some(({ id }) => id === blockId)) ?? null
  );
}

export function blockWithId(
  chains: readonly Chain[],
  blockId: string | null,
): Block | null {
  return (
    chainHolding(chains, blockId)?.blocks.find(({ id }) => id === blockId) ??
    null
  );
}

function withBlocks(chain: Chain, blocks: Block[]): Chain {
  const lostHead = chain.blocks.length > 1 && blocks.length === 1;
  return { ...chain, y: lostHead ? chain.y + headHeight : chain.y, blocks };
}

export function changedBlocks(
  chains: readonly Chain[],
  blockId: string,
  change: (blocks: Block[], index: number) => Block[],
): Chain[] {
  return chains.flatMap((chain) => {
    const index = chain.blocks.findIndex(({ id }) => id === blockId);
    if (index === -1) {
      return [chain];
    }
    const blocks = change(chain.blocks, index);
    return blocks.length === 0 ? [] : [withBlocks(chain, blocks)];
  });
}

export function withoutBlock(
  chains: readonly Chain[],
  blockId: string,
): Chain[] {
  return changedBlocks(chains, blockId, (blocks, index) =>
    blocks.toSpliced(index, 1),
  );
}

export function withoutBlocks(
  chains: readonly Chain[],
  removed: ReadonlySet<string>,
): Chain[] {
  return chains.flatMap((chain) => {
    const blocks = chain.blocks.filter(({ id }) => !removed.has(id));
    if (blocks.length === chain.blocks.length) {
      return [chain];
    }
    return blocks.length === 0 ? [] : [withBlocks(chain, blocks)];
  });
}

export function blocksBetween(
  chains: readonly Chain[],
  one: string | null,
  other: string,
): Block[] {
  const blocks = chainHolding(chains, other)?.blocks ?? [];
  const to = blocks.findIndex(({ id }) => id === other);
  const from = blocks.findIndex(({ id }) => id === one);
  return from === -1
    ? blocks.slice(to, to + 1)
    : blocks.slice(Math.min(from, to), Math.max(from, to) + 1);
}

export function replaced(
  chains: readonly Chain[],
  blockId: string,
  block: Block,
): Chain[] {
  return changedBlocks(chains, blockId, (blocks, index) =>
    blocks.with(index, block),
  );
}

export function withTone(
  chains: readonly Chain[],
  blockId: string,
  tone: Tone,
): readonly Chain[] {
  const changing = blockWithId(chains, blockId);
  if (changing?.kind !== "clip" || changing.tone === tone) {
    return chains;
  }
  return replaced(chains, blockId, { ...changing, tone });
}

export function withPause(
  chains: readonly Chain[],
  blockId: string,
  seconds: number,
): readonly Chain[] {
  const changing = blockWithId(chains, blockId);
  if (changing?.kind !== "pause" || changing.seconds === seconds) {
    return chains;
  }
  return replaced(chains, blockId, { ...changing, seconds });
}

export function reordered(
  chains: readonly Chain[],
  blockId: string,
  step: -1 | 1,
): readonly Chain[] {
  const chain = chainHolding(chains, blockId);
  const index = chain?.blocks.findIndex(({ id }) => id === blockId) ?? -1;
  const other = chain?.blocks[index + step];
  const block = chain?.blocks[index];
  if (other === undefined || block === undefined) {
    return chains;
  }
  return changedBlocks(chains, blockId, (blocks) =>
    blocks.with(index, other).with(index + step, block),
  );
}

export function appended(
  chains: readonly Chain[],
  chainId: string | null,
  blocks: Block[],
  language: Language,
  areaWidth: number,
): { chains: Chain[]; chainId: string } {
  const target = chains.find(({ id }) => id === chainId) ?? chains[0];
  if (target === undefined) {
    const made = chainWith(blocks, language, placeBelow(chains, areaWidth));
    return { chains: [made], chainId: made.id };
  }
  const longer = { ...target, blocks: [...target.blocks, ...blocks] };
  const placed = arranged(chains, areaWidth).find(
    ({ chain }) => chain === target,
  );
  if (target.blocks.length === 1 && placed !== undefined) {
    longer.x = placed.x;
    longer.y = placed.y - headHeight;
  }
  return {
    chains: chains.map((chain) => (chain === target ? longer : chain)),
    chainId: target.id,
  };
}

export type Direction = "left" | "right" | "up" | "down";

export function neighbourOf(
  chains: readonly Chain[],
  blockId: string | null,
  direction: Direction,
): string | null {
  const row = chains.findIndex(({ blocks }) =>
    blocks.some(({ id }) => id === blockId),
  );
  if (row === -1) {
    return chains[0]?.blocks[0]?.id ?? null;
  }
  if (direction === "left" || direction === "right") {
    const all = chains.flatMap(({ blocks }) => blocks);
    const index = all.findIndex(({ id }) => id === blockId);
    return all[index + (direction === "left" ? -1 : 1)]?.id ?? blockId;
  }
  const column = chains[row]?.blocks.findIndex(({ id }) => id === blockId) ?? 0;
  const next = chains[row + (direction === "up" ? -1 : 1)];
  return next?.blocks[Math.min(column, next.blocks.length - 1)]?.id ?? blockId;
}
