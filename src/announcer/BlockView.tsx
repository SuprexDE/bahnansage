import { memo, type MouseEvent, type PointerEvent } from "react";
import { clipWith, type Tone } from "./catalogue";
import { sizeOf, textOf } from "./layout";
import { counted, kindNames, languageNames, type Kind } from "./looks";
import type { Block, ClipBlock } from "./model";
import type { SoundState } from "./player";
import { isSwappable } from "./swappable";

const soundNotes: Record<SoundState, string> = {
  loading: "loading",
  ready: "",
  missing: "no recording",
  offline: "offline",
};

interface BlockViewProps {
  block: Block;
  isListed?: boolean;
  left?: number;
  top?: number;
  sound?: SoundState | undefined;
  isSelected?: boolean;
  isPlaying?: boolean;
  isPlayed?: boolean;
  onPress?: (event: PointerEvent<HTMLElement>, block: Block) => void;
  onActivate?: (event: MouseEvent, block: Block) => void;
  onAdd?: (block: Block) => void;
  onDouble?: (block: Block) => void;
  onSwap?: (block: ClipBlock) => void;
  onMenu?: (event: MouseEvent, block: Block) => void;
  onTone?: (block: Block, tone: Tone) => void;
}

interface Description {
  kind: Kind;
  caption: string;
  label: string;
  title: string;
  hasTones: boolean;
}

function describe(block: Block, sound: SoundState | undefined): Description {
  if (block.kind === "word") {
    return {
      kind: "word",
      caption: kindNames.word,
      label: `${block.word}, not recorded`,
      title: `"${block.word}" was never recorded. Click for similar blocks.`,
      hasTones: false,
    };
  }
  if (block.kind === "pause") {
    const length = counted(block.seconds, "second");
    return {
      kind: "pause",
      caption: kindNames.pause,
      label: `Pause of ${length}`,
      title: `Silence for ${length}`,
      hasTones: false,
    };
  }
  const clip = clipWith(block.key);
  const kind = clip?.group ?? "word";
  const language = clip?.language ?? null;
  const note = sound === undefined ? "" : soundNotes[sound];
  const hasTones = clip?.hasTones === true;
  const tone = block.tone === "hoch" ? "rising" : "falling";
  return {
    kind,
    caption: clip?.voice?.badge ?? kindNames[kind],
    label: [
      textOf(block),
      language === null ? "" : languageNames[language],
      clip?.voice?.name,
      hasTones ? tone : "",
      note,
    ]
      .filter(Boolean)
      .join(", "),
    title: [
      textOf(block),
      clip?.voice?.name,
      clip?.code ? `ril100 ${clip.code}` : "",
      note,
    ]
      .filter(Boolean)
      .join("\n"),
    hasTones,
  };
}

export const BlockView = memo(function BlockView({
  block,
  isListed = false,
  left,
  top,
  sound,
  isSelected = false,
  isPlaying = false,
  isPlayed = false,
  onPress,
  onActivate,
  onAdd,
  onDouble = onAdd,
  onSwap,
  onMenu,
  onTone,
}: BlockViewProps) {
  const { width, isLong } = sizeOf(block);
  const { kind, caption, label, title, hasTones } = describe(block, sound);
  const tone = block.kind === "clip" ? block.tone : "hoch";
  const isSilent =
    block.kind === "word" || sound === "missing" || sound === "offline";
  const classes = [
    "ab-block",
    kind === "trains" && "ab-red",
    isListed && "ab-listed",
    isLong && !isListed && "ab-small",
    isSilent && "ab-silent",
    isSelected && "ab-selected",
    isPlaying && "ab-playing",
    isPlayed && "ab-played",
    sound === "loading" && "ab-loading",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div
      className={classes}
      style={isListed ? undefined : { width, left, top }}
      data-block-id={block.id}
    >
      {!isListed && (
        <span className="ab-caption" aria-hidden="true">
          {caption}
        </span>
      )}
      <span className="ab-label" aria-hidden="true">
        {textOf(block)}
      </span>
      <button
        type="button"
        className="ab-hit"
        aria-label={label}
        aria-pressed={onAdd === undefined ? isSelected : undefined}
        title={title}
        onPointerDown={(event) => onPress?.(event, block)}
        onClick={(event) => onActivate?.(event, block)}
        onDoubleClick={() => onDouble?.(block)}
        onContextMenu={(event) => onMenu?.(event, block)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && onAdd !== undefined) {
            event.preventDefault();
            onAdd(block);
          }
        }}
      />
      {onSwap !== undefined && isSwappable(block) && (
        <button
          type="button"
          className="ab-swap-button"
          title="Swap for another one"
          aria-label={`Swap ${textOf(block)}`}
          onClick={() => {
            onSwap(block);
          }}
        >
          <svg width="10" height="7" viewBox="0 0 8 5" aria-hidden="true">
            <path d="M0 0h8L4 5z" fill="currentColor" />
          </svg>
        </button>
      )}
      {onTone !== undefined && hasTones && (
        <button
          type="button"
          className="ab-tone"
          title={
            tone === "hoch"
              ? "The sentence goes on. Click to end it here."
              : "The sentence ends here. Click to let it go on."
          }
          aria-label={`Change the ending of ${textOf(block)}`}
          onClick={() => {
            onTone(block, tone === "hoch" ? "tief" : "hoch");
          }}
        >
          <svg width="11" height="11" viewBox="0 0 10 10" aria-hidden="true">
            <path
              d={
                tone === "hoch"
                  ? "M1.5 8.5L8 2M3.5 1.5H8.5V6.5"
                  : "M1.5 1.5L8 8M3.5 8.5H8.5V3.5"
              }
              stroke="currentColor"
              strokeWidth="1.9"
              fill="none"
            />
          </svg>
        </button>
      )}
    </div>
  );
});
