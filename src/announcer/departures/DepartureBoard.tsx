import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LiveTrain } from "../../../shared/liveTrains";
import { leaveFullScreen } from "../../ui/fullScreen";
import { useWakeLock } from "../../ui/useWakeLock";
import { keepBoardLook, loadBoardLook } from "../storage";
import { allBoardLooks, boardLooks, isTrackLook } from "./boardLooks";
import { ClassicScreen } from "./ClassicScreen";
import { DepartureScreen } from "./DepartureScreen";
import { TrackDisplay } from "./TrackDisplay";
import { tracksOf, trackOf } from "./tracks";
import { useIdle } from "./useIdle";
import "../board/board.css";
import "./departures.css";

interface DepartureBoardProps {
  trains: readonly LiveTrain[];
  stationName: string;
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
  const [picked, setPicked] = useState<string | null>(null);
  const isIdle = useIdle();
  const tracks = tracksOf(trains);
  const next = trains.find(
    (train) => train.departure !== null && train.platform !== null,
  );
  const track = picked ?? (next === undefined ? null : trackOf(next)) ?? "";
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
      <header className="ab-commands" role="toolbar" aria-label="Commands">
        <h2>{stationName}</h2>
        <div className="ab-segments" role="group" aria-label="Look">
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
        {isTrackLook(look) && tracks.length > 0 && (
          <select
            aria-label="Track"
            value={track}
            onChange={({ target }) => {
              setPicked(target.value);
            }}
          >
            {[...new Set([...tracks, track])].map((offered) => (
              <option key={offered} value={offered}>
                Track {offered}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          className="ab-button"
          aria-pressed={isAutomatic}
          onClick={onAutomatic}
        >
          Announce by itself
        </button>
        <button
          type="button"
          className="ab-button departures-close"
          onClick={onClose}
        >
          Close
        </button>
      </header>
      {look === "classic" && (
        <ClassicScreen
          trains={trains}
          stationName={stationName}
          minute={minute}
          announced={announced}
        />
      )}
      {look === "hall" && (
        <DepartureScreen
          trains={trains}
          stationName={stationName}
          minute={minute}
          announced={announced}
        />
      )}
      {isTrackLook(look) && (
        <TrackDisplay
          key={look}
          trains={trains}
          stationName={stationName}
          minute={minute}
          track={track}
          isLcd={look === "trackClassic"}
        />
      )}
      <footer
        className="ab-status"
        data-problem={hasProblem ? true : undefined}
      >
        <span className="ab-message" role="status">
          {message}
        </span>
        <span>Live data of Deutsche Bahn from DBF</span>
      </footer>
    </div>,
    document.body,
  );
}
