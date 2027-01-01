import { memo, type MouseEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Flag } from "./BlockShape";
import { BlockView } from "./BlockView";
import { outline } from "./shape";
import { speakersOf } from "./speakers";
import { soundOf } from "./sounds";
import {
  hasRecordings,
  sentenceLanguages,
  shownLanguages,
  type Language,
  type Tone,
} from "./catalogue";
import { Bin, Icon } from "./glyphs";
import { Helper } from "./Helper";
import { StartPanel, type StartActions } from "./StartPanel";
import {
  blockHeight,
  placedChain,
  sizeOf,
  textOf,
  type PlacedBlock,
  type PlacedChain,
} from "./layout";
import { languageNames } from "./looks";
import type { Block, Chain, ClipBlock } from "./model";
import type { PlayerState } from "./player";
import type { Drag } from "./useBlockDrag";
import type { DropZones } from "./zones";

const widestDragRow = 520;

export interface AreaActions {
  pressBlock: (event: PointerEvent<HTMLElement>, block: Block) => void;
  pressChain: (event: PointerEvent<HTMLElement>, chain: Chain) => void;
  activate: (event: MouseEvent, block: Block) => void;
  menu: (event: MouseEvent, block: Block) => void;
  tone: (block: Block, tone: Tone) => void;
  play: (chain: Chain) => void;
  translate: (chain: Chain, to: Language) => void;
  clearSelection: () => void;
  playFrom: (block: Block) => void;
  swap: (block: ClipBlock) => void;
  acceptGhost: () => void;
  activateChain: (event: MouseEvent, chain: Chain) => void;
  chainMenu: (event: MouseEvent, chain: Chain) => void;
  duplicateChain: (chain: Chain) => void;
  removeChain: (chain: Chain) => void;
  areaMenu: (event: MouseEvent) => void;
}

interface BuildingAreaProps {
  zones: DropZones;
  chains: readonly Chain[];
  placed: readonly PlacedChain[];
  drag: Drag | null;
  selectedBlock: string | null;
  marked: ReadonlySet<string>;
  selectedChain: string | null;
  player: PlayerState;
  played: ReadonlySet<string>;
  isHelperHidden: boolean;
  ghosts: readonly PlacedBlock[];
  start: StartActions;
  actions: AreaActions;
}

function languageAbove(
  { length }: { length: number },
  language: Language,
): Language | null {
  return length > 1 ? language : null;
}

function opensAfter(block: Block | undefined): boolean {
  return block?.kind !== "clip" || block.tone === "hoch";
}

function isOnButton({ target }: { target: EventTarget }): boolean {
  return target instanceof Element && target.closest("button") !== null;
}

function ChainHead({
  placed,
  isSelected,
  actions,
}: {
  placed: PlacedChain;
  isSelected: boolean;
  actions: AreaActions;
}) {
  const { chain, x, y } = placed;
  const name = languageNames[chain.language];
  const speakers = speakersOf(chain.blocks).length;
  return (
    <div
      className={isSelected ? "ab-head ab-selected" : "ab-head"}
      style={{ left: x, top: y }}
      title="Click to select the whole announcement, drag to move it"
      onContextMenu={(event) => {
        actions.chainMenu(event, chain);
      }}
      onPointerDown={(event) => {
        if (!isOnButton(event)) {
          actions.pressChain(event, chain);
        }
      }}
      onClick={(event) => {
        if (!isOnButton(event)) {
          actions.activateChain(event, chain);
        }
      }}
    >
      <button
        type="button"
        aria-label={`Play the ${name} announcement`}
        onClick={() => {
          actions.play(chain);
        }}
      >
        <Icon name="play" size={15} />
        Play
      </button>
      {shownLanguages.length > 0 && (
        <>
          <Flag language={chain.language} />
          <b>{name}</b>
        </>
      )}
      <span className="ab-head-count">{`${String(chain.blocks.length)} blocks`}</span>
      {speakers > 1 && (
        <span
          className="ab-head-count"
          title="Right-click to separate the speakers"
        >
          {`${String(speakers)} speakers`}
        </span>
      )}
      {sentenceLanguages
        .filter((language) => language !== chain.language)
        .map((language) => (
          <button
            key={language}
            type="button"
            className="ab-translate"
            aria-label={`Translate to ${languageNames[language]}`}
            title={`Add this announcement in ${languageNames[language]} below`}
            onClick={() => {
              actions.translate(chain, language);
            }}
          >
            <Flag language={language} />
          </button>
        ))}
      <button
        type="button"
        aria-label={`Duplicate the ${name} announcement`}
        title="Duplicate the whole announcement"
        onClick={() => {
          actions.duplicateChain(chain);
        }}
      >
        <Icon name="copy" size={15} />
      </button>
      <button
        type="button"
        aria-label={`Delete the ${name} announcement`}
        title="Delete the whole announcement"
        onClick={() => {
          actions.removeChain(chain);
        }}
      >
        <Icon name="bin" size={15} />
      </button>
    </div>
  );
}

function isOnEmptyArea({ target }: { target: EventTarget }): boolean {
  return (
    target instanceof Element && target.closest(".ab-block, .ab-head") === null
  );
}

