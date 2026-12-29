import {
  clips,
  clipWith,
  delayFolder,
  frenchGong,
  germanGong,
  noticeFolder,
  reasonFolder,
  sectionFolder,
  type Clip,
  type Language,
  type Tone,
} from "./catalogue";
import {
  boardingCalls,
  departureBetween,
  directionTo,
  german,
  numberBetween,
  olderPhrase,
  olderWords,
  passingAt,
  phrase,
  repeated,
  station,
  trainOn,
  welcome,
  words,
  type Random,
} from "./germanClips";
import { blockOf, type Block } from "./model";
import { clipsOfNumber } from "./numbers";
import { routesFor, type Route } from "./routes";
import { translated } from "./translating";

const highestPlatform = 14;
const firstHour = 5;
const lastHour = 22;
const delays = ["005", "010", "015", "020", "025", "030", "040", "050", "060"];
const delayReasons = [
  "001",
  "002",
  "004",
  "006",
  "007",
  "008",
  "009",
  "010",
  "013",
  "016",
  "022",
  "025",
  "029",
  "033",
  "035",
  "039",
  "040",
];
const cancellationReasons = ["004", "006", "008", "015", "017", "020", "030"];
const shortenedReasons = ["002", "004", "008", "017", "030"];
const longDistanceTrains = ["ice", "ic", "ec"];
const notices = ["001", "002", "005", "006"];
const longDelays = ["030", "040", "050", "060"];
const firstClassSections = ["a_und_b", "b_und_c", "c_und_d", "d_und_e"];
function pick<T>(random: Random, from: readonly T[]): T {
  const index = Math.min(from.length - 1, Math.floor(random() * from.length));
  const found = from[index];
  if (found === undefined) {
    throw new Error("nothing to pick from");
  }
  return found;
}

interface Journey {
  random: Random;
  route: Route;
  origin: string;
  vias: string[];
  others: string[];
  destination: string;
}

function journeyOn(route: Route, random: Random): Journey {
  const stops = random() < 0.5 ? [...route.stops] : route.stops.toReversed();
  const origin = stops[0] ?? "";
  const destination = stops.at(-1) ?? "";
  const between = stops.slice(1, -1);
  const vias = between.filter(
    (_, index) => index % Math.ceil(between.length / 2) === 0,
  );
  const others = between.filter((stop) => !vias.includes(stop));
  return { random, route, origin, vias, others, destination };
}

function platform(random: Random): Block[] {
  return clipsOfNumber("dt", numberBetween(random, 1, highestPlatform), "tief");
}

function departure({ random }: Journey, minuteTone: Tone = "hoch"): Block[] {
  return departureBetween(random, firstHour, lastHour, minuteTone);
}

function information(journey: Journey): Block[] {
  return [
    ...words(phrase.information),
    ...trainOn(journey.route, journey.random),
    ...directionTo(journey.destination, journey.vias),
    ...departure(journey),
  ];
}

function apology(random: Random, reasons: readonly string[]): Block[] {
  return [
    ...german(reasonFolder, pick(random, reasons)),
    ...words(phrase.sorry),
  ];
}

function arrivingTrain(journey: Journey): Block[] {
  return [
    ...words(phrase.platform),
    ...platform(journey.random),
    ...words(phrase.arriving),
    ...trainOn(journey.route, journey.random),
    ...directionTo(journey.destination, journey.vias),
    ...departure(journey, "tief"),
  ];
}

function arrival(journey: Journey): Block[] {
  return [...arrivingTrain(journey), ...words(phrase.careful)];
}

function arrivalWithFirstClass(journey: Journey): Block[] {
  const { random, route } = journey;
  if (!longDistanceTrains.includes(route.train)) {
    return arrival(journey);
  }
  return [
    ...arrivingTrain(journey),
    ...olderWords(olderPhrase.firstClassIn),
    ...german(sectionFolder, pick(random, firstClassSections), "tief"),
    ...words(phrase.careful),
  ];
}

function endingHere({ random, route, origin }: Journey): Block[] {
  return [
    ...words(phrase.platform),
    ...platform(random),
    ...words(phrase.arriving),
    ...trainOn(route, random),
    ...words(phrase.from),
    ...station(origin, "tief"),
    ...olderWords(olderPhrase.endsHere),
  ];
}

function passingTrain({ random }: Journey): Block[] {
  return passingAt(platform(random));
}

