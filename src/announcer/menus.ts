import type { MouseEvent } from "react";
import { openContextMenu, type MenuEntry } from "../ui/openMenu";
import {
  clipWith,
  sentenceLanguages,
  type Language,
  type Tone,
} from "./catalogue";
import { chainHolding } from "./chains";
import { counted, languageNames } from "./looks";
import {
  blockOf,
  pauseLengths,
  type Block,
  type Chain,
  type ClipBlock,
  type PauseBlock,
  type WordBlock,
} from "./model";
import { suggestionsFor } from "./sentence";
import { speakersOf } from "./speakers";
import { isSwappable } from "./swappable";

export interface EditActions {
  copy: () => void;
  cut: () => void;
  paste: (() => void) | null;
  duplicate: () => void;
}

export interface BlockMenuActions extends EditActions {
  play: (blocks: readonly Block[]) => void;
  playFrom: (block: Block) => void;
  swap: (block: ClipBlock) => void;
  tone: (block: Block, tone: Tone) => void;
  pause: (block: PauseBlock, seconds: number) => void;
  replaceWord: (word: WordBlock, block: ClipBlock) => void;
  takeOut: (block: Block) => void;
  splitBefore: (block: Block) => void;
  mark: (block: Block) => void;
  remove: (blockId: string) => void;
  removeChain: (chain: Chain) => void;
}

export interface MarkedMenuActions extends EditActions {
  play: (blocks: readonly Block[]) => void;
  mark: (block: Block) => void;
  removeMarked: () => void;
  clear: () => void;
}

export interface ChainMenuActions extends EditActions {
  play: (chain: Chain) => void;
  exportWav: (chain: Chain) => void;
  translate: (chain: Chain, to: Language) => void;
  separate: (chain: Chain) => void;
  removeChain: (chain: Chain) => void;
}

export interface StockMenuActions {
  play: (blocks: readonly Block[]) => void;
  addToEnd: (block: Block) => void;
  copy: (block: Block) => void;
  startNew: (block: Block) => void;
}

const separator: MenuEntry = { type: "separator" };

function editEntries(actions: EditActions): MenuEntry[] {
  return [
    { label: "Copy", shortcut: "Ctrl/Cmd+C", onClick: actions.copy },
    { label: "Cut", shortcut: "Ctrl/Cmd+X", onClick: actions.cut },
    {
      label: "Paste below",
      shortcut: "Ctrl/Cmd+V",
      disabled: actions.paste === null,
      onClick: () => {
        actions.paste?.();
      },
    },
    { label: "Duplicate", shortcut: "Ctrl/Cmd+D", onClick: actions.duplicate },
  ];
}

function deleteEntries(
  block: Block,
  chain: Chain | null,
  actions: BlockMenuActions,
): MenuEntry[] {
  const deleteBlock = {
    label: "Delete block",
    shortcut: "Del",
    onClick: () => {
      actions.remove(block.id);
    },
  };
  if (chain === null || chain.blocks.length < 2) {
    return [deleteBlock];
  }
  return [
    deleteBlock,
    {
      label: "Delete announcement",
      shortcut: "Shift+Del",
      onClick: () => {
        actions.removeChain(chain);
      },
    },
  ];
}

function partingEntries(
  block: Block,
  chain: Chain | null,
  actions: BlockMenuActions,
): MenuEntry[] {
  return [
    {
      label: "Take out",
      disabled: chain === null || chain.blocks.length < 2,
      onClick: () => {
        actions.takeOut(block);
      },
    },
    {
      label: "Split here",
      disabled: chain === null || chain.blocks[0] === block,
      onClick: () => {
        actions.splitBefore(block);
      },
    },
  ];
}

function wordEntries(
  block: WordBlock,
  chain: Chain | null,
  actions: BlockMenuActions,
): MenuEntry[] {
  const similar = suggestionsFor(block.word, chain?.language ?? "dt");
  if (similar.length === 0) {
    return [{ label: "Nothing similar", disabled: true }];
  }
  return similar.map((clip) => ({
    label: clip.text,
    onClick: () => {
      actions.replaceWord(block, blockOf(clip));
    },
  }));
}

