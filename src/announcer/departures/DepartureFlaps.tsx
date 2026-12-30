import { useRef, type CSSProperties } from "react";
import type { LiveTrain } from "../../../shared/liveTrains";
import { boardWords } from "../board/boardWords";
import { FlapRow } from "../board/FlapRow";
import { useReducedMotion } from "../board/useReducedMotion";
import type { Language } from "../catalogue";
import { useAreaSize } from "../useAreaSize";
import { boardLayout } from "./boardLayout";
import { departureRows, type Column, type DepartureRow } from "./departureRows";

const columns: Column[] = ["time", "train", "destination", "platform", "note"];

function spokenRow({ values }: DepartureRow): string {
  return columns
    .map((column) => values[column])
    .filter((value) => value !== "")
    .join(", ");
}

interface DepartureFlapsProps {
  trains: readonly LiveTrain[];
  stationName: string;
  language: Language;
  announced: string | null;
}

export function DepartureFlaps({
  trains,
  stationName,
  language,
  announced,
}: DepartureFlapsProps) {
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

  const label = (column: Column) => (
    <span
      key={column}
      className={`departures-${column}`}
      style={{ width: `calc(var(--cell) * ${String(widths[column])})` }}
    >
      {words[column]}
    </span>
  );

  return (
    <div
      ref={root}
      className="departures-flaps"
      data-narrow={isNarrow ? true : undefined}
      style={{ "--cell": `${String(cell)}px` } as CSSProperties}
    >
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
    </div>
  );
}
