export const boardLooks = {
  classic: "Hall, LCD",
  hall: "Hall, LED",
  trackClassic: "Track, LCD",
  track: "Track, monitor",
};

export type BoardLook = keyof typeof boardLooks;

export const allBoardLooks = Object.keys(boardLooks) as BoardLook[];

export function isTrackLook(look: BoardLook): boolean {
  return look === "track" || look === "trackClassic";
}
