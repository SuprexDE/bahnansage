import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import type { LiveTrain } from "../../../shared/liveTrains";
import { leaveFullScreen } from "../../ui/fullScreen";
import { useWakeLock } from "../../ui/useWakeLock";
import { boardWords } from "../board/boardWords";
import { FlapRow } from "../board/FlapRow";
import { useReducedMotion } from "../board/useReducedMotion";
import type { Language } from "../catalogue";
import { useAreaSize } from "../useAreaSize";
import { boardLayout } from "./boardLayout";
import { departureRows, type Column, type DepartureRow } from "./departureRows";
import "../board/board.css";
import "./departures.css";

const columns: Column[] = ["time", "train", "destination", "platform", "note"];
const clockMs = 1000;

function berlinClock(): string {
  return new Date().toLocaleTimeString("en-GB", { timeZone: "Europe/Berlin" });
}

function Clock() {
  const [time, setTime] = useState(berlinClock);
  useEffect(() => {
    const ticking = setInterval(() => {
      setTime(berlinClock());
    }, clockMs);
    return () => {
      clearInterval(ticking);
    };
  }, []);
  return <time>{time}</time>;
}

function spokenRow({ values }: DepartureRow): string {
  return columns
    .map((column) => values[column])
    .filter((value) => value !== "")
    .join(", ");
}

interface DepartureBoardProps {
  trains: readonly LiveTrain[];
  stationName: string;
  language: Language;
  announced: string | null;
  isAutomatic: boolean;
  message: string | null;
  onAutomatic: () => void;
  onClose: () => void;
}

export function DepartureBoard({
  trains,
  stationName,
  language,
  announced,
  isAutomatic,
  message,
  onAutomatic,
  onClose,
}: DepartureBoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const size = useAreaSize(root, ".departures-list");
  const { widths, cell, rows, isNarrow } = boardLayout(size.width, size.height);
  const isStill = useReducedMotion();
  const words = boardWords[language];
  const shown = departureRows(
    trains,
    stationName,
    language,
    widths.destination,
  );
  useWakeLock();

  const close = useEffectEvent(onClose);
  useEffect(() => {
    const page = document.getElementById("root");
    const before = document.activeElement;
    page?.setAttribute("inert", "");
    root.current?.focus();
    const onKey = ({ key }: KeyboardEvent) => {
      if (key === "Escape") {
        close();
      }
    };
    const onFullScreen = () => {
      if (document.fullscreenElement == null) {
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullScreen);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullScreen);
      page?.removeAttribute("inert");
      void leaveFullScreen();
      if (before instanceof HTMLElement) {
        before.focus();
      }
    };
  }, []);

  const label = (column: Column) => (
    <span
      key={column}
      className={`departures-${column}`}
      style={{ width: `calc(var(--cell) * ${String(widths[column])})` }}
    >
      {words[column]}
    </span>
  );

  return createPortal(
    <div
      ref={root}
      className="ansage-board departures"
      role="dialog"
      aria-modal="true"
      aria-label={`Departures at ${stationName}`}
      tabIndex={-1}
      data-narrow={isNarrow ? true : undefined}
      style={{ "--cell": `${String(cell)}px` } as CSSProperties}
    >
      <header>
        <h2>{stationName}</h2>
        <Clock />
        <button type="button" aria-pressed={isAutomatic} onClick={onAutomatic}>
          Announce by itself
        </button>
        <button
          type="button"
          aria-label="Close"
          title="Close"
          onClick={onClose}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path
              d="M2 2l10 10M12 2L2 12"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>
      <div className="departures-labels" lang={words.tag} aria-hidden="true">
        {columns.map(label)}
      </div>
      <ul className="departures-list" lang={words.tag}>
        {Array.from({ length: rows }, (_, index) => {
          const row = shown[index];
          return (
            <li
              key={index}
              data-announced={row?.key === announced ? true : undefined}
              data-cancelled={row?.isCancelled === true ? true : undefined}
              aria-hidden={row === undefined}
            >
              <p className="ansage-board-summary">
                {row !== undefined && spokenRow(row)}
              </p>
              {columns.map((column) => (
                <span
                  key={column}
                  className={`departures-${column}`}
                  aria-hidden="true"
                >
                  {isNarrow && column === "note" ? (
                    row?.values.note
                  ) : (
                    <FlapRow
                      text={row?.values[column] ?? ""}
                      width={widths[column]}
                      column={index}
                      isStill={isStill}
                      isRightAligned={column === "platform"}
                    />
                  )}
                </span>
              ))}
            </li>
          );
        })}
      </ul>
      <footer>
        <span role="status">{message}</span>
        <span>Live data of Deutsche Bahn from DBF</span>
      </footer>
    </div>,
    document.body,
  );
}
