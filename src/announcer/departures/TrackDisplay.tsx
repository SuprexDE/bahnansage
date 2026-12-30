import { useRef, type CSSProperties } from "react";
import type { LiveTrain } from "../../../shared/liveTrains";
import { useAreaSize } from "../useAreaSize";
import { FittedText } from "./FittedText";
import { PixelText } from "./PixelText";
import { PixelTicker } from "./PixelTicker";
import { screenRows, spokenRow, type ScreenRow } from "./screenRows";
import { trackOf } from "./tracks";
import "@fontsource/titillium-web/latin-400.css";
import "@fontsource/titillium-web/latin-ext-400.css";
import "@fontsource/titillium-web/latin-600.css";
import "./classic.css";
import "./track.css";

const light = "#f4f7ff";
const dark = "#1c3f9c";
const longestVias = 54;
const shownTrains = 3;
const narrowBelow = 760;
const wideUnits = 100;
const narrowUnits = 62;

function Delay({ minutes }: { minutes: number }) {
  return (
    minutes > 0 && (
      <span className="track-strip">
        <PixelText text={`+${String(minutes)}`} colour={dark} />
      </span>
    )
  );
}

function LcdTrack({ rows, track }: { rows: ScreenRow[]; track: string }) {
  const [first, ...following] = rows;
  return (
    <>
      <div className="track-pane track-lcd-first">
        <span className="track-number">
          <PixelText text={track} colour={light} />
        </span>
        {first !== undefined && (
          <>
            <span className="track-way">
              {first.notes.length > 0 ? (
                <span className="track-strip">
                  <PixelTicker text={first.notes.join(" +++ ")} colour={dark} />
                </span>
              ) : (
                <PixelText text={first.vias} colour={light} />
              )}
              <span className="track-goal">
                <PixelText text={first.destination} colour={light} />
              </span>
            </span>
            <span className="track-when">
              <span className="track-hour">
                <PixelText text={first.time} colour={light} />
              </span>
              <span className="track-delay">
                <Delay minutes={first.delay} />
                <PixelText text={first.train} colour={light} />
              </span>
            </span>
          </>
        )}
      </div>
      <div className="track-pane track-lcd-following">
        <PixelText text="Folgezüge" colour={light} />
        {following.map((row) => (
          <div key={row.key} className="track-lcd-row">
            <span>
              <PixelText text={row.time} colour={light} />
            </span>
            <span className="track-delay">
              <Delay minutes={row.delay} />
            </span>
            <span>
              <PixelText text={row.train} colour={light} />
            </span>
            <span>
              <PixelText text={row.destination} colour={light} />
            </span>
            <span>
              {row.notes.length > 0 && (
                <span className="track-strip">
                  <PixelTicker text={row.notes.join(" +++ ")} colour={dark} />
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

function MonitorTrain({ row }: { row: ScreenRow }) {
  return (
    <div className="track-panel">
      <b className="track-name">{row.train}</b>
      <span className="track-clock">
        {row.time}
        {row.expected !== "" && <b>{row.expected}</b>}
      </span>
      <span className="track-goal">
        <FittedText text={row.destination} />
      </span>
      <span className="track-stops">{row.vias}</span>
      {row.notes.length > 0 && (
        <span className="track-notes">{row.notes.join(" – ")}</span>
      )}
    </div>
  );
}

function MonitorTrack({ rows }: { rows: ScreenRow[] }) {
  return Array.from({ length: shownTrains }, (_, index) => {
    const row = rows[shownTrains - 1 - index];
    return row === undefined ? (
      <div key={index} className="track-panel" />
    ) : (
      <MonitorTrain key={row.key} row={row} />
    );
  });
}

interface TrackDisplayProps {
  trains: readonly LiveTrain[];
  stationName: string;
  minute: number;
  track: string;
  isLcd: boolean;
}

export function TrackDisplay({
  trains,
  stationName,
  minute,
  track,
  isLcd,
}: TrackDisplayProps) {
  const root = useRef<HTMLDivElement>(null);
  const { width } = useAreaSize(root, ".track-case");
  const isNarrow = width < narrowBelow;
  const unit = width / (isNarrow ? narrowUnits : wideUnits);
  const rows = screenRows(
    trains.filter((train) => trackOf(train) === track),
    { stationName, minute, longestVias, most: shownTrains, order: "expected" },
  );
  return (
    <div
      ref={root}
      className="track"
      lang="de"
      data-narrow={isNarrow ? true : undefined}
      style={{ "--unit": `${String(unit)}px` } as CSSProperties}
    >
      <ul className="ansage-board-summary">
        {rows.map((row) => (
          <li key={row.key}>{spokenRow(row)}</li>
        ))}
      </ul>
      <div className="track-case" aria-hidden="true">
        {isLcd ? (
          <LcdTrack rows={rows} track={track} />
        ) : (
          <MonitorTrack rows={rows} />
        )}
        {!isLcd && <span className="track-label">Gleis {track}</span>}
      </div>
    </div>
  );
}
