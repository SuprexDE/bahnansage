import { useEffect, useMemo, useRef, useState } from "react";
import { clipWith, findClips, type Clip } from "./catalogue";
import { textOf } from "./layout";
import type { ClipBlock } from "./model";
import { pickerHeight, pickerWidth } from "./pickerPlace";
import { isKnownStop } from "./routes";

const mostShown = 60;
const unnamedLanguage = "dt";

export interface SwapRequest {
  block: ClipBlock;
  left: number;
  top: number;
}

interface SwapPickerProps {
  request: SwapRequest;
  onPick: (block: ClipBlock) => void;
  onClose: () => void;
}

function choicesFor(current: Clip, text: string): Clip[] {
  const isHundreds = current.file.endsWith("_");
  const found = findClips({
    text,
    voice: current.voice?.id ?? null,
    language:
      current.group === "gongs" ? null : (current.language ?? unnamedLanguage),
    group: current.group,
  }).filter(
    ({ folder, file }) =>
      folder === current.folder && file.endsWith("_") === isHundreds,
  );
  if (
    current.voice !== null ||
    current.group !== "stations" ||
    text.trim() !== ""
  ) {
    return found.slice(0, mostShown);
  }
  return found.filter(({ file }) => isKnownStop(file)).slice(0, mostShown);
}

export function SwapPicker({ request, onPick, onClose }: SwapPickerProps) {
  const { block, left, top } = request;
  const [text, setText] = useState("");
  const picker = useRef<HTMLDivElement>(null);
  const current = clipWith(block.key);
  const choices = useMemo(
    () => (current === null ? [] : choicesFor(current, text)),
    [current, text],
  );
  const [active, setActive] = useState(() =>
    Math.max(
      0,
      choices.findIndex(({ key }) => key === block.key),
    ),
  );
  const pick = (clip: Clip | undefined) => {
    if (clip !== undefined) {
      onPick({ ...block, key: clip.key });
    }
  };

  useEffect(() => {
    picker.current?.querySelector("input")?.focus();
  }, []);
  useEffect(() => {
    picker.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <div
      className="ab-swap-shade"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={picker}
        className="ab-swap"
        role="dialog"
        aria-label={`Swap ${textOf(block)}`}
        style={{
          left,
          top,
          width: pickerWidth,
          maxHeight: pickerHeight,
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          const step =
            event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
          if (event.key === "Escape" || event.key === "Tab") {
            event.preventDefault();
            onClose();
          } else if (step !== 0) {
            event.preventDefault();
            setActive(Math.max(0, Math.min(active + step, choices.length - 1)));
          } else if (event.key === "Enter") {
            event.preventDefault();
            pick(choices[active]);
          }
        }}
      >
        <input
          type="search"
          value={text}
          role="combobox"
          aria-expanded="true"
          aria-controls="ab-swap-choices"
          aria-activedescendant={
            choices.length === 0 ? undefined : `ab-swap-${String(active)}`
          }
          aria-label="Find a replacement"
          placeholder={`Instead of ${textOf(block)}`}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
          }}
        />
        <ul id="ab-swap-choices" role="listbox" aria-label="Replacements">
          {choices.map((clip, index) => (
            <li
              key={clip.key}
              id={`ab-swap-${String(index)}`}
              role="option"
              aria-selected={index === active}
              onPointerEnter={() => {
                setActive(index);
              }}
              onClick={() => {
                pick(clip);
              }}
            >
              {clip.text}
            </li>
          ))}
        </ul>
        {choices.length === 0 && <p>Nothing found. Try a shorter word.</p>}
      </div>
    </div>
  );
}
