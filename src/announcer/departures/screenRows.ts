import type { LiveTrain } from "../../../shared/liveTrains";
import {
  cityLineOf,
  comingStops,
  delayOf,
  hasChangedPlatform,
  isLongDistance,
  keyOf,
  minutesUntilDeparture,
  shortNameOf,
  skippedStops,
} from "../live/trains";
import { fullVias } from "../live/vias";

export type TrainKind = "city" | "long" | "regional";

export type Leaving = "soon" | "now";

export interface ScreenRow {
  key: string;
  kind: TrainKind;
  isCancelled: boolean;
  leaving: Leaving | null;
  time: string;
  expected: string;
  delay: number;
  train: string;
  vias: string;
  destination: string;
  platform: string;
  hasOtherPlatform: boolean;
  message: string;
  notes: string[];
  isJoinedToPrevious: boolean;
  isJoinedToNext: boolean;
}

const minutesPerDay = 24 * 60;
const leavingSoonMinutes = 5;
const leavingNowMinutes = 3;
const explainedDelay = 5;
const delayStep = 5;

function later(clock: string, minutes: number): string {
  const [hour = 0, minute = 0] = clock.split(":").map(Number);
  const shifted = (hour * 60 + minute + minutes) % minutesPerDay;
  return [Math.floor(shifted / 60), shifted % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function shownVias(vias: readonly string[], longest: number): string {
  let shown = vias[0] ?? "";
  for (const via of vias.slice(1)) {
    const longer = `${shown} – ${via}`;
    if (longer.length > longest) {
      break;
    }
    shown = longer;
  }
  return shown;
}

function kindOf(train: LiveTrain): TrainKind {
  if (cityLineOf(train.name) !== null) {
    return "city";
  }
  return isLongDistance(train) ? "long" : "regional";
}

function badgeOf(train: LiveTrain): string {
  const name = shortNameOf(train);
  return kindOf(train) === "city"
    ? name
    : name.replace(/^([A-Z]+)(\d+)$/i, "$1 $2");
}

function leavingOf(train: LiveTrain, minute: number): Leaving | null {
  const minutes = minutesUntilDeparture(train, minute);
  if (train.is_cancelled || minutes > leavingSoonMinutes) {
    return null;
  }
  return minutes <= leavingNowMinutes ? "now" : "soon";
}

function messageOf(
  train: LiveTrain,
  scheduled: string,
  skipped: readonly string[],
): string {
  const [reason] = train.reasons;
  const why = reason === undefined ? "" : ` Grund: ${reason}.`;
  const delay = delayOf(train);
  const parts = train.is_cancelled
    ? [`fällt heute aus.${why}`]
    : [
        ...(hasChangedPlatform(train)
          ? [`fährt heute von Gleis ${train.platform ?? ""}.`]
          : []),
        ...(skipped.length > 0
          ? [`hält heute nicht in ${skipped.join(", ")}.`]
          : []),
        ...(delay >= explainedDelay
          ? [`heute ca. ${String(delay)} Minuten später.${why}`]
          : []),
      ];
  return parts.length === 0
    ? ""
    : `${badgeOf(train)} nach ${train.destination}, Abfahrt ${scheduled} Uhr, ${parts.join(" ")}`;
}

function notesOf(train: LiveTrain, skipped: readonly string[]): string[] {
  const reasons = train.reasons.slice(0, 1);
  if (train.is_cancelled) {
    return ["Zug fällt heute aus", "Train is cancelled today", ...reasons];
  }
  const about = String(Math.round(delayOf(train) / delayStep) * delayStep);
  const platform = train.platform ?? "";
  const stops = skipped.join(", ");
  return [
    ...(hasChangedPlatform(train)
      ? [`Fahrt heute von Gleis ${platform}`, `Today from track ${platform}`]
      : []),
    ...(skipped.length > 0
      ? [`Hält heute nicht in ${stops}`, `Not stopping at ${stops} today`]
      : []),
    ...(delayOf(train) >= explainedDelay
      ? [
          `Verspätung ca ${about} Min.`,
          `Delay approx ${about} min.`,
          ...reasons,
        ]
      : []),
  ];
}

function byTimetable(
  trains: readonly LiveTrain[],
  minute: number,
): LiveTrain[] {
  return trains
    .filter(({ departure }) => departure !== null)
    .map((train) => ({
      train,
      planned:
        minutesUntilDeparture(train, minute) -
        (train.departure?.delay_minutes ?? 0),
    }))
    .sort(
      (a, b) =>
        Math.round(a.planned - b.planned) ||
        (a.train.platform ?? "").localeCompare(b.train.platform ?? "", "de", {
          numeric: true,
        }),
    )
    .map(({ train }) => train);
}

function areJoined(
  first: LiveTrain | undefined,
  second: LiveTrain | undefined,
  stationName: string,
): boolean {
  if (first === undefined || second === undefined) {
    return false;
  }
  const next = comingStops(first, stationName)[0]?.name;
  return (
    !first.is_cancelled &&
    !second.is_cancelled &&
    first.platform !== null &&
    first.platform === second.platform &&
    first.departure?.scheduled === second.departure?.scheduled &&
    next !== undefined &&
    next === comingStops(second, stationName)[0]?.name
  );
}

interface RowOptions {
  stationName: string;
  minute: number;
  longestVias: number;
  most: number;
  order: "timetable" | "expected";
}

export function screenRows(
  trains: readonly LiveTrain[],
  { stationName, minute, longestVias, most, order }: RowOptions,
): ScreenRow[] {
  const sorted = (
    order === "timetable"
      ? byTimetable(trains, minute)
      : trains.filter(({ departure }) => departure !== null)
  ).slice(0, most);
  return sorted.flatMap((train, index) => {
    if (train.departure === null) {
      return [];
    }
    const { scheduled } = train.departure;
    const delay = delayOf(train);
    const skipped = skippedStops(train, stationName).map(({ name }) => name);
    return [
      {
        key: keyOf(train),
        kind: kindOf(train),
        isCancelled: train.is_cancelled,
        leaving: leavingOf(train, minute),
        time: scheduled,
        expected:
          delay > 0 && !train.is_cancelled ? later(scheduled, delay) : "",
        delay: train.is_cancelled ? 0 : delay,
        train: badgeOf(train),
        vias: shownVias(
          fullVias(train, stationName).filter((via) => !skipped.includes(via)),
          longestVias,
        ),
        destination: train.destination,
        platform: (train.platform ?? "").replace(/^(\d+)([A-Z])/, "$1 $2"),
        hasOtherPlatform: hasChangedPlatform(train),
        notes: notesOf(train, skipped),
        message: messageOf(train, scheduled, skipped),
        isJoinedToPrevious: areJoined(sorted[index - 1], train, stationName),
        isJoinedToNext: areJoined(train, sorted[index + 1], stationName),
      },
    ];
  });
}

export function spokenRow(row: ScreenRow): string {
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
