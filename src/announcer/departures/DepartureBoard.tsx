import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LiveTrain } from "../../../shared/liveTrains";
import { leaveFullScreen } from "../../ui/fullScreen";
import { useWakeLock } from "../../ui/useWakeLock";
import type { Language } from "../catalogue";
import { keepBoardLook, loadBoardLook } from "../storage";
import { allBoardLooks, boardLooks } from "./boardLooks";
import { Clock } from "./Clock";
import { DepartureFlaps } from "./DepartureFlaps";
import { DepartureScreen } from "./DepartureScreen";
import { useIdle } from "./useIdle";
import "../board/board.css";
import "./departures.css";

interface DepartureBoardProps {
  trains: readonly LiveTrain[];
  stationName: string;
  language: Language;
  minute: number;
  announced: string | null;
  isAutomatic: boolean;
  message: string | null;
  hasProblem: boolean;
  onAutomatic: () => void;
  onClose: () => void;
}

export function DepartureBoard({
  trains,
  stationName,
  language,
  minute,
  announced,
  isAutomatic,
  message,
  hasProblem,
  onAutomatic,
  onClose,
}: DepartureBoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState(loadBoardLook);
  const isIdle = useIdle();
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

  return createPortal(
    <div
      ref={root}
      className="ansage-board departures"
      role="dialog"
      aria-modal="true"
      aria-label={`Departures at ${stationName}`}
      tabIndex={-1}
      data-look={look}
      data-idle={isIdle ? true : undefined}
    >
      <header>
        <h2>{stationName}</h2>
        {look === "flaps" && <Clock hasSeconds />}
        <div className="departures-looks" role="group" aria-label="Look">
          {allBoardLooks.map((offered) => (
            <button
              key={offered}
              type="button"
              aria-pressed={offered === look}
              onClick={() => {
                keepBoardLook(offered);
                setLook(offered);
              }}
            >
              {boardLooks[offered]}
            </button>
          ))}
        </div>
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
      {look === "flaps" ? (
        <DepartureFlaps
          trains={trains}
          stationName={stationName}
          language={language}
          announced={announced}
        />
      ) : (
        <DepartureScreen
          trains={trains}
          stationName={stationName}
          minute={minute}
          announced={announced}
        />
      )}
      <footer data-problem={hasProblem ? true : undefined}>
        <span role="status">{message}</span>
        <span>Live data of Deutsche Bahn from DBF</span>
      </footer>
    </div>,
    document.body,
  );
}
