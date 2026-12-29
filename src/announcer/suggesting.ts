import {
  canAnnounce,
  delayFolder,
  hourFolder,
  longNames,
  minuteFolder,
  noticeFolder,
  phraseFolder,
  reasonFolder,
  sentenceLanguages,
  shortNames,
  trainFolder,
  type Clip,
  type Language,
  type Tone,
} from "./catalogue";
import {
  departureBetween,
  finalStation,
  german,
  numberBetween,
  phrase,
  station,
  trainOn,
  words,
  type Random,
} from "./germanClips";
import { clipOf, type Block } from "./model";
import { clipsOfNumber, numberFolder, twoDigits } from "./numbers";
import { routesFor, tripsOf, type Trip } from "./routes";
import { translated } from "./translating";

export interface Suggestion {
  blocks: Block[];
  isWholeSentence: boolean;
}

type Piece = Block[];

const mostPieces = 6;
const mostSentences = 3;
const mostSteps = 20;

function randomFrom(seed: string): Random {
  let state = 2_166_136_261;
  for (const character of seed) {
    state = Math.imul(state ^ (character.codePointAt(0) ?? 0), 16_777_619);
  }
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2_246_822_519) + 1_640_531_527;
    return ((state ^ (state >>> 13)) >>> 0) / 4_294_967_296;
  };
}

