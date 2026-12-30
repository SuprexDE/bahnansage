export const boardLooks = {
  flaps: "Split-flap",
  hall: "Station hall",
};

export type BoardLook = keyof typeof boardLooks;

export const allBoardLooks = Object.keys(boardLooks) as BoardLook[];
