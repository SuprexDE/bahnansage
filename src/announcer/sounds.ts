import type { Block } from "./model";
import { soundKey, type PlayerState, type SoundState } from "./player";

export function soundOf(
  block: Block,
  sounds: PlayerState["sounds"],
): SoundState | undefined {
  return block.kind === "clip" ? sounds.get(soundKey(block)) : undefined;
}
