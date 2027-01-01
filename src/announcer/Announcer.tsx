import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { saveFile } from "../ui/saveFile";
import "./announcer.css";
import { Gradients } from "./BlockShape";
import { blockElement } from "./blockElement";
import { BlockBox } from "./BlockBox";
import { pickerPlace } from "./pickerPlace";
import { SwapPicker, type SwapRequest } from "./SwapPicker";
import { SplitFlapBoard } from "./board/SplitFlapBoard";
import { BuildingArea, type AreaActions } from "./BuildingArea";
import {
  canAnnounce,
  canBeRandom,
  firstLanguage,
  firstVoice,
  isKnownClip,
  spokenLanguage,
  voiceIn,
  type Language,
  type Tone,
} from "./catalogue";
import {
  appended,
  blocksBetween,
  blockWithId,
  chainHolding,
  chainWith,
  neighbourOf,
  pasted,
  reordered,
  replaced,
  snippetsOf,
  type Snippet,
  withoutBlock,
  withoutBlocks,
  withPause,
  withTone,
} from "./chains";
import { CommandBar } from "./CommandBar";
import { areaMenu, noCommands, type CommandRuns } from "./commands";
import { OpenDialog, SaveDialog } from "./Dialogs";
import { exportedWav, fileNameFor } from "./exporting";
import { changed, historyOf, redone, undone } from "./history";
import {
  arranged,
  helperWouldCover,
  placeBelow,
  textOf,
  tidied,
} from "./layout";
import { counted, languageNames } from "./looks";
import {
  blockMenu,
  chainMenu,
  markedMenu,
  openMenu,
  stockMenu,
  type EditActions,
} from "./menus";
import { copyOf, type Block, type Chain, type ClipBlock } from "./model";
import { randomAnnouncement } from "./random";
import { randomOnBoard } from "./randomOnBoard";
import { SentenceLine } from "./SentenceLine";
import { splitBefore, takenOut } from "./snapping";
import { blocksOfSentence } from "./sentence";
import { freeName, keepArea, loadArea, saveAnnouncement } from "./storage";
import { SoundProblem } from "./SoundProblem";
import { SuggestionBar } from "./SuggestionBar";
import { TemplateDialog } from "./templates/TemplateDialog";
import { hasTemplates } from "./templates/templates";
import { translated } from "./translating";
import { hasOtherSpeaker, separatedBySpeaker } from "./speakers";
import { useAnnouncementPlayer } from "./useAnnouncementPlayer";
import { useAreaKeys } from "./useAreaKeys";
import { useAreaSize } from "./useAreaSize";
import { useBlockDrag } from "./useBlockDrag";
import { LiveView } from "./live/LiveView";
import { useNextBlocks } from "./useNextBlocks";
import { useStable } from "./useStable";
import { useLongPress } from "../ui/useLongPress";
import { DropZones } from "./zones";

const exampleSentence =
  "Gleis 2 Einfahrt ICE 623 nach Dortmund Hbf über Köln Hbf Abfahrt 12:05";

const foldedBelow = 860;

const noBlocks: readonly Block[] = [];
const nothingMarked: ReadonlySet<string> = new Set();

function suggestedName(blocks: readonly Block[]): string {
  const spoken = blocks.filter(({ kind }) => kind !== "pause");
  return freeName(spoken.slice(0, 5).map(textOf).join(" ").slice(0, 80));
}

