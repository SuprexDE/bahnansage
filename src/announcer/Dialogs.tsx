import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isKnownClip } from "./catalogue";
import {
  deleteSaved,
  isNameTaken,
  loadSaved,
  type SavedAnnouncement,
} from "./storage";

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Dialog({ title, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    const first = dialog.current?.querySelector<HTMLElement>(
      "input, select, button",
    );
    first?.focus();
    return () => {
      if (before instanceof HTMLElement) {
        before.focus();
      }
    };
  }, []);
  return (
    <div
      className="ab-shade"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault();
        }
      }}
    >
      <div
        ref={dialog}
        className="ab-dialog"
        role="dialog"
        aria-label={title}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") {
            onClose();
          }
        }}
      >
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

interface SaveDialogProps {
  suggestion: string;
  onSave: (name: string) => void;
  onClose: () => void;
}

export function SaveDialog({ suggestion, onSave, onClose }: SaveDialogProps) {
  const [name, setName] = useState(suggestion);
  const wanted = name.trim() === "" ? suggestion : name.trim();
  const isTaken = useMemo(() => isNameTaken(wanted), [wanted]);
  return (
    <Dialog title="Save announcement" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave(wanted);
        }}
      >
        <label>
          Name
          <input
            value={name}
            maxLength={80}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        {isTaken && (
          <p className="ab-replacing" role="status">
            This replaces the announcement you saved under this name.
          </p>
        )}
        <div className="ab-dialog-buttons">
          <button type="submit" className="ab-button">
            {isTaken ? "Replace" : "Save"}
          </button>
          <button type="button" className="ab-button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function dateOf(savedAt: string): string {
  return new Date(savedAt).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

interface OpenDialogProps {
  onOpen: (saved: SavedAnnouncement) => void;
  onClose: () => void;
}

export function OpenDialog({ onOpen, onClose }: OpenDialogProps) {
  const [saved, setSaved] = useState(() => loadSaved(isKnownClip));
  return (
    <Dialog title="Open announcement" onClose={onClose}>
      {saved.length === 0 ? (
        <p>You have not saved any announcements in this browser yet.</p>
      ) : (
        <ul className="ab-saved">
          {saved.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className="ab-saved-open"
                onClick={() => {
                  onOpen(entry);
                }}
              >
                <span>{entry.name}</span>
                <time>{dateOf(entry.savedAt)}</time>
              </button>
              <button
                type="button"
                className="ab-button"
                aria-label={`Delete ${entry.name}`}
                onClick={() => {
                  deleteSaved(entry.id);
                  setSaved(loadSaved(isKnownClip));
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="ab-dialog-buttons">
        <button type="button" className="ab-button" onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  );
}
