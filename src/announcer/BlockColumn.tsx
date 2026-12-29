import { useMemo, useState, type MouseEvent, type PointerEvent } from "react";
import { BlockView } from "./BlockView";
import type { Clip } from "./catalogue";
import { blockOf, type Block } from "./model";
import type { PlayerState } from "./player";
import { soundOf } from "./sounds";

const shownAtOnce = 40;

export interface StockActions {
  sounds: PlayerState["sounds"];
  onPress: (event: PointerEvent<HTMLElement>, block: Block) => void;
  onHear: (event: MouseEvent, block: Block) => void;
  onAdd: (block: Block) => void;
  onMenu: (event: MouseEvent, block: Block) => void;
}

const noBlocks: readonly Block[] = [];

interface BlockColumnProps extends StockActions {
  id: string;
  title: string;
  isWide?: boolean;
  before?: readonly Block[];
  clips: readonly Clip[];
  emptyText: string;
}

export function BlockColumn({
  id,
  title,
  isWide = false,
  before = noBlocks,
  clips,
  emptyText,
  sounds,
  onPress,
  onHear,
  onAdd,
  onMenu,
}: BlockColumnProps) {
  const [shown, setShown] = useState(shownAtOnce);
  const blocks = useMemo(
    () => [...before, ...clips.slice(0, shown).map((clip) => blockOf(clip))],
    [before, clips, shown],
  );
  const count = before.length + clips.length;
  return (
    <section
      id={id}
      className={isWide ? "ab-column ab-wide" : "ab-column"}
      aria-label={title}
    >
      <h2>
        {title} <small>{count}</small>
      </h2>
      <ul className="ab-stock">
        {blocks.map((block) => (
          <li key={block.kind === "clip" ? block.key : block.id}>
            <BlockView
              block={block}
              isListed
              sound={soundOf(block, sounds)}
              onPress={onPress}
              onActivate={onHear}
              onAdd={onAdd}
              onMenu={onMenu}
            />
          </li>
        ))}
        {count === 0 && <li className="ab-none">{emptyText}</li>}
        {clips.length > shown && (
          <li>
            <button
              type="button"
              className="ab-more"
              onClick={() => {
                setShown(shown + shownAtOnce);
              }}
            >
              Show more
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