interface FloatingProps {
  drag: Drag;
  player: PlayerState;
  zones: DropZones;
}

function Floating({ drag, player, zones }: FloatingProps) {
  const { blocks } = placedChain(
    {
      id: "floating",
      language: drag.language,
      x: 0,
      y: 0,
      blocks: drag.carried,
    },
    widestDragRow,
  );
  const [first] = blocks;
  if (first === undefined) {
    return null;
  }
  return createPortal(
    <div
      className="ab-floating"
      ref={zones.attach("floating")}
      style={{ left: drag.left, top: drag.top }}
      aria-hidden="true"
    >
      {blocks.map(({ block, x, y }, index) => (
        <BlockView
          key={block.id}
          block={block}
          hasNotch={opensAfter(drag.carried[index - 1])}
          shownLanguage={languageAbove(drag.carried, drag.language)}
          left={x - first.x}
          top={y - first.y}
          sound={soundOf(block, player.sounds)}
        />
      ))}
    </div>,
    document.body,
  );
}

function GhostBlocks({
  ghosts,
  language,
  onAccept,
}: {
  ghosts: readonly PlacedBlock[];
  language: Language | null;
  onAccept: () => void;
}) {
  const words = ghosts.map(({ block }) => textOf(block)).join(" ");
  const label = `Add "${words}"`;
  return (
    <div className="ab-suggested" title={label} onClick={onAccept}>
      <button type="button" className="ab-suggested-button" tabIndex={-1}>
        {label}
      </button>
      <div aria-hidden="true">
        {ghosts.map(({ block, x, y }) => (
          <BlockView
            key={block.id}
            block={block}
            shownLanguage={language}
            left={x}
            top={y}
          />
        ))}
        {ghosts.slice(-1).map(({ x, y, width }) => (
          <kbd key="hint" style={{ left: x + width - 34, top: y - 9 }}>
            Tab
          </kbd>
        ))}
      </div>
    </div>
  );
}

export const BuildingArea = memo(function BuildingArea({
  zones,
  chains,
  placed,
  drag,
  selectedBlock,
  marked,
  selectedChain,
  player,
  played,
  isHelperHidden,
  ghosts,
  start,
  actions,
}: BuildingAreaProps) {
  const bottom = placed.reduce(
    (most, chain) => Math.max(most, chain.bottom),
    0,
  );
  const target = drag?.target;
  const ghost = drag?.carried[0];
  return (
    <div className="ab-stage">
      <div
        className="ab-surface"
        ref={zones.attach("board")}
        role="group"
        aria-label="Building area"
        onContextMenu={(event) => {
          if (isOnEmptyArea(event)) {
            actions.areaMenu(event);
          }
        }}
        onPointerDown={(event) => {
          if (isOnEmptyArea(event)) {
            actions.clearSelection();
          }
        }}
      >
        <div
          className="ab-world"
          ref={zones.attach("world")}
          style={{ height: bottom + 140 }}
        >
          {placed.length === 0 && <StartPanel {...start} />}
          {placed.map((chain) => (
            <div key={chain.chain.id}>
              {chain.blocks.length > 1 && (
                <ChainHead
                  placed={chain}
                  isSelected={chain.chain.id === selectedChain}
                  actions={actions}
                />
              )}
              {chain.blocks.map(({ block, x, y }, index) => (
                <BlockView
                  key={block.id}
                  block={block}
                  hasNotch={opensAfter(chain.chain.blocks[index - 1])}
                  shownLanguage={languageAbove(
                    chain.blocks,
                    chain.chain.language,
                  )}
                  left={x}
                  top={y}
                  sound={soundOf(block, player.sounds)}
                  isSelected={
                    marked.size === 0
                      ? block.id === selectedBlock
                      : marked.has(block.id)
                  }
                  isPlaying={block.id === player.playing}
                  isPlayed={played.has(block.id)}
                  onPress={actions.pressBlock}
                  onActivate={actions.activate}
                  onMenu={actions.menu}
                  onTone={actions.tone}
                  onDouble={actions.playFrom}
                  onSwap={actions.swap}
                />
              ))}
            </div>
          ))}
          {ghosts.length > 0 && (
            <GhostBlocks
              ghosts={ghosts}
              language={
                chains.find(({ id }) => id === selectedChain)?.language ?? null
              }
              onAccept={actions.acceptGhost}
            />
          )}
          {target?.type === "snap" && ghost !== undefined && (
            <svg
              className="ab-ghost"
              style={{ left: target.x, top: target.y }}
              width={sizeOf(ghost).width + 12}
              height={blockHeight}
              aria-hidden="true"
            >
              <path d={outline(sizeOf(ghost).width, true, opensAfter(ghost))} />
            </svg>
          )}
        </div>
      </div>
      <Helper chains={chains} isHidden={!hasRecordings || isHelperHidden} />
      <div
        className={target?.type === "bin" ? "ab-bin ab-hot" : "ab-bin"}
        ref={zones.attach("bin")}
      >
        <Bin />
        <span>Delete</span>
      </div>
      {drag !== null && <Floating drag={drag} player={player} zones={zones} />}
    </div>
  );
});