function extraTrain(journey: Journey): Block[] {
  return [
    ...olderWords(olderPhrase.extraTrain),
    ...trainOn(journey.route, journey.random),
    ...directionTo(journey.destination, journey.vias),
    ...departure(journey),
    ...words(phrase.ofPlatform),
    ...platform(journey.random),
  ];
}

function boarding(journey: Journey): Block[] {
  const { random, route } = journey;
  return [
    ...words(phrase.platform),
    ...platform(random),
    ...words(phrase.standing),
    ...trainOn(route, random),
    ...directionTo(journey.destination, journey.vias),
    ...departure(journey, "tief"),
    ...olderWords(pick(random, boardingCalls)),
  ];
}

function boardingAtMainStation(journey: Journey): Block[] {
  const { route, origin } = journey;
  const greeting = longDistanceTrains.includes(route.train)
    ? [...olderWords(welcome), ...station(origin, "tief")]
    : [];
  return [...greeting, ...boarding(journey)];
}

function delay(journey: Journey): Block[] {
  const { random } = journey;
  return [
    ...information(journey),
    ...german(delayFolder, pick(random, delays)),
    ...apology(random, delayReasons),
  ];
}

function delayFromOtherPlatform(journey: Journey): Block[] {
  const { random } = journey;
  return [
    ...information(journey),
    ...german(delayFolder, pick(random, delays)),
    ...words(phrase.andFromPlatform),
    ...platform(random),
    ...apology(random, delayReasons),
  ];
}

function delayWithoutConnections(journey: Journey): Block[] {
  return [
    ...information(journey),
    ...german(delayFolder, pick(journey.random, longDelays)),
    ...olderWords(olderPhrase.noConnections),
  ];
}

function cancellation(journey: Journey): Block[] {
  return [
    ...information(journey),
    ...words(phrase.cancelled),
    ...apology(journey.random, cancellationReasons),
  ];
}

function platformChange(journey: Journey): Block[] {
  const change = [...words(phrase.fromPlatform), ...platform(journey.random)];
  return [...information(journey), ...repeated(change)];
}

function skippedStop(journey: Journey): Block[] {
  const { random, others } = journey;
  if (others.length === 0) {
    return delay(journey);
  }
  return [
    ...information(journey),
    ...words(phrase.skips),
    ...station(pick(random, others), "tief"),
    ...apology(random, shortenedReasons),
  ];
}

function shortenedRun(journey: Journey): Block[] {
  const { random, route, origin } = journey;
  const stops =
    route.stops[0] === origin ? route.stops : route.stops.toReversed();
  const between = stops.slice(1, -1);
  const later = between.slice(Math.floor(between.length / 2));
  if (later.length === 0) {
    return delay(journey);
  }
  return [
    ...information(journey),
    ...words(phrase.onlyTo),
    ...station(pick(random, later), "tief"),
    ...apology(random, shortenedReasons),
  ];
}

function safetyNotice({ random }: Journey): Block[] {
  return german(noticeFolder, pick(random, notices));
}

function clipOrFail(key: string): Clip {
  const clip = clipWith(key);
  if (clip === null) {
    throw new Error(`no clip ${key}`);
  }
  return clip;
}

const patterns = [
  arrival,
  arrival,
  arrival,
  arrival,
  arrival,
  arrival,
  arrivalWithFirstClass,
  endingHere,
  passingTrain,
  extraTrain,
  boarding,
  boarding,
  boardingAtMainStation,
  boardingAtMainStation,
  delay,
  delay,
  delayFromOtherPlatform,
  delayWithoutConnections,
  shortenedRun,
  cancellation,
  platformChange,
  skippedStop,
  safetyNotice,
];

function gong(random: Random, language: Language): Block[] {
  if (language !== "en") {
    return [blockOf(clipOrFail(language === "fr" ? frenchGong : germanGong))];
  }
  const others = clips.filter(
    (clip) =>
      clip.group === "gongs" &&
      clip.key !== frenchGong &&
      /^(513\/513_\d$|klangtyp_\d\/3klang)/.test(clip.file),
  );
  return [blockOf(pick(random, others))];
}

export function randomAnnouncement(
  language: Language,
  random: Random = Math.random,
): Block[] {
  const journey = journeyOn(pick(random, routesFor(language)), random);
  const announcement = pick(random, patterns)(journey);
  return [...gong(random, language), ...translated(announcement, language)];
}
