import type { LiveTrain } from "../../../shared/liveTrains";
import {
  cityLineFolder,
  delayFolder,
  folded,
  lineFolder,
  longDelayFolder,
  reasonFolder,
  sectionFolder,
  trainFolder,
  type Language,
  type Tone,
} from "../catalogue";
import {
  clock,
  enumerated,
  finalStation,
  german,
  gong,
  phrase,
  repeated,
  station,
  words,
} from "../germanClips";
import { wordBlock, type Block } from "../model";
import { clipsOfNumber } from "../numbers";
import { translated } from "../translating";
import { diversion, reasonFileOf } from "./reasons";
import { stationFileOf } from "./stations";
import { cityLineOf, delayOf, skippedStops, type Announced } from "./trains";
import { spokenVias } from "./vias";

const longestSpokenDelay = 210;
const spokenLines: Partial<Record<string, string>> = {
  RB: "regional_bahn_linie_",
  RE: "regional_express_linie_",
};

function trainName({ name }: LiveTrain, language: Language): Block[] {
  const [type = "", rest = ""] = name.split(" ", 2);
  const cityLine = cityLineOf(name);
  if (cityLine !== null) {
    const spoken = german(cityLineFolder, cityLine.toLowerCase());
    return spoken.length > 0 ? spoken : [wordBlock(cityLine)];
  }
  const [, letters = "", digits = ""] = /^([A-Z]*)(\d+)$/i.exec(rest) ?? [];
  const number = digits === "" ? [] : clipsOfNumber("dt", digits, "hoch");
  const line = spokenLines[letters];
  if (line !== undefined && language === "dt") {
    return [...german(lineFolder, line), ...number];
  }
  const kind = letters === "" ? type : letters;
  const spoken = german(trainFolder, kind.toLowerCase(), "tief");
  return [
    ...(spoken.length > 0 ? spoken : german(trainFolder, "zug", "tief")),
    ...number,
  ];
}

function stationNamed(
  name: string,
  spoken: (file: string) => Block[],
): Block[] {
  const file = stationFileOf(name);
  const blocks = file === null ? [] : spoken(file);
  return blocks.length > 0 ? blocks : [wordBlock(name)];
}

function stationList(names: readonly string[], first: string): Block[] {
  return enumerated(
    first,
    names.map((name) => stationNamed(name, station)),
  );
}

function direction(train: LiveTrain, stationName: string): Block[] {
  return [
    ...words(phrase.to),
    ...stationNamed(train.destination, finalStation),
    ...stationList(spokenVias(train, stationName), phrase.via),
  ];
}

function journey(train: LiveTrain, stationName: string, tone: Tone): Block[] {
  const { arrival, departure, stops } = train;
  if (departure !== null) {
    return [
      ...direction(train, stationName),
      ...clock(phrase.departure, departure.scheduled, tone),
    ];
  }
  return [
    ...stationList(
      stops.slice(0, 1).map(({ name }) => name),
      phrase.from,
    ),
    ...(arrival === null ? [] : clock(phrase.arrival, arrival.scheduled, tone)),
  ];
}

function sections(platform: string): Block[] {
  const [, first = "", last = ""] =
    /^\d+\s*([a-h])(?:\s*-\s*([a-h]))?$/i.exec(platform) ?? [];
  if (first === "") {
    return [];
  }
  const file = last === "" ? first : `${first}_bis_${last}`;
  const clip = german(sectionFolder, file.toLowerCase(), "tief");
  return clip.length === 0
    ? []
    : [...words(last === "" ? phrase.inSection : phrase.inSections), ...clip];
}

function platformNumber(platform: string | null): Block[] {
  const number = /^\d+/.exec(platform ?? "")?.[0];
  return number === undefined ? [] : clipsOfNumber("dt", number, "tief");
}

function onPlatform(word: string, platform: string | null): Block[] {
  const number = platformNumber(platform);
  return number.length === 0
    ? []
    : [...words(word), ...number, ...sections(platform ?? "")];
}

function information(
  train: LiveTrain,
  stationName: string,
  language: Language,
): Block[] {
  return [
    ...words(phrase.information),
    ...trainName(train, language),
    ...journey(train, stationName, "hoch"),
  ];
}

function lateness(minutes: number): Block[] {
  if (minutes > longestSpokenDelay) {
    return german(longDelayFolder, "500");
  }
  const step = minutes > 60 ? 10 : 5;
  const rounded = Math.max(step, Math.round(minutes / step) * step);
  const folder = rounded === longestSpokenDelay ? longDelayFolder : delayFolder;
  return german(folder, String(rounded).padStart(3, "0"));
}

function apology({ reasons }: LiveTrain): Block[] {
  const file = reasons
    .map((reason) => reasonFileOf(folded(reason)))
    .find((found) => found !== null);
  if (file === undefined) {
    return words(phrase.sorry);
  }
  const reason =
    file === diversion ? words(phrase.diversion) : german(reasonFolder, file);
  return [...reason, ...words(phrase.sorry)];
}

function skipped(train: LiveTrain, stationName: string): Block[] {
  const stops = skippedStops(train, stationName);
  return enumerated(
    phrase.skips,
    stops.map(({ name }, index) =>
      stationNamed(name, (file) =>
        station(file, index === stops.length - 1 ? "tief" : "hoch"),
      ),
    ),
  );
}

function arriving(
  train: LiveTrain,
  stationName: string,
  language: Language,
): Block[] {
  const platform = platformNumber(train.platform);
  if (platform.length === 0 || train.arrival === null) {
    return [
      ...information(train, stationName, language),
      ...onPlatform(phrase.ofPlatform, train.platform),
    ];
  }
  return [
    ...words(phrase.platform),
    ...platform,
    ...words(phrase.arriving),
    ...trainName(train, language),
    ...journey(train, stationName, "tief"),
    ...(train.departure === null ? words(phrase.doNotBoard) : []),
    ...words(phrase.careful),
  ];
}

function changedPlatform({ platform }: LiveTrain): Block[] {
  const change = onPlatform(phrase.fromPlatform, platform);
  return repeated(change);
}

function germanAnnouncement(
  train: LiveTrain,
  kind: Announced,
  stationName: string,
  language: Language,
): Block[] {
  if (kind === "arriving") {
    return arriving(train, stationName, language);
  }
  const intro = information(train, stationName, language);
  switch (kind) {
    case "cancelled":
      return [...intro, ...words(phrase.cancelled), ...apology(train)];
    case "platform":
      return [...intro, ...changedPlatform(train)];
    case "delay":
      return [
        ...intro,
        ...lateness(delayOf(train)),
        ...skipped(train, stationName),
        ...apology(train),
      ];
    default:
      return [
        ...intro,
        ...onPlatform(phrase.ofPlatform, train.platform),
        ...skipped(train, stationName),
      ];
  }
}

export function liveAnnouncement(
  train: LiveTrain,
  kind: Announced,
  stationName: string,
  language: Language,
): Block[] {
  const spoken = germanAnnouncement(train, kind, stationName, language);
  return [...gong(language), ...translated(spoken, language)];
}
