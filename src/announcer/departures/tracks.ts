import type { LiveTrain } from "../../../shared/liveTrains";

export function trackOf({ platform }: LiveTrain): string | null {
  return platform === null ? null : (/^\d+/.exec(platform)?.[0] ?? platform);
}

export function tracksOf(trains: readonly LiveTrain[]): string[] {
  const tracks = trains
    .filter(({ departure }) => departure !== null)
    .map(trackOf)
    .filter((track) => track !== null);
  return [...new Set(tracks)].sort((a, b) =>
    a.localeCompare(b, "de", { numeric: true }),
  );
}
