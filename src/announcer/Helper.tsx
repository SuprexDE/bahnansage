import { useState } from "react";
import { keepHelperOpen, isHelperOpen } from "./storage";
import type { Chain } from "./model";
import { areAllSeen, nextTip } from "./tips";

interface HelperProps {
  chains: readonly Chain[];
  isHidden: boolean;
}

export function Helper({ chains, isHidden }: HelperProps) {
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const [isOpen, setOpen] = useState(isHelperOpen);
  const tip = nextTip(chains, seen);

  if (isHidden) {
    return null;
  }
  const change = (next: boolean) => {
    setOpen(next);
    keepHelperOpen(next);
  };
  const showAnother = () => {
    const shown = new Set([...seen, tip]);
    setSeen(areAllSeen(chains, shown) ? new Set() : shown);
  };
  if (!isOpen) {
    return (
      <button
        type="button"
        className="ab-button ab-helper-open"
        onClick={() => {
          change(true);
        }}
      >
        Show tips
      </button>
    );
  }
  return (
    <aside className="ab-helper" aria-label="Tips">
      <p>{tip}</p>
      <button type="button" onClick={showAnother}>
        Next tip
      </button>
      <button
        type="button"
        onClick={() => {
          change(false);
        }}
      >
        Hide tips
      </button>
    </aside>
  );
}