function some<T>(random: Random, from: readonly T[], most = mostPieces): T[] {
  return from
    .map((value) => ({ value, order: random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, most)
    .map(({ value }) => value);
}

class Sentence {
  readonly #clips: readonly (Clip | null)[];
  readonly #trips: readonly Trip[];
  readonly #random: Random;

  constructor(blocks: readonly Block[], language: Language, random: Random) {
    this.#clips = blocks.map(clipOf);
    this.#random = random;
    this.#trips = this.#fittingTrips(language);
  }

  next(): Piece[] {
    const last = this.#clips.at(-1);
    if (last === undefined || last?.group === "gongs") {
      return this.#beginnings();
    }
    switch (last?.folder) {
      case phraseFolder:
        return this.#afterPhrase(last.file);
      case numberFolder:
        return this.#afterNumber(last.file);
      case trainFolder:
        return this.#trainNumbers(last.file);
      case shortNames:
      case longNames:
        return this.#afterStation();
      case hourFolder:
        return some(this.#random, [5, 12, 18, 24, 33, 41, 46, 52]).map(
          (minute) => german(minuteFolder, twoDigits(minute), this.#lastTone()),
        );
      case minuteFolder:
        return this.#afterTime();
      case delayFolder:
        return this.#reasons();
      case reasonFolder:
        return [words(phrase.sorry)];
      default:
        return [];
    }
  }

  #phraseAt(file: string): number {
    return this.#clips.findIndex(
      (found) => found?.folder === phraseFolder && found.file === file,
    );
  }

  #has(file: string): boolean {
    return this.#phraseAt(file) !== -1;
  }

  #lastTone(): Tone {
    return this.#has(phrase.arriving) ? "tief" : "hoch";
  }

  #stationAfter(file: string): string | null {
    const at = this.#phraseAt(file);
    const found = at === -1 ? null : this.#clips[at + 1];
    return found?.group === "stations" ? found.file : null;
  }

  #stationFiles(): string[] {
    return this.#clips.flatMap((found) =>
      found?.group === "stations" ? [found.file] : [],
    );
  }

  #trainNumber(): number | null {
    const at = this.#clips.findIndex((found) => found?.folder === trainFolder);
    const files: string[] = [];
    for (const found of at === -1 ? [] : this.#clips.slice(at + 1)) {
      if (found?.folder !== numberFolder) {
        break;
      }
      files.push(found.file);
    }
    const [first = "", ...rest] = files;
    const number = first.endsWith("_")
      ? Number(first.slice(0, -1)) + Number(rest[0] ?? 0)
      : Number(files.join(""));
    return files.length === 0 || Number.isNaN(number) ? null : number;
  }

  #fittingTrips(language: Language): Trip[] {
    const all = tripsOf(routesFor(language));
    const train = this.#clips.find((found) => found?.folder === trainFolder);
    const number = this.#trainNumber() ?? -1;
    const narrowed = (from: Trip[], fits: (trip: Trip) => boolean) => {
      const fitting = from.filter(fits);
      return fitting.length === 0 ? from : fitting;
    };
    const sameTrain = narrowed(all, ({ route }) => route.train === train?.file);
    const trips = narrowed(
      sameTrain,
      ({ route: { numbers } }) => number >= numbers[0] && number <= numbers[1],
    );
    const destination = this.#stationAfter(phrase.to);
    if (destination === null) {
      return trips;
    }
    const vias = this.#stationFiles().filter((file) => file !== destination);
    return (
      [trips, sameTrain, all]
        .map((from) =>
          from.flatMap(({ route, stops }) => {
            const end = stops.indexOf(destination);
            const places = vias.map((via) => stops.indexOf(via));
            const isInOrder = places.every(
              (place, index) => place > (places[index - 1] ?? 0) && place < end,
            );
            return end < 1 || !isInOrder
              ? []
              : [{ route, stops: stops.slice(0, end + 1) }];
          }),
        )
        .find((found) => found.length > 0) ?? []
    );
  }

  #stopsLeft(): string[] {
    const files = this.#stationFiles();
    const left = this.#trips.flatMap(({ stops }) => {
      const passed = Math.max(
        0,
        ...stops
          .slice(0, -1)
          .map((stop, at) => (files.includes(stop) ? at : 0)),
      );
      return stops.slice(passed + 1, -1);
    });
    return [...new Set(left)].filter((stop) => !files.includes(stop));
  }

  #beginnings(): Piece[] {
    return [
      words(phrase.platform),
      words(phrase.information),
      german(noticeFolder, "001"),
      german(noticeFolder, "005"),
    ];
  }

  #afterPhrase(file: string): Piece[] {
    switch (file) {
      case phrase.platform:
      case phrase.fromPlatform:
        return some(this.#random, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).map(
          (platform) => clipsOfNumber("dt", platform, "tief"),
        );
      case phrase.arriving:
      case phrase.information:
        return this.#trains();
      case phrase.to:
        return this.#destinations();
      case phrase.via:
      case phrase.and:
        return some(this.#random, this.#stopsLeft()).map((stop) =>
          station(stop),
        );
      case phrase.skips:
        return some(this.#random, this.#stopsLeft()).map((stop) =>
          station(stop, "tief"),
        );
      case phrase.departure:
        return some(this.#random, [6, 8, 9, 11, 12, 14, 16, 17, 19, 21])
          .sort((a, b) => a - b)
          .map((hour) => german(hourFolder, twoDigits(hour)));
      case phrase.cancelled:
        return this.#reasons();
      default:
        return [];
    }
  }

  #trains(): Piece[] {
    return some(this.#random, this.#trips).map(({ route }) =>
      trainOn(route, this.#random),
    );
  }

  #trainNumbers(train: string): Piece[] {
    const routes = this.#trips.filter(({ route }) => route.train === train);
    const ranges =
      routes.length === 0
        ? [[100, 999] as const]
        : routes.map(({ route }) => route.numbers);
    return some(this.#random, ranges).map(([lowest, highest]) =>
      clipsOfNumber("dt", numberBetween(this.#random, lowest, highest), "hoch"),
    );
  }

  #afterNumber(file: string): Piece[] {
    if (file.endsWith("_")) {
      return some(this.#random, [11, 23, 35, 41, 58, 72, 86, 94]).map((rest) =>
        clipsOfNumber("dt", rest, "hoch"),
      );
    }
    const before = this.#clips.findLast(
      (found) => found?.folder !== numberFolder,
    );
    if (before?.folder === trainFolder) {
      return this.#destinations().map((destination) => [
        ...words(phrase.to),
        ...destination,
      ]);
    }
    return before?.file === phrase.platform ? [words(phrase.arriving)] : [];
  }

  #destinations(): Piece[] {
    const ends = new Set(this.#trips.map(({ stops }) => stops.at(-1) ?? ""));
    return some(this.#random, [...ends]).map((stop) => finalStation(stop));
  }

  #afterStation(): Piece[] {
    const before = this.#clips.at(-2);
    if (before?.folder !== phraseFolder || before.file === phrase.skips) {
      return before?.file === phrase.skips ? this.#reasons() : [];
    }
    const departure = departureBetween(this.#random, 6, 21, this.#lastTone());
    if (before.file === phrase.and) {
      return [departure];
    }
    const joining = before.file === phrase.to ? phrase.via : phrase.and;
    const stops = some(this.#random, this.#stopsLeft(), mostPieces - 1);
    return [
      ...stops.map((stop) => [...words(joining), ...station(stop)]),
      departure,
    ];
  }

  #afterTime(): Piece[] {
    if (this.#has(phrase.arriving)) {
      return [words(phrase.careful)];
    }
    const [skipped] = some(this.#random, this.#stopsLeft(), 1);
    const delays = some(this.#random, ["005", "010", "020", "030", "060"], 2);
    return [
      ...delays.map((delay) => german(delayFolder, delay)),
      words(phrase.cancelled),
      [
        ...words(phrase.fromPlatform),
        ...clipsOfNumber("dt", numberBetween(this.#random, 1, 14), "tief"),
      ],
      ...(skipped === undefined
        ? []
        : [[...words(phrase.skips), ...station(skipped, "tief")]]),
    ];
  }

  #reasons(): Piece[] {
    return some(this.#random, ["002", "004", "006", "008", "017", "030"]).map(
      (reason) => german(reasonFolder, reason),
    );
  }
}

function finished(
  sentence: readonly Block[],
  language: Language,
  random: Random,
): Block[] {
  const added: Block[] = [];
  for (let step = 0; step < mostSteps; step += 1) {
    const next = new Sentence([...sentence, ...added], language, random).next();
    const [piece] = some(random, next, 1);
    if (piece === undefined || piece.length === 0) {
      break;
    }
    added.push(...piece);
  }
  return added;
}

function identityOf(blocks: readonly Block[]): string {
  return blocks
    .map((block) => {
      switch (block.kind) {
        case "clip":
          return block.key;
        case "word":
          return block.word;
        case "pause":
          return String(block.seconds);
      }
    })
    .join("|");
}

export function suggestionsAfter(
  blocks: readonly Block[],
  language: Language,
): Suggestion[] {
  if (!canAnnounce || !sentenceLanguages.includes(language)) {
    return [];
  }
  const spoken = blocks.filter((block) => block.kind !== "pause");
  const sentence = language === "dt" ? spoken : translated(spoken, "dt");
  const random = randomFrom(identityOf(spoken));
  const seen = new Set<string>();
  const isNew = (piece: Piece) => {
    const identity = identityOf(piece);
    const isFirst = piece.length > 0 && !seen.has(identity);
    seen.add(identity);
    return isFirst;
  };
  const pieces = new Sentence(sentence, language, random).next().filter(isNew);
  const sentences = Array.from({ length: mostSentences }, () =>
    finished(sentence, language, random),
  ).filter(isNew);
  const suggested = (piece: Piece, isWholeSentence: boolean): Suggestion => ({
    blocks: language === "dt" ? piece : translated(piece, language),
    isWholeSentence,
  });
  return [
    ...pieces.map((piece) => suggested(piece, false)),
    ...sentences.map((piece) => suggested(piece, true)),
  ].filter(
    (suggestion) =>
      suggestion.blocks.length > 0 &&
      suggestion.blocks.every(({ kind }) => kind === "clip"),
  );
}