function clipEntries(
  block: ClipBlock,
  chain: Chain | null,
  actions: BlockMenuActions,
): MenuEntry[] {
  const hasTones = clipWith(block.key)?.hasTones === true;
  return [
    {
      label: "Play",
      onClick: () => {
        actions.play([block]);
      },
    },
    {
      label: "Play from here",
      disabled: chain === null || chain.blocks.at(-1) === block,
      onClick: () => {
        actions.playFrom(block);
      },
    },
    {
      label: "Swap for another one",
      disabled: !isSwappable(block),
      onClick: () => {
        actions.swap(block);
      },
    },
    ...(["hoch", "tief"] as const).map((tone) => ({
      label: tone === "hoch" ? "Sentence goes on" : "Sentence ends here",
      radio: true,
      checked: hasTones && block.tone === tone,
      disabled: !hasTones,
      onClick: () => {
        actions.tone(block, tone);
      },
    })),
    ...partingEntries(block, chain, actions),
  ];
}

function pauseEntries(
  block: PauseBlock,
  chain: Chain | null,
  actions: BlockMenuActions,
): MenuEntry[] {
  return [
    ...pauseLengths.map((seconds) => ({
      label: counted(seconds, "second"),
      radio: true,
      checked: block.seconds === seconds,
      onClick: () => {
        actions.pause(block, seconds);
      },
    })),
    ...partingEntries(block, chain, actions),
  ];
}

function ownEntries(
  block: Block,
  chain: Chain | null,
  actions: BlockMenuActions,
): MenuEntry[] {
  switch (block.kind) {
    case "word":
      return wordEntries(block, chain, actions);
    case "pause":
      return pauseEntries(block, chain, actions);
    case "clip":
      return clipEntries(block, chain, actions);
  }
}

export function blockMenu(
  block: Block,
  chains: readonly Chain[],
  actions: BlockMenuActions,
): MenuEntry[] {
  const chain = chainHolding(chains, block.id);
  return [
    ...ownEntries(block, chain, actions),
    separator,
    ...editEntries(actions),
    separator,
    {
      label: "Select several blocks",
      shortcut: "Ctrl/Cmd+Click",
      onClick: () => {
        actions.mark(block);
      },
    },
    ...deleteEntries(block, chain, actions),
  ];
}

export function markedMenu(
  block: Block,
  marked: readonly Block[],
  actions: MarkedMenuActions,
): MenuEntry[] {
  const isMarked = marked.includes(block);
  return [
    {
      label: isMarked ? "Take out of the selection" : "Add to the selection",
      onClick: () => {
        actions.mark(block);
      },
    },
    {
      label: "Play the selected blocks",
      onClick: () => {
        actions.play(marked);
      },
    },
    separator,
    ...editEntries(actions),
    {
      label: `Delete ${counted(marked.length, "block")}`,
      shortcut: "Del",
      onClick: actions.removeMarked,
    },
    {
      label: "Clear the selection",
      shortcut: "Esc",
      onClick: actions.clear,
    },
  ];
}

export function chainMenu(
  chain: Chain,
  actions: ChainMenuActions,
): MenuEntry[] {
  return [
    {
      label: "Play",
      onClick: () => {
        actions.play(chain);
      },
    },
    {
      label: "Export as WAV",
      onClick: () => {
        actions.exportWav(chain);
      },
    },
    separator,
    ...sentenceLanguages
      .filter((other) => other !== chain.language)
      .map((other) => ({
        label: `Translate to ${languageNames[other]}`,
        onClick: () => {
          actions.translate(chain, other);
        },
      })),
    {
      label: "Separate the speakers",
      disabled: speakersOf(chain.blocks).length < 2,
      onClick: () => {
        actions.separate(chain);
      },
    },
    separator,
    ...editEntries(actions),
    separator,
    {
      label: "Delete announcement",
      onClick: () => {
        actions.removeChain(chain);
      },
    },
  ];
}

export function stockMenu(
  block: Block,
  actions: StockMenuActions,
): MenuEntry[] {
  return [
    {
      label: "Play",
      onClick: () => {
        actions.play([block]);
      },
    },
    {
      label: "Add to the end",
      bold: true,
      onClick: () => {
        actions.addToEnd(block);
      },
    },
    {
      label: "Copy",
      shortcut: "Ctrl/Cmd+C",
      onClick: () => {
        actions.copy(block);
      },
    },
    {
      label: "Start a new announcement",
      onClick: () => {
        actions.startNew(block);
      },
    },
  ];
}

export function openMenu(event: MouseEvent, entries: MenuEntry[]): void {
  const bounds = event.currentTarget.getBoundingClientRect();
  openContextMenu(
    {
      clientX: event.clientX === 0 ? bounds.left : event.clientX,
      clientY: event.clientY === 0 ? bounds.bottom : event.clientY,
      preventDefault: () => {
        event.preventDefault();
      },
    },
    entries,
  );
}
