import type { Group } from "./catalogue";
import { clipOf, type Block, type ClipBlock } from "./model";

const swappable: ReadonlySet<Group> = new Set<Group>([
  "stations",
  "trains",
  "numbers",
  "times",
  "delays",
  "reasons",
  "gongs",
]);

export function isSwappable(block: Block): block is ClipBlock {
  const clip = clipOf(block);
  return clip !== null && swappable.has(clip.group);
}
