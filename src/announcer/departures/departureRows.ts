import type { LiveTrain } from "../../../shared/liveTrains";
import { abbreviatedStation } from "../board/boardValues";
import type { Language } from "../catalogue";
import {
  delayOf,
  hasChangedPlatform,
  keyOf,
  shortNameOf,
  skippedStops,
} from "../live/trains";

export type Column = "time" | "train" | "destination" | "platform" | "note";

export interface DepartureRow {
  key: string;
  isCancelled: boolean;
  values: Record<Column, string>;
}

const notes = {
  dt: {
    cancelled: "Fällt aus",
    platform: (platform: string) => `Heute Gleis ${platform}`,
    skipped: (stop: string) => `Ohne Halt in ${stop}`,
  },
  en: {
    cancelled: "Cancelled",
    platform: (platform: string) => `Now platform ${platform}`,
    skipped: (stop: string) => `Not stopping at ${stop}`,
  },
  fr: {
    cancelled: "Supprimé",
    platform: (platform: string) => `Voie ${platform} ce jour`,
    skipped: (stop: string) => `Sans arrêt à ${stop}`,
  },
} satisfies Record<Language, unknown>;

function noteOf(
  train: LiveTrain,
  stationName: string,
  language: Language,
): string {
  const words = notes[language];
  if (train.is_cancelled) {
    return words.cancelled;
  }
  const delay = delayOf(train);
  const [skipped] = skippedStops(train, stationName);
  return [
    delay > 0 ? `+${String(delay)} min` : "",
    hasChangedPlatform(train) ? words.platform(train.platform ?? "") : "",
    skipped === undefined ? "" : words.skipped(skipped.name),
  ]
    .filter((part) => part !== "")
    .join(", ");
}

export function departureRows(
  trains: readonly LiveTrain[],
  stationName: string,
  language: Language,
  destinationWidth: number,
): DepartureRow[] {
  return trains.flatMap((train) =>
    train.departure === null
      ? []
      : [
          {
            key: keyOf(train),
            isCancelled: train.is_cancelled,
            values: {
              time: train.departure.scheduled,
              train: shortNameOf(train),
              destination: abbreviatedStation(
                train.destination,
                destinationWidth,
              ),
              platform: train.platform ?? "",
              note: noteOf(train, stationName, language),
            },
          },
        ],
  );
}
