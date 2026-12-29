import { chainWith } from "./chains";
import { placeBelow } from "./layout";
import { clipOf, type Block, type Chain } from "./model";

const stationSpeaker = "station";

function speakerOf(block: Block): string | null {
  const clip = clipOf(block);
  return clip === null || clip.group === "gongs"
    ? null
    : (clip.voice?.id ?? stationSpeaker);
}

export function speakersOf(blocks: readonly Block[]): string[] {
  const speakers = blocks.map(speakerOf).filter((speaker) => speaker !== null);
  return [...new Set(speakers)];
}

export function hasOtherSpeaker(
  chain: Chain | null,
  added: readonly Block[],
): boolean {
  const present = speakersOf(chain?.blocks ?? []);
  return (
    present.length > 0 &&
    speakersOf(added).some((speaker) => !present.includes(speaker))
  );
}

export function separatedBySpeaker(
  chains: readonly Chain[],
  chain: Chain,
  areaWidth: number,
): readonly Chain[] {
  const [first, ...others] = speakersOf(chain.blocks);
  if (first === undefined || others.length === 0) {
    return chains;
  }
  const spoken = new Map<string, Block[]>();
  let current = first;
  for (const block of chain.blocks) {
    current = speakerOf(block) ?? current;
    spoken.set(current, [...(spoken.get(current) ?? []), block]);
  }
  const kept = { ...chain, blocks: spoken.get(first) ?? [] };
  return others.reduce<Chain[]>(
    (made, speaker) => [
      ...made,
      chainWith(
        spoken.get(speaker) ?? [],
        chain.language,
        placeBelow(made, areaWidth),
      ),
    ],
    chains.map((other) => (other === chain ? kept : other)),
  );
}
