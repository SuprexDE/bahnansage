import type { Column } from "./departureRows";

export type Widths = Record<Column, number>;

export interface BoardLayout {
  widths: Widths;
  cell: number;
  rows: number;
  isNarrow: boolean;
}

const wide: Widths = {
  time: 5,
  train: 8,
  destination: 22,
  platform: 4,
  note: 26,
};
const narrow: Widths = {
  time: 5,
  train: 7,
  destination: 15,
  platform: 3,
  note: 30,
};
const narrowBelow = 760;
const mostRows = 20;
const wideCells = 71;
const narrowCells = 33;
const rowCells = 2.2;
const narrowRowCells = 3.8;

export function boardLayout(width: number, height: number): BoardLayout {
  const isNarrow = width < narrowBelow;
  const cell = width / (isNarrow ? narrowCells : wideCells);
  const rowHeight = cell * (isNarrow ? narrowRowCells : rowCells);
  return {
    widths: isNarrow ? narrow : wide,
    cell,
    rows: Math.max(1, Math.min(mostRows, Math.floor(height / rowHeight))),
    isNarrow,
  };
}
