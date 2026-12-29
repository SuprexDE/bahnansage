import { useMemo } from "react";
import type { Language } from "./catalogue";
import { placedAfter, type PlacedBlock, type PlacedChain } from "./layout";
import type { Block, Chain } from "./model";
import { suggestionsAfter, type Suggestion } from "./suggesting";

interface NextBlocks {
  suggestions: Suggestion[];
  nextPiece: Suggestion | undefined;
  ghosts: readonly PlacedBlock[];
}

const noBlocks: readonly Block[] = [];
const noGhosts: readonly PlacedBlock[] = [];

export function useNextBlocks(
  chain: Chain | null,
  language: Language,
  placed: readonly PlacedChain[],
  areaWidth: number,
  isHidden: boolean,
): NextBlocks {
  const blocks = chain?.blocks ?? noBlocks;
  const spoken = chain?.language ?? language;
  const suggestions = useMemo(
    () => suggestionsAfter(blocks, spoken),
    [blocks, spoken],
  );
  const nextPiece = suggestions.find((piece) => !piece.isWholeSentence);
  const ghosts = useMemo(() => {
    const at = placed.find((entry) => entry.chain === chain);
    return at === undefined || nextPiece === undefined || isHidden
      ? noGhosts
      : placedAfter(at, nextPiece.blocks, placed, areaWidth);
  }, [placed, chain, nextPiece, isHidden, areaWidth]);
  return { suggestions, nextPiece, ghosts };
}
