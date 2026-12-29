import type { ReactNode } from "react";

export type MenuEntry =
  | { type: "separator" }
  | {
      type?: "item";
      label: string;
      icon?: ReactNode;
      onClick?: () => void;
      disabled?: boolean;
      checked?: boolean;
      radio?: boolean;
      bold?: boolean;
      shortcut?: string;
    };

export interface OpenMenu {
  id: number;
  entries: readonly MenuEntry[];
  x: number;
  y: number;
}

let opened: OpenMenu | null = null;
let count = 0;
const listeners = new Set<() => void>();

function show(next: OpenMenu | null): void {
  opened = next;
  listeners.forEach((listener) => {
    listener();
  });
}

export function closeMenu(): void {
  show(null);
}

export function openContextMenu(
  at: { clientX: number; clientY: number; preventDefault?: () => void },
  entries: readonly MenuEntry[],
): void {
  at.preventDefault?.();
  count += 1;
  show({ id: count, entries, x: at.clientX, y: at.clientY });
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function openedMenu(): OpenMenu | null {
  return opened;
}
