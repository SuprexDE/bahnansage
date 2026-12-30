export interface ScreenLayout {
  unit: number;
  rows: number;
  isNarrow: boolean;
}

interface RowHeights {
  wide: number;
  narrow: number;
  most: number;
}

const narrowBelow = 760;
const screenUnits = 100;
const screenRow: RowHeights = { wide: 3.7, narrow: 13, most: 18 };
const classicPane: RowHeights = { wide: 7.4, narrow: 27, most: 9 };

function layoutFor(
  width: number,
  height: number,
  { wide, narrow, most }: RowHeights,
): ScreenLayout {
  const isNarrow = width < narrowBelow;
  const unit = width / screenUnits;
  const rows = Math.floor(height / (unit * (isNarrow ? narrow : wide)));
  return { unit, rows: Math.max(1, Math.min(most, rows)), isNarrow };
}

export function screenLayout(width: number, height: number): ScreenLayout {
  return layoutFor(width, height, screenRow);
}

export function classicLayout(width: number, height: number): ScreenLayout {
  return layoutFor(width, height, classicPane);
}