export function Announcer() {
  const [history, setHistory] = useState(() =>
    historyOf(loadArea(isKnownClip)),
  );
  const chains = history.present;
  const [loadedChains] = useState(chains);
  const isAreaKept = useRef(false);
  const [selectedBlock, setSelectedBlock] = useState<string | null>(null);
  const [marked, setMarked] = useState(nothingMarked);
  const [isPicking, setPicking] = useState(false);
  const [chosenChain, setChosenChain] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [language, setLanguage] = useState(firstLanguage);
  const [chosenVoice, setVoice] = useState(firstVoice);
  const voice = voiceIn(language, chosenVoice);
  const announced = spokenLanguage(language);
  const searchedText = useDeferredValue(text);
  const [swapping, setSwapping] = useState<SwapRequest | null>(null);
  const [refusedAfter, setRefusedAfter] = useState<readonly Block[] | null>(
    null,
  );
  const [isFolded, setFolded] = useState(() => window.innerWidth < foldedBelow);
  const [dialog, setDialog] = useState<"save" | "open" | "templates" | null>(
    null,
  );
  const [message, setMessage] = useState(
    "Click a block to hear it. Double-click plays from there.",
  );
  const [isLive, setLive] = useState(false);
  const [queue, setQueue] = useState<readonly Block[]>([]);
  const { player, state, sound, changeSound, volume, changeVolume } =
    useAnnouncementPlayer();

  const root = useRef<HTMLDivElement>(null);
  const sentence = useRef<HTMLInputElement>(null);
  const focusNext = useRef<string | null>(null);
  const clipboard = useRef<readonly Snippet[]>([]);
  const [zones] = useState(() => new DropZones());
  const area = useAreaSize(root, ".ab-surface");
  useLongPress(root);

  const selectedChain =
    chains.find(({ id }) => id === chosenChain) ??
    chains.find(({ blocks }) => blocks.length > 1) ??
    chains[0] ??
    null;
  const playingChain = chainHolding(chains, state.playing);
  const boardChain = playingChain ?? selectedChain;
  const playingAt = queue.findIndex(({ id }) => id === state.playing);
  const played = useMemo(
    () => new Set(queue.slice(0, Math.max(0, playingAt)).map(({ id }) => id)),
    [queue, playingAt],
  );

  useEffect(() => {
    if (chains !== loadedChains || isAreaKept.current) {
      isAreaKept.current = true;
      keepArea(chains);
    }
    player.prepare(chains.flatMap(({ blocks }) => blocks));
  }, [chains, loadedChains, player]);

  const shownBlock = state.playing ?? selectedBlock;
  useEffect(() => {
    if (shownBlock !== null) {
      blockElement(root.current, shownBlock)?.scrollIntoView({
        block: "nearest",
      });
    }
  }, [shownBlock]);

  useEffect(() => {
    if (focusNext.current !== null) {
      blockElement(root.current, focusNext.current, ".ab-hit")?.focus();
      focusNext.current = null;
    }
  }, [chains]);

  const isAudible = state.isPlaying || state.isBackgroundAudible;
  const stop = () => {
    player.stop();
    setQueue([]);
  };
  const play = (blocks: readonly Block[]) => {
    setQueue(blocks);
    player.play(blocks).catch(() => {
      setMessage("The announcement could not be played.");
    });
  };
  const commit = (next: readonly Chain[]) => {
    if (next === chains) {
      return;
    }
    stop();
    setMarked(nothingMarked);
    setHistory((before) => changed(before, [...next]));
  };
  const travel = (step: typeof undone<Chain[]>) => {
    stop();
    setSelectedBlock(null);
    setMarked(nothingMarked);
    setHistory(step);
    setMessage(step === undone ? "Undone." : "Redone.");
  };
  const undo = () => {
    travel(undone);
  };
  const redo = () => {
    travel(redone);
  };
  const select = (blockId: string) => {
    setMarked(nothingMarked);
    setSelectedBlock(blockId);
    setChosenChain(chainHolding(chains, blockId)?.id ?? null);
  };
  const mark = (next: ReadonlySet<string>) => {
    setMarked(next);
    setMessage(
      next.size === 0
        ? "Nothing selected."
        : `${counted(next.size, "block")} selected. Del deletes, Esc clears the selection.`,
    );
  };
  const toggleMark = (block: Block) => {
    const next = new Set(marked);
    const first = blockWithId(chains, selectedBlock);
    if (next.size === 0 && first !== null) {
      next.add(first.id);
    }
    const isAdded = marked.size === 0 || !next.has(block.id);
    if (isAdded) {
      next.add(block.id);
    } else {
      next.delete(block.id);
    }
    setSelectedBlock(isAdded ? block.id : null);
    mark(next);
  };
  const markUpTo = (block: Block) => {
    const row = blocksBetween(chains, selectedBlock, block.id);
    mark(new Set([...marked, ...row.map(({ id }) => id)]));
    setSelectedBlock(block.id);
  };
  const removeMarked = () => {
    commit(withoutBlocks(chains, marked));
    setSelectedBlock(null);
    setMessage(
      `${counted(marked.size, "block")} deleted. Undo brings them back.`,
    );
  };
  const selectAll = () => {
    setPicking(false);
    mark(new Set(chains.flatMap(({ blocks }) => blocks).map(({ id }) => id)));
  };
  const snippetsAt = (focused: string | null) => {
    const single = focused ?? selectedBlock;
    const alone = new Set(single === null ? [] : [single]);
    return snippetsOf(chains, marked.size > 0 ? marked : alone);
  };
  const countIn = (snippets: readonly Snippet[]) =>
    counted(snippets.flatMap(({ blocks }) => blocks).length, "block");
  const copySnippets = (snippets: readonly Snippet[]) => {
    if (snippets.length === 0) {
      return false;
    }
    clipboard.current = snippets;
    setMessage(`${countIn(snippets)} copied. Ctrl/Cmd+V pastes.`);
    return true;
  };
  const cutSnippets = (snippets: readonly Snippet[]) => {
    if (snippets.length === 0) {
      return false;
    }
    clipboard.current = snippets;
    const taken = snippets.flatMap(({ blocks }) => blocks).map(({ id }) => id);
    commit(withoutBlocks(chains, new Set(taken)));
    setSelectedBlock(null);
    setMessage(`${countIn(snippets)} cut. Ctrl/Cmd+V pastes.`);
    return true;
  };
  const addCopies = (snippets: readonly Snippet[], done: string) => {
    if (snippets.length === 0) {
      return false;
    }
    const { chains: next, made } = pasted(chains, snippets, area.width);
    const added = made.flatMap(({ blocks }) => blocks);
    commit(next);
    setPicking(false);
    mark(new Set(added.map(({ id }) => id)));
    setSelectedBlock(added.at(-1)?.id ?? null);
    setChosenChain(made.at(-1)?.id ?? null);
    setMessage(`${countIn(made)} ${done} below.`);
    return true;
  };
  const paste = () => addCopies(clipboard.current, "pasted");
  const copy = (focused: string | null) => copySnippets(snippetsAt(focused));
  const cut = (focused: string | null) => cutSnippets(snippetsAt(focused));
  const duplicate = (focused: string | null) =>
    addCopies(snippetsAt(focused), "duplicated");
  const editsOf = (snippets: readonly Snippet[]): EditActions => ({
    copy: () => {
      copySnippets(snippets);
    },
    cut: () => {
      cutSnippets(snippets);
    },
    paste: clipboard.current.length === 0 ? null : paste,
    duplicate: () => {
      addCopies(snippets, "duplicated");
    },
  });
  const playChain = (chain: Chain) => {
    setChosenChain(chain.id);
    play(chain.blocks);
  };

  const remove = (blockId: string | null) => {
    const blocks = chainHolding(chains, blockId)?.blocks;
    if (blockId === null || blocks === undefined) {
      return;
    }
    const at = blocks.findIndex(({ id }) => id === blockId);
    focusNext.current = (blocks[at - 1] ?? blocks[at + 1])?.id ?? null;
    commit(withoutBlock(chains, blockId));
    setSelectedBlock(null);
    setMessage("Block deleted. Undo brings it back.");
  };
  const removeChain = (chain: Chain) => {
    const at = chains.indexOf(chain);
    const neighbour = chains[at - 1] ?? chains[at + 1];
    focusNext.current = neighbour?.blocks[0]?.id ?? null;
    commit(chains.filter(({ id }) => id !== chain.id));
    setSelectedBlock(null);
    setMessage("Announcement deleted. Undo brings it back.");
  };
  const switchTone = (block: Block, tone: Tone) => {
    commit(withTone(chains, block.id, tone));
    select(block.id);
    setMessage(
      tone === "tief"
        ? "The voice goes down: the sentence ends here."
        : "The voice stays up: the sentence goes on.",
    );
  };
  const addChain = (blocks: Block[], spoken = language) => {
    const made = chainWith(blocks, spoken, placeBelow(chains, area.width));
    commit([...chains, made]);
    setChosenChain(made.id);
    setSelectedBlock(blocks[0]?.id ?? null);
    return made;
  };
  const addToEnd = (wanted: readonly Block[]) => {
    const blocks = wanted.map(copyOf);
    if (hasOtherSpeaker(selectedChain, blocks)) {
      addChain(blocks);
      play(blocks);
      setMessage(
        "Another speaker, so it starts a new announcement. Drag it over to mix them.",
      );
      return blocks;
    }
    const { chains: next, chainId } = appended(
      chains,
      selectedChain?.id ?? null,
      blocks,
      language,
      area.width,
    );
    commit(next);
    setChosenChain(chainId);
    play(blocks);
    setMessage("Added to the end of the announcement.");
    return blocks;
  };
  const addSuggestion = (wanted: readonly Block[]) => {
    const last = addToEnd(wanted).at(-1)?.id ?? null;
    setSelectedBlock(last);
    return last;
  };
  const playFrom = (block: Block) => {
    const blocks = chainHolding(chains, block.id)?.blocks ?? [];
    play(blocks.slice(blocks.findIndex(({ id }) => id === block.id)));
  };
  const swapTo = (block: ClipBlock) => {
    setSwapping(null);
    focusNext.current = block.id;
    commit(replaced(chains, block.id, block));
    setSelectedBlock(block.id);
    play([block]);
    setMessage(`Swapped for "${textOf(block)}".`);
  };
  const translate = (chain: Chain, to: Language) => {
    const settled = arranged(chains, area.width);
    const positions = new Map(settled.map((entry) => [entry.chain.id, entry]));
    const next = chains.map((other) => {
      const at = positions.get(other.id);
      return at === undefined ? other : { ...other, x: at.x, y: at.y };
    });
    const index = chains.findIndex(({ id }) => id === chain.id);
    const source = next[index];
    if (source === undefined) {
      return;
    }
    const made = chainWith(translated(chain.blocks, to), to, {
      x: source.x,
      y: source.y + 1,
    });
    commit(next.toSpliced(index + 1, 0, made));
    setChosenChain(made.id);
    setSelectedBlock(made.blocks[0]?.id ?? null);
    setMessage(`Added in ${languageNames[to]} below.`);
  };
  const random = () => {
    const made =
      voice === null
        ? {
            language: announced,
            blocks: canAnnounce ? randomAnnouncement(announced) : [],
          }
        : randomOnBoard(voice, language);
    const { blocks } = made;
    if (blocks.length === 0) {
      setMessage("No random announcement could be made. Try another voice.");
      return;
    }
    addChain(blocks, made.language);
    play(blocks);
    setMessage("Attention please, a random announcement.");
  };
  const build = (blocks: Block[]) => {
    addChain(blocks);
    setText("");
    const grey = blocks.filter(({ kind }) => kind === "word").length;
    setMessage(
      grey === 0
        ? `Made from ${counted(blocks.length, "block")}.`
        : `${counted(grey, "word")} not recorded. Click a grey block for something similar.`,
    );
  };
  const example = () => {
    const blocks = blocksOfSentence(exampleSentence, "dt");
    setLanguage("dt");
    addChain(blocks, "dt");
    play(blocks);
    setMessage("The arrow at the bottom of a block swaps it for another one.");
  };
  const exportWav = async (chain: Chain) => {
    setMessage("Creating the WAV file…");
    try {
      const exported = await exportedWav(player, chain.blocks, sound);
      if (exported === null) {
        setMessage("Nothing to export: none of these blocks has sound.");
        return;
      }
      const name = fileNameFor(chain.blocks);
      saveFile(exported.file, name);
      setMessage(
        exported.missing === 0
          ? `Saved as ${name}.`
          : `Saved as ${name}, but ${counted(exported.missing, "block")} had no sound.`,
      );
    } catch {
      setMessage("The announcement could not be exported.");
    }
  };

  const showMarkedMenu = (event: MouseEvent, block: Block) => {
    const blocks = chains.flatMap((chain) => chain.blocks);
    openMenu(
      event,
      markedMenu(
        block,
        blocks.filter(({ id }) => marked.has(id)),
        {
          play,
          mark: toggleMark,
          ...editsOf(snippetsAt(null)),
          removeMarked,
          clear: () => {
            mark(nothingMarked);
          },
        },
      ),
    );
  };
  const showMenu = (event: MouseEvent, block: Block) => {
    if (marked.size > 0) {
      showMarkedMenu(event, block);
      return;
    }
    select(block.id);
    openMenu(
      event,
      blockMenu(block, chains, {
        ...editsOf(snippetsAt(block.id)),
        play,
        playFrom,
        swap: openPicker,
        tone: switchTone,
        pause: (paused, seconds) => {
          commit(withPause(chains, paused.id, seconds));
          select(paused.id);
          setMessage(`Pause set to ${counted(seconds, "second")}.`);
        },
        replaceWord: (word, next) => {
          commit(replaced(chains, word.id, next));
          setSelectedBlock(next.id);
        },
        takeOut: (taken) => {
          commit(takenOut(chains, taken, area.width));
        },
        splitBefore: (first) => {
          commit(splitBefore(chains, first, area.width));
        },
        mark: (first) => {
          setPicking(true);
          mark(new Set([first.id]));
          setMessage(
            "Click more blocks to select them. Esc clears the selection.",
          );
        },
        remove,
        removeChain,
      }),
    );
  };
  const markChain = (chain: Chain, others: ReadonlySet<string>) => {
    setChosenChain(chain.id);
    mark(new Set([...others, ...chain.blocks.map(({ id }) => id)]));
  };
  const showChainMenu = (event: MouseEvent, chain: Chain) => {
    markChain(chain, nothingMarked);
    openMenu(
      event,
      chainMenu(chain, {
        ...editsOf([chain]),
        play: playChain,
        exportWav: (exported) => {
          void exportWav(exported);
        },
        translate,
        separate: (mixed) => {
          commit(separatedBySpeaker(chains, mixed, area.width));
          setMessage("Every speaker has an announcement of their own now.");
        },
        removeChain,
      }),
    );
  };
  const copyFromStock = (block: Block) => {
    copySnippets([{ language, blocks: [block] }]);
  };
  const showStockMenu = (event: MouseEvent, block: Block) => {
    openMenu(
      event,
      stockMenu(block, {
        play,
        addToEnd: (added) => {
          addToEnd([added]);
        },
        copy: copyFromStock,
        startNew: (first) => {
          addChain([copyOf(first)]);
          setMessage("Started a new announcement.");
        },
      }),
    );
  };
  const openPicker = (block: ClipBlock) => {
    const bounds = root.current?.getBoundingClientRect();
    const at = blockElement(root.current, block.id)?.getBoundingClientRect();
    if (bounds === undefined || at === undefined) {
      return;
    }
    select(block.id);
    setSwapping({
      block,
      ...pickerPlace(at.right - bounds.left, at.bottom - bounds.top, bounds),
    });
  };

  const { drag, startPress, cancelDrag, isClickAfterDrag } = useBlockDrag({
    chains,
    areaWidth: area.width,
    language,
    zones,
    onLift: () => {
      stop();
      setSelectedBlock(null);
    },
    onDrop: (next, chainId, note) => {
      commit(next);
      if (chainId !== null) {
        setChosenChain(chainId);
      }
      if (note !== "") {
        setMessage(note);
      }
    },
  });

  const closePicker = () => {
    if (swapping !== null) {
      blockElement(root.current, swapping.block.id, ".ab-swap-button")?.focus();
    }
    setSwapping(null);
  };
  const closeDialog = () => {
    setDialog(null);
  };
  const escape = () => {
    if (dialog !== null) {
      closeDialog();
    } else if (drag !== null) {
      cancelDrag();
    } else if (marked.size > 0) {
      mark(nothingMarked);
    } else if (isAudible) {
      stop();
    } else {
      setRefusedAfter(suggestedAfter);
    }
  };
  const selectTowards = (next: string | null) => {
    if (next !== null) {
      select(next);
      blockElement(root.current, next, ".ab-hit")?.focus();
    }
  };
  const playSelected = () => {
    if (selectedChain === null) {
      setMessage("There is nothing to play yet.");
    } else {
      playChain(selectedChain);
    }
  };
  const placed = useMemo(
    () => drag?.placed ?? arranged(chains, area.width),
    [drag?.placed, chains, area.width],
  );
  const suggestedAfter = selectedChain?.blocks ?? noBlocks;
  const { suggestions, nextPiece, ghosts } = useNextBlocks(
    selectedChain,
    language,
    placed,
    area.width,
    drag !== null || refusedAfter === suggestedAfter,
  );
  const isGhostInPlace = ghosts.length > 0 || drag !== null;
  const acceptGhost = () => {
    if (nextPiece !== undefined) {
      focusNext.current = addSuggestion(nextPiece.blocks);
    }
  };
  useAreaKeys(root, {
    isLocked: isLive || dialog !== null || drag !== null || swapping !== null,
    escape,
    togglePlay: isAudible ? stop : playSelected,
    acceptGhost: (focused) => {
      const last = suggestedAfter.at(-1)?.id;
      const isAtEnd = last !== undefined && (focused ?? selectedBlock) === last;
      if (!isAtEnd || ghosts.length === 0) {
        return false;
      }
      acceptGhost();
      return true;
    },
    undo,
    redo,
    selectAll,
    copy,
    cut,
    paste,
    duplicate,
    fileCommand: (name) => commands[name],
    remove: (focused) => {
      if (marked.size > 0) {
        removeMarked();
      } else {
        remove(focused ?? selectedBlock);
      }
    },
    removeChain: (focused) => {
      const chain =
        focused === null
          ? chains.find(({ id }) => id === chosenChain)
          : chainHolding(chains, focused);
      const [first, second] = chain?.blocks ?? [];
      const isShownChosen =
        second !== undefined || first?.id === (focused ?? selectedBlock);
      if (chain && isShownChosen) {
        removeChain(chain);
      }
    },
    select: (focused, direction) => {
      const shown = placed.map(({ chain }) => chain);
      selectTowards(neighbourOf(shown, focused ?? selectedBlock, direction));
    },
    reorder: (focused, step) => {
      const blockId = focused ?? selectedBlock;
      if (blockId !== null) {
        commit(reordered(chains, blockId, step));
      }
    },
  });

  const joined = chains.filter(({ blocks }) => blocks.length > 1);
  const blockCount = chains.reduce(
    (count, { blocks }) => count + blocks.length,
    0,
  );
  const selected = blockWithId(chains, selectedBlock);
  const selectedText =
    selected === null ? "No block selected" : textOf(selected);
  const selectionText =
    marked.size === 0
      ? selectedText
      : `${counted(marked.size, "block")} selected`;

  const actions = useStable<AreaActions>({
    pressBlock: (event, block) => {
      startPress(event, { kind: "block", id: block.id });
    },
    pressChain: (event, chain) => {
      setChosenChain(chain.id);
      startPress(event, { kind: "chain", id: chain.id });
    },
    activate: (event, block) => {
      if (isClickAfterDrag(event)) {
        return;
      }
      const isSelecting = marked.size > 0;
      if (event.ctrlKey || event.metaKey || (isPicking && isSelecting)) {
        setPicking(isPicking && isSelecting);
        toggleMark(block);
        return;
      }
      if (event.shiftKey) {
        markUpTo(block);
        return;
      }
      select(block.id);
      if (block.kind === "word") {
        showMenu(event, block);
      } else if (event.detail < 2) {
        play([block]);
      }
    },
    menu: showMenu,
    tone: switchTone,
    play: playChain,
    translate,
    clearSelection: () => {
      setMarked(nothingMarked);
      setSelectedBlock(null);
    },
    playFrom,
    swap: openPicker,
    activateChain: (event, chain) => {
      if (!isClickAfterDrag(event)) {
        const isAdding = event.ctrlKey || event.metaKey || isPicking;
        markChain(chain, isAdding ? marked : nothingMarked);
      }
    },
    chainMenu: showChainMenu,
    duplicateChain: (chain) => {
      addCopies([chain], "duplicated");
    },
    removeChain,
    areaMenu: (event) => {
      openMenu(
        event,
        areaMenu(commands, {
          paste: clipboard.current.length === 0 ? null : paste,
          selectAll: chains.length === 0 ? null : selectAll,
        }),
      );
    },
    acceptGhost,
  });
  const toggleLive = () => {
    stop();
    setLive(!isLive);
  };
  const editLive = (blocks: Block[]) => {
    setLive(false);
    addChain(blocks, announced);
    setMessage("Added to the building area. Change it as you like.");
  };
  const start = useStable({
    random,
    write: () => {
      sentence.current?.focus();
    },
    example,
    live: toggleLive,
  });
  const box = useStable({
    press: (event: PointerEvent<HTMLElement>, block: Block) => {
      startPress(event, { kind: "stock", block });
    },
    hear: (event: MouseEvent, block: Block) => {
      if (event.detail < 2) {
        play([block]);
        setMessage(
          "Drag it to the right, or double-click to add it at the end.",
        );
      }
    },
    add: (block: Block) => {
      addToEnd([block]);
    },
    copy: (block: Block) => {
      if (marked.size > 0) {
        copy(null);
      } else {
        copyFromStock(block);
      }
    },
    menu: showStockMenu,
    addSuggestion: (blocks: Block[]) => {
      addSuggestion(blocks);
    },
  });
  const fold = useCallback(() => {
    setFolded((folded) => !folded);
  }, []);

  const isEmpty = chains.length === 0;
  const commands: CommandRuns = {
    save: isEmpty
      ? null
      : () => {
          setDialog("save");
        },
    open: () => {
      setDialog("open");
    },
    export:
      selectedChain === null
        ? null
        : () => {
            void exportWav(selectedChain);
          },
    clear: isEmpty
      ? null
      : () => {
          commit([]);
          setMessage("Everything cleared. Undo brings it back.");
        },
    play: selectedChain === null ? null : playSelected,
    stop: isAudible ? stop : null,
    random: canBeRandom ? random : null,
    templates: hasTemplates
      ? () => {
          setDialog("templates");
        }
      : null,
    live: canAnnounce ? toggleLive : null,
    undo: history.past.length === 0 ? null : undo,
    redo: history.future.length === 0 ? null : redo,
    tidy: () => {
      commit(tidied(chains, area.width));
      setMessage("All announcements lined up.");
    },
  };

  return (
    <div className="ab-window" ref={root}>
      <Gradients />
      <div className="ab-content" inert={dialog !== null}>
        <CommandBar
          runs={
            isLive
              ? { ...noCommands, stop: commands.stop, live: toggleLive }
              : commands
          }
          sound={sound}
          onSound={changeSound}
          volume={volume}
          onVolume={changeVolume}
        />
        {isLive ? (
          <LiveView
            player={player}
            state={state}
            language={announced}
            onLanguage={setLanguage}
            onEdit={editLive}
            isFolded={isFolded}
            onFold={fold}
          />
        ) : (
          <SentenceLine
            ref={sentence}
            text={text}
            language={language}
            onText={setText}
            onLanguage={setLanguage}
            onBuild={build}
          />
        )}
        <div className="ab-main" hidden={isLive}>
          <BlockBox
            ref={zones.attach("box")}
            text={searchedText}
            language={language}
            voice={voice}
            onVoice={setVoice}
            sounds={state.sounds}
            onPress={box.press}
            onHear={box.hear}
            onAdd={box.add}
            onCopy={box.copy}
            onMenu={box.menu}
          />
          <div className="ab-right">
            <SplitFlapBoard
              blocks={boardChain?.blocks ?? noBlocks}
              language={boardChain?.language ?? "dt"}
              playing={state.playing}
              isOnAir={state.isPlaying}
              fault={state.fault}
              level={player.level}
              isFolded={isFolded}
              onFold={fold}
            />
            <SoundProblem player={player} state={state} />
            <BuildingArea
              zones={zones}
              chains={chains}
              placed={placed}
              drag={drag}
              selectedBlock={selectedBlock}
              marked={marked}
              selectedChain={selectedChain?.id ?? null}
              player={state}
              played={played}
              isHelperHidden={helperWouldCover(placed, area.height)}
              ghosts={ghosts}
              start={start}
              actions={actions}
            />
            <SuggestionBar
              isStart={suggestedAfter.length === 0}
              suggestions={suggestions}
              inPlace={isGhostInPlace ? nextPiece : undefined}
              onAdd={box.addSuggestion}
            />
          </div>
        </div>
        <div className="ab-status">
          {!isLive && (
            <>
              <span>{`${counted(blockCount, "block")}, ${counted(joined.length, "announcement")}`}</span>
              <span className="ab-long">{selectionText}</span>
            </>
          )}
          <span className="ab-message" role="status">
            {isLive ? "" : message}
          </span>
          {!isLive && (
            <progress
              aria-label="Playback"
              max={Math.max(1, queue.length)}
              value={state.isPlaying ? Math.max(0, playingAt) + 1 : 0}
            />
          )}
          <a
            href="https://github.com/SuprexDE/bahnansage"
            target="_blank"
            rel="noopener"
          >
            GitHub
          </a>
        </div>
      </div>
      {swapping !== null && (
        <SwapPicker
          key={swapping.block.id}
          request={swapping}
          onPick={swapTo}
          onClose={closePicker}
        />
      )}
      {dialog === "save" && (
        <SaveDialog
          suggestion={suggestedName(selectedChain?.blocks ?? noBlocks)}
          onClose={closeDialog}
          onSave={(name) => {
            setMessage(
              saveAnnouncement(name, chains)
                ? `Saved "${name}".`
                : "The announcement could not be saved in this browser.",
            );
            closeDialog();
          }}
        />
      )}
      {dialog === "templates" && (
        <TemplateDialog
          language={announced}
          onHear={play}
          onBuild={(blocks) => {
            closeDialog();
            addChain(blocks, announced);
            play(blocks);
            setMessage("Made from a template. Change it as you like.");
          }}
          onClose={() => {
            stop();
            closeDialog();
          }}
        />
      )}
      {dialog === "open" && (
        <OpenDialog
          onClose={closeDialog}
          onOpen={(saved) => {
            commit(saved.chains);
            setChosenChain(null);
            setSelectedBlock(null);
            setMessage(`Opened "${saved.name}".`);
            closeDialog();
          }}
        />
      )}
    </div>
  );
}
