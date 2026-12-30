import { useRef, type CSSProperties } from "react";
import type { LiveTrain } from "../../../shared/liveTrains";
import { useAreaSize } from "../useAreaSize";
import { screenLayout } from "./boardLayout";
import { Clock } from "./Clock";
import { FittedText } from "./FittedText";
import { screenRows, type ScreenRow, type TrainKind } from "./screenRows";
import "@fontsource/titillium-web/latin-400.css";
import "@fontsource/titillium-web/latin-ext-400.css";
import "@fontsource/titillium-web/latin-400-italic.css";
import "@fontsource/titillium-web/latin-600.css";
import "./screen.css";

const cancelled = "Zug fällt aus";
const secondsPerLetter = 0.14;
const longestDestination = 20;
const wideVias = 56;
const narrowVias = 30;
const shortestTicker = 160;

function spokenRow(row: ScreenRow): string {
  return [
    row.time,
    row.expected,
    row.train,
    row.destination,
    row.vias,
    row.platform === "" ? "" : `Gleis ${row.platform}`,
    row.message,
  ]
    .filter((value) => value !== "")
    .join(", ");
}

function KindSign({ kind }: { kind: TrainKind }) {
  return (
    <svg className="screen-sign" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10.8" />
      {kind === "city" ? (
        <text x="12" y="17.8">
          S
        </text>
      ) : (
        <>
          <rect x="7.6" y="4.8" width="8.8" height="12" rx="2.4" />
          <path d="M9.6 8h4.8v3.4H9.6zM9.8 14.2h.1M14.1 14.2h.1M9.4 16.8l-1.8 2.6M14.6 16.8l1.8 2.6" />
        </>
      )}
    </svg>
  );
}

function Messages({ rows }: { rows: readonly ScreenRow[] }) {
  const messages = [...new Set(rows.map(({ message }) => message))].filter(
    (message) => message !== "",
  );
  if (messages.length === 0) {
    return null;
  }
  const once = messages.map((message) => `${message} +++ `).join("");
  const text = once.repeat(Math.ceil(shortestTicker / once.length));
  const seconds = Math.round(text.length * secondsPerLetter);
  return (
    <div className="screen-messages" aria-hidden="true">
      <p style={{ animationDuration: `${String(seconds)}s` }}>
        <span>{text}</span>
        <span>{text}</span>
      </p>
    </div>
  );
}

interface DepartureScreenProps {
  trains: readonly LiveTrain[];
  stationName: string;
  minute: number;
  announced: string | null;
}

export function DepartureScreen({
  trains,
  stationName,
  minute,
  announced,
}: DepartureScreenProps) {
  const root = useRef<HTMLDivElement>(null);
  const size = useAreaSize(root, ".screen-list");
  const { unit, rows, isNarrow } = screenLayout(size.width, size.height);
  const shown = screenRows(
    trains,
    stationName,
    minute,
    isNarrow ? narrowVias : wideVias,
    rows,
  );
  return (
    <div
      ref={root}
      className="screen"
      lang="de"
      data-narrow={isNarrow ? true : undefined}
      style={{ "--unit": `${String(unit)}px`, "--rows": rows } as CSSProperties}
    >
      <div className="screen-head">
        <span className="screen-clock">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="10.4" />
            <path d="M14.6 5.6L12 12l-2.4 3.6" />
          </svg>
          <Clock hasSeconds={false} />
        </span>
        <p>
          <b>Abfahrt</b> <i lang="en">Departure</i>
        </p>
      </div>
      <div className="screen-row screen-labels" aria-hidden="true">
        <span className="screen-time">Zeit / Time</span>
        <span className="screen-train">Zug / Train</span>
        <span className="screen-vias">Über / Via</span>
        <span className="screen-destination">Ziel / Destination</span>
        <span className="screen-platform">Gleis / Track</span>
        <span className="screen-extra" />
      </div>
      <ul className="screen-list">
        {shown.map((row) => (
          <li
            key={row.key}
            className="screen-row"
            data-joined={row.isJoinedToNext ? true : undefined}
            data-announced={row.key === announced ? true : undefined}
          >
            <p className="ansage-board-summary">{spokenRow(row)}</p>
            <span className="screen-time" aria-hidden="true">
              {!row.isJoinedToPrevious && (
                <>
                  <i data-leaving={row.isLeaving ? true : undefined} />
                  <span>{row.time}</span>
                  {row.expected !== "" && <b>{row.expected}</b>}
                </>
              )}
              <KindSign kind={row.kind} />
            </span>
            <span
              className="screen-train"
              data-above={row.isJoinedToPrevious ? true : undefined}
              data-below={row.isJoinedToNext ? true : undefined}
              aria-hidden="true"
            >
              <span data-kind={row.kind}>{row.train}</span>
            </span>
            <span className="screen-vias" aria-hidden="true">
              {row.isCancelled ? (
                <b>{cancelled}</b>
              ) : (
                <FittedText text={row.vias} />
              )}
            </span>
            <span
              className="screen-destination"
              data-long={
                row.destination.length > longestDestination ? true : undefined
              }
              aria-hidden="true"
            >
              <FittedText text={row.destination} />
            </span>
            <span
              className="screen-platform"
              data-changed={row.hasOtherPlatform ? true : undefined}
              data-long={row.platform.length > 2 ? true : undefined}
              aria-hidden="true"
            >
              <span>{row.platform}</span>
            </span>
            <span className="screen-extra" aria-hidden="true" />
          </li>
        ))}
      </ul>
      <Messages rows={shown} />
    </div>
  );
}
