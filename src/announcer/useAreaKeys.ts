import { useEffect, useEffectEvent, type RefObject } from "react";
import type { Direction } from "./chains";

export interface AreaKeys {
  isLocked: boolean;
  escape: () => void;
  togglePlay: () => void;
  acceptGhost: (focused: string | null) => boolean;
  undo: () => void;
  redo: () => void;
  remove: (focused: string | null) => void;
  removeChain: (focused: string | null) => void;
  select: (focused: string | null, direction: Direction) => void;
  reorder: (focused: string | null, step: -1 | 1) => void;
  selectAll: () => void;
  copy: (focused: string | null) => boolean;
  cut: (focused: string | null) => boolean;
  paste: () => boolean;
  duplicate: (focused: string | null) => boolean;
  fileCommand: (name: "save" | "open") => (() => void) | null;
}

const directions: Partial<Record<string, Direction>> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

function isInside(root: HTMLElement | null, target: EventTarget | null) {
  return (
    root !== null &&
    (target === document.body ||
      (target instanceof Node && root.contains(target)))
  );
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement && target.matches("input, textarea, select")
  );
}

function isOtherButton(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.matches("button:not(.ab-surface .ab-hit)")
  );
}

function focusedBlock(target: EventTarget | null): string | null {
  const block =
    target instanceof Element
      ? target.closest(".ab-surface [data-block-id]")
      : null;
  return block?.getAttribute("data-block-id") ?? null;
}

function hasSelectedText(): boolean {
  return (window.getSelection()?.toString() ?? "") !== "";
}

function ranShortcut(
  keys: AreaKeys,
  letter: string,
  focused: string | null,
): boolean {
  switch (letter) {
    case "a":
      keys.selectAll();
      return true;
    case "c":
      return !hasSelectedText() && keys.copy(focused);
    case "x":
      return !hasSelectedText() && keys.cut(focused);
    case "v":
      return keys.paste();
    case "d":
      return keys.duplicate(focused);
    case "s":
    case "o": {
      const run = keys.fileCommand(letter === "s" ? "save" : "open");
      run?.();
      return run !== null;
    }
    default:
      return false;
  }
}

export function useAreaKeys(
  root: RefObject<HTMLElement | null>,
  keys: AreaKeys,
) {
  const handle = useEffectEvent((event: KeyboardEvent) => {
    const { target, key } = event;
    if (event.defaultPrevented || !isInside(root.current, target)) {
      return;
    }
    if (key === "Escape") {
      keys.escape();
      return;
    }
    if (keys.isLocked || isTyping(target)) {
      return;
    }
    if (key === "Tab" && !event.shiftKey && !isOtherButton(target)) {
      if (keys.acceptGhost(focusedBlock(target))) {
        event.preventDefault();
      }
      return;
    }
    const letter = key.toLowerCase();
    const isCommand = event.ctrlKey || event.metaKey;
    const isInBox =
      target instanceof Element && target.closest(".ab-box") !== null;
    const direction = directions[key];
    const focused = focusedBlock(target);
    let run: (() => void) | null = null;
    if (isCommand && letter === "z") {
      run = event.shiftKey ? keys.redo : keys.undo;
    } else if (isCommand && letter === "y") {
      run = keys.redo;
    } else if (isCommand) {
      const isPlain = !event.shiftKey && !event.altKey;
      if (isPlain && ranShortcut(keys, letter, focused)) {
        event.preventDefault();
      }
      return;
    } else if (isInBox) {
      return;
    } else if (key === " " && !isOtherButton(target)) {
      run = keys.togglePlay;
    } else if (key === "Delete" || key === "Backspace") {
      run = () => {
        if (event.shiftKey && key === "Delete") {
          keys.removeChain(focused);
        } else {
          keys.remove(focused);
        }
      };
    } else if (
      event.altKey &&
      (direction === "left" || direction === "right")
    ) {
      run = () => {
        keys.reorder(focused, direction === "left" ? -1 : 1);
      };
    } else if (direction !== undefined) {
      run = () => {
        keys.select(focused, direction);
      };
    }
    if (run !== null) {
      event.preventDefault();
      run();
    }
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      handle(event);
    };
    window.addEventListener("keydown", listen);
    return () => {
      window.removeEventListener("keydown", listen);
    };
  }, []);
}
