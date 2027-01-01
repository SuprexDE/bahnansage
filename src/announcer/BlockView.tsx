import {
  memo,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { BlockShape, Flag } from "./BlockShape";
import { clipWith, type Language, type Tone } from "./catalogue";
import { sizeOf, textOf } from "./layout";
import { counted, darkTextOn, languageCodes, languageNames } from "./looks";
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
  hasNotch?: boolean;
  shownLanguage?: Language | null;
  widest?: number;
  left?: number;
  top?: number;
  sound?: SoundState | undefined;
  isSelected?: boolean;
  isPlaying?: boolean;
  isPlayed?: boolean;
  onPress?: (event: PointerEvent<HTMLElement>, block: Block) => void;
  onActivate?: (event: MouseEvent, block: Block) => void;
  onAdd?: (block: Block) => void;
  onCopy?: (block: Block) => void;
  onDouble?: (block: Block) => void;
  onSwap?: (block: ClipBlock) => void;
  onMenu?: (event: MouseEvent, block: Block) => void;
  onTone?: (block: Block, tone: Tone) => void;
}

function describe(block: Block, sound: SoundState | undefined) {
  if (block.kind === "word") {
    return {
      paint: "word" as const,
      language: null,
      mark: "?",
      label: `${block.word}, not recorded`,
      title: `"${block.word}" was never recorded. Click for similar blocks.`,
      hasTones: false,
    };
  }
  if (block.kind === "pause") {
    const length = counted(block.seconds, "second");
    return {
      paint: "pause" as const,
      language: null,
      mark: "",
      label: `Pause of ${length}`,
      title: `Silence for ${length}`,
      hasTones: false,
    };
  }
  const clip = clipWith(block.key);
  const language = clip?.language ?? null;
  const note = sound === undefined ? "" : soundNotes[sound];
  const tone =
    clip?.hasTones === true
      ? block.tone === "hoch"
        ? "rising"
        : "falling"
      : "";
  const spoken = language === null ? "" : languageNames[language];
  return {
    paint: clip?.group ?? ("word" as const),
    language,
    mark: clip?.voice?.badge ?? "",
    label: [textOf(block), spoken, clip?.voice?.name, tone, note]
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
    hasTones: clip?.hasTones === true,
  };
}

function isCopyShortcut(event: KeyboardEvent): boolean {
  return (
    (event.ctrlKey || event.metaKey) &&
    !event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === "c"
  );
}

export const BlockView = memo(function BlockView({
  block,
  hasNotch = true,
  shownLanguage = null,
  widest,
  left,
  top,
  sound,
  isSelected = false,
  isPlaying = false,
  isPlayed = false,
  onPress,
  onActivate,
  onAdd,
  onCopy,
  onDouble = onAdd,
  onSwap,
  onMenu,
  onTone,
}: BlockViewProps) {
  const { width, labelWidth, isSmall } = sizeOf(block, widest);
  const { paint, language, mark, label, title, hasTones } = describe(
    block,
    sound,
  );
  const tone = block.kind === "clip" ? block.tone : "hoch";
  const isOtherLanguage = language !== null && language !== shownLanguage;
  const badge = mark || (isOtherLanguage ? languageCodes[language] : "");
  const classes = [
    "ab-block",
    darkTextOn.has(paint) && "ab-dark",
    badge === "" && "ab-plain",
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
      style={{ width, left, top }}
      data-block-id={block.id}
    >
      <BlockShape
        width={width}
        hasNotch={hasNotch}
        isOpen={tone === "hoch"}
        paint={paint}
        isHollow={
          block.kind === "word" || sound === "missing" || sound === "offline"
        }
      />
      {badge !== "" && (
        <span className="ab-badge" aria-hidden="true">
          {isOtherLanguage && <Flag language={language} />}
          {badge}
        </span>
      )}
      <span
        className={isSmall ? "ab-label ab-small" : "ab-label"}
        style={{ left: hasNotch ? 13 : 11, width: labelWidth }}
        aria-hidden="true"
      >
        <span>{textOf(block)}</span>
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
          if (onCopy !== undefined && isCopyShortcut(event)) {
            event.preventDefault();
            onCopy(block);
          }
        }}
      />
      {onSwap !== undefined && isSwappable(block) && (
        <button
          type="button"
          className="ab-swap-button"
          style={{ left: width - 24 }}
          title="Swap for another one"
          aria-label={`Swap ${textOf(block)}`}
          onClick={() => {
            onSwap(block);
          }}
        >
          <svg width="8" height="5" viewBox="0 0 8 5" aria-hidden="true">
            <path d="M0 0h8L4 5z" fill="#14355f" />
          </svg>
        </button>
      )}
      {onTone !== undefined && hasTones && (
        <button
          type="button"
          className="ab-tone"
          style={{ left: width - 24 }}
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
          <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true">
            <path
              d={
                tone === "hoch"
                  ? "M1.5 8.5L8 2M3.5 1.5H8.5V6.5"
                  : "M1.5 1.5L8 8M3.5 8.5H8.5V3.5"
              }
              stroke={tone === "hoch" ? "#14701f" : "#a82c14"}
              strokeWidth="1.9"
              fill="none"
            />
          </svg>
        </button>
      )}
    </div>
  );
});
