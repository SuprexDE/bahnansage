import { folded, type RecordingSet } from "../catalogue";
import { backgroundFiles, backgroundFolder } from "./backgroundFiles";
import { clipOf, type Block } from "../model";
import type { NoisyPlace } from "./settings";

export interface Sound {
  path: string;
  from: number;
  to: number;
  loudness: number;
  isEndless?: boolean;
}

export type TrainMove = "arriving" | "departing" | "passing";

export const stationSounds: RecordingSet = {
  folder: backgroundFolder,
};

const hallBed: Sound = {
  path: backgroundFiles.hall,
  from: 0.3,
  to: 60,
  loudness: 2,
  isEndless: true,
};

export const beds: Record<NoisyPlace, Sound> = {
  platform: { ...hallBed, loudness: 1.2 },
  hall: hallBed,
  underground: {
    path: backgroundFiles.underground,
    from: 0.3,
    to: 19,
    loudness: 0.8,
    isEndless: true,
  },
};

export const trains: Record<TrainMove, Sound> = {
  arriving: {
    path: backgroundFiles.arriving,
    from: 0,
    to: 30,
    loudness: 2.4,
  },
  departing: {
    path: backgroundFiles.departing,
    from: 6,
    to: 31,
    loudness: 1.9,
  },
  passing: {
    path: backgroundFiles.passing,
    from: 0.8,
    to: 9.5,
    loudness: 1.4,
  },
};

export const doorsShut: Sound = {
  path: backgroundFiles.doorsShut,
  from: 4.6,
  to: 5.7,
  loudness: 0.5,
};

export const doorsCloseAfter: Record<TrainMove, number | null> = {
  arriving: 21,
  departing: 0.8,
  passing: null,
};

const signs: readonly [TrainMove, RegExp][] = [
  ["passing", /fahrt durch|about to pass through|un train passe/],
  [
    "departing",
    /^bitte steigen sie ein|^please board the train|is now departing|^montez dans le train|^veuillez embarquer|^attention au depart/,
  ],
  [
    "arriving",
    /^einfahrt$|vorsicht bei der einfahrt|fahrt ein( |$)|(is|are) now arriving|^now arriving|train is arriving|^arrivee a la voie|^attention .*arrivee du train/,
  ],
];

export function trainMoveOf(blocks: readonly Block[]): TrainMove | null {
  const texts = blocks.map((block) => folded(clipOf(block)?.text ?? ""));
  const sign = signs.find(([, words]) =>
    texts.some((text) => words.test(text)),
  );
  return sign?.[0] ?? null;
}
