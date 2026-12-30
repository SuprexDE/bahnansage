import { useRef, type CSSProperties } from "react";
import type { LiveTrain } from "../../../shared/liveTrains";
import { useAreaSize } from "../useAreaSize";
import { classicLayout } from "./boardLayout";
import { PixelText } from "./PixelText";
import { PixelTicker } from "./PixelTicker";
import { screenRows, spokenRow, type ScreenRow } from "./screenRows";
import { StationClock } from "./StationClock";
import "./classic.css";

const light = "#f4f7ff";
const dark = "#23306f";
const longestVias = 48;
const trainsPerPane = 2;

function Train({ row, isSpoken }: { row: ScreenRow; isSpoken: boolean }) {
  const ink = row.isCancelled ? dark : light;
  const running = [...row.notes, row.vias]
    .filter((text) => text !== "")
    .join(" +++ ");
  return (
    <li
      className="classic-row"
      data-announced={isSpoken ? true : undefined}
      data-cancelled={row.isCancelled ? true : undefined}
    >
      <p className="ansage-board-summary">{spokenRow(row)}</p>
      <span className="classic-mark">
        {row.isCancelled && <PixelText text="×" colour={ink} />}
      </span>
      <span className="classic-time">
        {!row.isJoinedToPrevious && <PixelText text={row.time} colour={ink} />}
      </span>
      <span className="classic-expected">
        {row.expected !== "" && !row.isJoinedToPrevious && (
          <PixelText text={row.expected} colour={dark} />
        )}
      </span>
      <span
        className="classic-train"
        data-above={row.isJoinedToPrevious ? true : undefined}
        data-below={row.isJoinedToNext ? true : undefined}
      >
        <PixelText text={row.train} colour={ink} />
      </span>
      <span
        className="classic-vias"
        data-running={row.notes.length > 0 ? true : undefined}
      >
        {row.notes.length > 0 ? (
          <PixelTicker text={running} colour={dark} />
        ) : (
          <PixelText text={row.vias.replaceAll(" – ", " - ")} colour={ink} />
        )}
      </span>
      <span className="classic-destination">
        <PixelText text={row.destination} colour={ink} />
      </span>
      <span
        className="classic-platform"
        data-changed={row.hasOtherPlatform ? true : undefined}
      >
        <PixelText
          text={row.isCancelled ? "–" : row.platform}
          colour={row.hasOtherPlatform ? dark : ink}
        />
      </span>
    </li>
  );
}

interface ClassicScreenProps {
  trains: readonly LiveTrain[];
  stationName: string;
  minute: number;
  announced: string | null;
}

export function ClassicScreen({
  trains,
  stationName,
  minute,
  announced,
}: ClassicScreenProps) {
  const root = useRef<HTMLDivElement>(null);
  const size = useAreaSize(root, ".classic-panes");
  const {
    unit,
    rows: panes,
    isNarrow,
  } = classicLayout(size.width, size.height);
  const shown = screenRows(trains, {
    stationName,
    minute,
    longestVias,
    most: panes * trainsPerPane,
    order: "timetable",
  });
  return (
    <div
      ref={root}
      className="classic"
      lang="de"
      data-narrow={isNarrow ? true : undefined}
      style={{ "--unit": `${String(unit)}px` } as CSSProperties}
    >
      <div className="classic-head">
        <p>
          <b>Abfahrt</b> <i>Departure / Départ</i>
        </p>
        <StationClock />
      </div>
      <div className="classic-row classic-labels" aria-hidden="true">
        <span className="classic-mark" />
        <span className="classic-time">
          Zeit <i>Time/Temps</i>
        </span>
        <span className="classic-vias">
          Über <i>Via</i>
        </span>
        <span className="classic-destination">
          Ziel <i>Destination</i>
        </span>
        <span className="classic-platform">
          Gleis <i>Platform/Voie</i>
        </span>
      </div>
      <div className="classic-panes">
        {Array.from({ length: panes }, (_, pane) => (
          <ul key={pane}>
            {shown
              .slice(pane * trainsPerPane, (pane + 1) * trainsPerPane)
              .map((row) => (
                <Train
                  key={row.key}
                  row={row}
                  isSpoken={row.key === announced}
                />
              ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
