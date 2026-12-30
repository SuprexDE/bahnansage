import { memo, useMemo } from "react";
import type { Language } from "../catalogue";
import type { Block } from "../model";
import {
  boardValuesOf,
  boardWidths,
  originWords,
  type BoardField,
  type BoardValues,
} from "./boardValues";
import { boardWords } from "./boardWords";
import { FlapRow } from "./FlapRow";
import { useReducedMotion } from "./useReducedMotion";
import type { Fault } from "../acoustics/settings";
import { WallSpeaker } from "./WallSpeaker";
import "./board.css";

const rows: BoardField[][] = [
  ["time", "train", "destination", "platform"],
  ["via", "note"],
];

function spokenSummary(values: BoardValues, language: Language): string {
  const text = boardWords[language];
  const { train, destination, via, platform, time, note } = values;
  const isOrigin = destination.startsWith(`${originWords[language]} `);
  const heading =
    destination === "" || isOrigin ? destination : `${text.to} ${destination}`;
  const parts = [
    [train, heading].filter((part) => part !== "").join(" "),
    via && `${text.over} ${via}`,
    platform && `${text.platform.toLowerCase()} ${platform}`,
    time,
    note,
  ].filter((part) => part !== "");
  return parts.length === 0 ? text.empty : parts.join(", ");
}

interface SplitFlapBoardProps {
  blocks: readonly Block[];
  language: Language;
  playing: string | null;
  isOnAir: boolean;
  fault: Fault | null;
  level: () => number;
  isFolded: boolean;
  onFold: () => void;
}

export const SplitFlapBoard = memo(function SplitFlapBoard({
  blocks,
  language,
  playing,
  isOnAir,
  fault,
  level,
  isFolded,
  onFold,
}: SplitFlapBoardProps) {
  const values = useMemo(
    () => boardValuesOf(blocks, language),
    [blocks, language],
  );
  const isStill = useReducedMotion();
  const text = boardWords[language];
  const spoken = playing === null ? undefined : values.fieldOf.get(playing);
  const foldLabel = isFolded ? text.unfold : text.fold;

  function fieldProps(field: BoardField) {
    return {
      className: `ansage-board-field ansage-board-${field}`,
      "data-spoken": field === spoken ? true : undefined,
    };
  }

  return (
    <section
      className="ansage-board"
      lang={text.tag}
      data-folded={isFolded ? true : undefined}
    >
      <div className="ansage-board-face">
        <p className="ansage-board-summary">
          {spokenSummary(values, language)}
        </p>
        {isFolded ? (
          <div className="ansage-board-bar" aria-hidden="true">
            <span {...fieldProps("train")}>{values.train}</span>
            <span {...fieldProps("destination")}>{values.destination}</span>
          </div>
        ) : (
          <div className="ansage-board-rows" aria-hidden="true">
            {rows.map((row, rowIndex) => (
              <div className="ansage-board-row" key={rowIndex}>
                {row.map((field, index) => (
                  <div key={field} {...fieldProps(field)}>
                    <span className="ansage-board-label">{text[field]}</span>
                    <FlapRow
                      text={values[field]}
                      width={boardWidths[field]}
                      column={row
                        .slice(0, index)
                        .reduce((sum, left) => sum + boardWidths[left], 0)}
                      isStill={isStill}
                      isRightAligned={field === "platform"}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="ansage-board-studio">
          <span
            className="ansage-board-onair"
            data-on={isOnAir ? true : undefined}
            aria-hidden={!isOnAir}
          >
            ON AIR
          </span>
          {!isFolded && (
            <WallSpeaker isOnAir={isOnAir} fault={fault} level={level} />
          )}
        </div>
        <button
          type="button"
          className="ansage-board-fold"
          aria-expanded={!isFolded}
          aria-label={foldLabel}
          title={foldLabel}
          onClick={onFold}
        />
      </div>
    </section>
  );
});
