import {
  clipAt,
  clipWith,
  frenchGong,
  germanGong,
  hourFolder,
  longNames,
  minuteFolder,
  olderPhraseFolder,
  phraseFolder,
  shortNames,
  trainFolder,
  type Language,
  type Tone,
} from "./catalogue";
import { blockOf, copyOf, type Block } from "./model";
import { clipsOfNumber, twoDigits } from "./numbers";
import type { Route } from "./routes";

export type Random = () => number;

export const phrase = {
  departure: "001",
  arrival: "004",
  doNotBoard: "007",
  arriving: "012",
  standing: "034",
  cancelled: "014",
  platform: "016",
  diversion: "017",
  onlyTo: "021",
  skips: "022",
  fromPlatform: "023",
  repeat: "025",
  inSection: "028",
  inSections: "029",
  information: "030",
  to: "032",
  via: "035",
  and: "036",
  from: "038",
  ofPlatform: "039",
  andFromPlatform: "037",
  sorry: "042",
  careful: "046",
  attention: "153",
  passing: "155",
  passingAgain: "159",
} as const;

export const olderPhrase = {
  endsHere: "0310",
  doorsClose: "0330",
  noConnections: "0356",
  firstClassIn: "0431",
} as const;

export const boardingCalls = ["0011", olderPhrase.doorsClose];

export function numberBetween(
  random: Random,
  lowest: number,
  highest: number,
): number {
  return lowest + Math.floor(random() * (highest - lowest + 1));
}

export function german(
  folder: string,
  file: string,
  tone: Tone = "hoch",
): Block[] {
  const clip = clipAt("dt", folder, file);
  return clip === null ? [] : [blockOf(clip, tone)];
}

export function words(file: string): Block[] {
  return german(phraseFolder, file);
}

export function olderWords(file: string): Block[] {
  return german(olderPhraseFolder, file);
}

export function station(file: string, tone: Tone = "hoch"): Block[] {
  return german(shortNames, file, tone);
}

export function finalStation(file: string): Block[] {
  const long = german(longNames, file);
  return long.length > 0 ? long : station(file);
}

export function enumerated(
  first: string,
  stations: readonly (readonly Block[])[],
): Block[] {
  const lastSpoken = stations.findLastIndex((blocks) =>
    blocks.some(({ kind }) => kind === "clip"),
  );
  return stations.flatMap((blocks, index) => {
    if (index === 0) {
      return [...words(first), ...blocks];
    }
    return index === lastSpoken ? [...words(phrase.and), ...blocks] : blocks;
  });
}

export function directionTo(
  destination: string,
  vias: readonly string[],
): Block[] {
  return [
    ...words(phrase.to),
    ...finalStation(destination),
    ...enumerated(
      phrase.via,
      vias.map((stop) => station(stop)),
    ),
  ];
}

export function passingAt(platform: readonly Block[]): Block[] {
  return [
    ...words(phrase.attention),
    ...platform,
    ...words(phrase.passing),
    ...platform.map(copyOf),
    ...words(phrase.passingAgain),
  ];
}

export function repeated(
  train: readonly Block[],
  change: readonly Block[],
): Block[] {
  return [
    ...change,
    ...words(phrase.repeat),
    ...[...train, ...change].map(copyOf),
  ];
}

export function gong(language: Language): Block[] {
  const clip = clipWith(language === "fr" ? frenchGong : germanGong);
  return clip === null ? [] : [blockOf(clip)];
}

export function clock(word: string, time: string, tone: Tone): Block[] {
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  return [
    ...words(word),
    ...german(hourFolder, twoDigits(hour), minute === 0 ? tone : "hoch"),
    ...(minute === 0 ? [] : german(minuteFolder, twoDigits(minute), tone)),
  ];
}

export function trainOn(route: Route, random: Random): Block[] {
  const [lowest, highest] = route.numbers;
  return [
    ...german(trainFolder, route.train, "tief"),
    ...clipsOfNumber("dt", numberBetween(random, lowest, highest), "hoch"),
  ];
}

export function departureBetween(
  random: Random,
  firstHour: number,
  lastHour: number,
  minuteTone: Tone,
): Block[] {
  const hour = numberBetween(random, firstHour, lastHour);
  const minute = numberBetween(random, 1, 59);
  return [
    ...words(phrase.departure),
    ...german(hourFolder, twoDigits(hour)),
    ...german(minuteFolder, twoDigits(minute), minuteTone),
  ];
}
