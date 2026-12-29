import {
  folded,
  hourFolder,
  minuteFolder,
  type Clip,
  type Language,
} from "../catalogue";
import { clipOf, type Block } from "../model";
import { numberFolder } from "../numbers";

export type BoardField =
  "time" | "train" | "destination" | "via" | "platform" | "note";

export type BoardValues = Record<BoardField, string> & {
  fieldOf: ReadonlyMap<string, BoardField>;
};

export const boardWidths: Record<BoardField, number> = {
  time: 5,
  train: 8,
  destination: 18,
  via: 18,
  platform: 3,
  note: 38,
};

export const originWords: Record<Language, string> = {
  dt: "von",
  en: "from",
  fr: "de",
};

const wording = {
  dt: {
    cancelled: "fällt aus",
    changed: "Gleiswechsel",
    safety: "Sicherheitshinweis",
    indefinite: "unbestimmt verspätet",
    later: (minutes: number) => `ca. ${String(minutes)} Min später`,
  },
  en: {
    cancelled: "cancelled",
    changed: "platform change",
    safety: "safety notice",
    indefinite: "delayed indefinitely",
    later: (minutes: number) => `approx. ${String(minutes)} min late`,
  },
  fr: {
    cancelled: "supprimé",
    changed: "changement de voie",
    safety: "avis de sécurité",
    indefinite: "retard indéterminé",
    later: (minutes: number) => `env. ${String(minutes)} min de retard`,
  },
};

type Kind =
  | "phrase"
  | "train"
  | "number"
  | "hour"
  | "minute"
  | "delay"
  | "reason"
  | "notice"
  | "station"
  | "word"
  | "other";

interface Piece {
  id: string;
  kind: Kind;
  text: string;
  plain: string;
  file: string;
}

type Marker = "platform" | "destination" | "via" | "origin";

const markers: [Marker, RegExp][] = [
  ["platform", /(^| )(gleis|platform|voie)$/],
  [
    "destination",
    /(^| )(nach|to|a destination de|richtung|in the direction of)$/,
  ],
  ["via", /(^| )(uber|via)$/],
  ["origin", /(^| )(von|from|en provenance de)$/],
];

const negated = /(^| )(nicht|not|ne)( |$)/;
const cancelled =
  /fallt (heute )?aus|entfallt|entfallen|cancelled|will not operate|ne circulera pas/;
const platformChanged =
  /sondern (auf|von)|heute (auf|von|am) gleis|ausnahmsweise|exceptionally|today (from|at) platform|aujourd hui a la voie|but (at|from) platform|nicht (auf|von) gleis|will not (arrive at|depart from) platform/;
const minutesLater = /^(minuten|minutes)( |$)/;
const joiningWords = /^(und|and|et)$/;
const indefinitely = /unbestimmt|indefinite|indetermine/;

const reasonOpenings = [
  /^grund dafür (ist|sind) (eine |ein |das |die )?/i,
  /^wird (wegen|in folge) (eine[rs]? )?/i,
  /^due to (a |an |the )?/i,
  /^following /i,
  /^ceci est dû (à |au |aux )(un |une |la |l['’])?/i,
  /^en raison (d['’]un |d['’]une |du |des |de la |de |d['’])/i,
];

function kindOf(clip: Clip): Kind {
  if (clip.folder === numberFolder) {
    return "number";
  }
  if (clip.folder === hourFolder) {
    return "hour";
  }
  if (clip.folder === minuteFolder) {
    return "minute";
  }
  switch (clip.group) {
    case "phrases":
      return "phrase";
    case "trains":
      return "train";
    case "delays":
      return "delay";
    case "reasons":
      return "reason";
    case "notices":
      return "notice";
    case "stations":
      return "station";
    default:
      return "other";
  }
}

function pieceOf(block: Block): Piece {
  if (block.kind === "word") {
    const text = block.word.trim();
    const isNumber = /^\d+[a-z]?$/i.test(text);
    return {
      id: block.id,
      kind: isNumber ? "number" : "word",
      text,
      plain: folded(text),
      file: text,
    };
  }
  const clip = clipOf(block);
  if (clip === null) {
    return { id: block.id, kind: "other", text: "", plain: "", file: "" };
  }
  const official = clip.group === "stations" ? clip.official : "";
  const text = official === "" ? clip.text : official;
  return {
    id: block.id,
    kind: kindOf(clip),
    text,
    plain: folded(clip.text),
    file: clip.file,
  };
}

function markerOf(piece: Piece): Marker | null {
  if (piece.kind !== "phrase" && piece.kind !== "word") {
    return null;
  }
  return markers.find(([, ending]) => ending.test(piece.plain))?.[0] ?? null;
}

function joinedNumber(run: Piece[]): string {
  let joined = "";
  let hundreds = 0;
  for (const { file } of run) {
    const part = file.replace(/_$/, "").replace("_", " ");
    if (hundreds > 0 && /^\d+/.test(part)) {
      const rest = Number.parseInt(part, 10);
      joined =
        joined.slice(0, -String(hundreds).length) +
        String(hundreds + rest) +
        part.replace(/^\d+/, "");
    } else {
      joined += part;
    }
    hundreds = file.endsWith("_") ? Number.parseInt(part, 10) : 0;
  }
  return joined;
}

function numberRunAt(pieces: Piece[], start: number): Piece[] {
  const run: Piece[] = [];
  for (const piece of pieces.slice(start)) {
    const isMinutes = piece.kind === "minute" && /^\d+$/.test(piece.file);
    if (piece.kind !== "number" && !isMinutes) {
      break;
    }
    run.push(piece);
  }
  return run;
}

function cut(text: string, width: number): string {
  if (text.length <= width) {
    return text;
  }
  const whole = text.slice(0, width + 1).replace(/\s+\S*$/, "");
  const short = whole.length > width ? text.slice(0, width) : whole;
  return short.replace(
    /( (am|an|to|the|a|of|on|de|du|sur|la|le|im|in|der|des))+$|[\s,.-]+$/i,
    "",
  );
}

export function abbreviatedStation(name: string, width: number): string {
  if (name.length <= width) {
    return name;
  }
  const abbreviated = name
    .replace(/ ?(Hauptbahnhof|main station|central station)/i, " Hbf")
    .replace("(Main)", "(M)");
  if (abbreviated.length <= width) {
    return abbreviated;
  }
  return abbreviated.replace(/ ?\([^)]*\)/g, "");
}

function shortStation(name: string, width: number): string {
  return cut(abbreviatedStation(name, width), width);
}

function shortReason(text: string): string {
  const short = reasonOpenings
    .reduce((rest, opening) => rest.replace(opening, ""), text)
    .replace(/[.!]+$/, "");
  return short.charAt(0).toUpperCase() + short.slice(1);
}

function shortTrain(text: string): string {
  return text
    .replace(/^le /i, "")
    .replace(/^Regional-Bahn Linie$/, "RB")
    .replace(/^Regional-Express Linie$/, "RE");
}

class Reading {
  readonly fieldOf = new Map<string, BoardField>();
  readonly #language: Language;
  #marker: Marker | null = null;
  #isTrainOpen = false;
  #isTrainDone = false;
  #trainNames: string[] = [];
  #trainNumber = "";
  #platform = "";
  #isChange = false;
  #destination = "";
  #origin = "";
  #via: string[] = [];
  #hour = "";
  #minute = "";
  #hourPiece = "";
  #previous = "";
  #isCancelled = false;
  #isChanged = false;
  #delay = "";
  #reason = "";
  #isSafety = false;

  constructor(language: Language) {
    this.#language = language;
  }

  read(pieces: Piece[]) {
    for (let index = 0; index < pieces.length;) {
      index += this.#step(pieces, index);
    }
  }

  values(): BoardValues {
    const words = wording[this.#language];
    const status = this.#isCancelled
      ? words.cancelled
      : this.#isChanged
        ? words.changed
        : this.#delay;
    const note = [status, this.#reason]
      .filter((part) => part !== "")
      .join(", ");
    const origin =
      this.#origin === ""
        ? ""
        : `${originWords[this.#language]} ${this.#origin}`;
    const destination = this.#destination === "" ? origin : this.#destination;
    const train = [...this.#trainNames, this.#trainNumber]
      .filter((part) => part !== "")
      .join(" ");
    return {
      time:
        this.#hour === ""
          ? ""
          : `${this.#hour.padStart(2, "0")}:${this.#minute || "00"}`,
      train: cut(train, boardWidths.train),
      destination: shortStation(destination, boardWidths.destination),
      via: shortStation(this.#via.join(", "), boardWidths.via),
      platform: this.#platform.slice(0, boardWidths.platform),
      note: cut(
        note === "" && this.#isSafety ? words.safety : note,
        boardWidths.note,
      ),
      fieldOf: this.fieldOf,
    };
  }

  #step(pieces: Piece[], index: number): number {
    const piece = pieces[index];
    if (piece === undefined) {
      return 1;
    }
    const run = numberRunAt(pieces, index);
    if (run.length > 0 && (piece.kind === "number" || this.#takesNumber())) {
      this.#number(run, pieces[index + run.length]);
      return run.length;
    }
    this.#other(piece);
    this.#previous = piece.id;
    return 1;
  }

  #takesNumber(): boolean {
    return this.#marker === "platform" || this.#isTrainOpen;
  }

  #mark(pieces: Piece[], field: BoardField) {
    for (const { id } of pieces) {
      this.fieldOf.set(id, field);
    }
  }

  #number(run: Piece[], next: Piece | undefined) {
    const number = joinedNumber(run);
    if (next !== undefined && minutesLater.test(next.plain)) {
      this.#delay = wording[this.#language].later(Number.parseInt(number, 10));
      this.#mark([...run, next], "note");
    } else if (this.#marker === "platform") {
      if (this.#platform === "" || this.#isChange) {
        this.#platform = number;
      }
      this.#mark(run, "platform");
    } else if (this.#isTrainOpen) {
      this.#trainNumber = number;
      this.#mark(run, "train");
    }
    this.#marker = null;
    this.#closeTrain();
  }

  #closeTrain() {
    if (this.#isTrainOpen) {
      this.#isTrainOpen = false;
      this.#isTrainDone = true;
    }
  }

  #train(piece: Piece) {
    this.#marker = null;
    if (this.#isTrainDone) {
      return;
    }
    const name = shortTrain(piece.text);
    const line = /^S ?\d/.test(name);
    this.#trainNames = line
      ? [name]
      : [...this.#trainNames, name.replace(/^train$/, "Train")];
    this.#isTrainOpen = true;
    this.#mark([piece], "train");
  }

  #phrase(piece: Piece) {
    const isNegated = negated.test(piece.plain);
    if (cancelled.test(piece.plain)) {
      this.#isCancelled = true;
      this.#mark([piece], "note");
    }
    const changes = platformChanged.test(piece.plain);
    if (changes) {
      this.#isChanged = true;
      this.#mark([piece], "note");
    }
    const marker = markerOf(piece);
    this.#marker = isNegated ? null : marker;
    this.#isChange = changes;
    if (this.#marker !== null) {
      this.#mark(
        [piece],
        this.#marker === "origin" ? "destination" : this.#marker,
      );
    }
  }

  #station(piece: Piece) {
    if (this.#marker === "via") {
      this.#via.push(piece.text);
      this.#mark([piece], "via");
    } else if (this.#marker === "destination" && this.#destination === "") {
      this.#destination = piece.text;
      this.#mark([piece], "destination");
      this.#marker = null;
    } else if (this.#marker === "origin" && this.#origin === "") {
      this.#origin = piece.text;
      this.#mark([piece], "destination");
      this.#marker = null;
    }
  }

  #word(piece: Piece) {
    if (joiningWords.test(piece.plain) && this.#marker === "via") {
      return;
    }
    if (markerOf(piece) !== null || cancelled.test(piece.plain)) {
      this.#phrase(piece);
    } else if (this.#marker !== "platform") {
      this.#station(piece);
    }
  }

  #other(piece: Piece) {
    if (piece.kind !== "train") {
      this.#closeTrain();
    }
    switch (piece.kind) {
      case "train":
        this.#train(piece);
        return;
      case "station":
        this.#station(piece);
        return;
      case "word":
        this.#word(piece);
        return;
      case "phrase":
        if (!(joiningWords.test(piece.plain) && this.#marker === "via")) {
          this.#phrase(piece);
        }
        return;
      case "hour":
        if (this.#hour === "") {
          this.#hour = piece.file;
          this.#hourPiece = piece.id;
          this.#mark([piece], "time");
        }
        break;
      case "minute":
        this.#minutes(piece);
        break;
      case "delay":
        this.#delay = indefinitely.test(piece.plain)
          ? wording[this.#language].indefinite
          : wording[this.#language].later(Number.parseInt(piece.file, 10));
        this.#mark([piece], "note");
        break;
      case "reason":
        this.#reason = shortReason(piece.text);
        this.#mark([piece], "note");
        break;
      case "notice":
        this.#isSafety = true;
        this.#mark([piece], "note");
        break;
      default:
        break;
    }
    this.#marker = null;
  }

  #minutes(piece: Piece) {
    const followsHour =
      this.#hourPiece !== "" && this.#previous === this.#hourPiece;
    if (/^\d+$/.test(piece.file) && this.#minute === "" && followsHour) {
      this.#minute = piece.file;
      this.#mark([piece], "time");
    }
  }
}

export function boardValuesOf(
  blocks: readonly Block[],
  language: Language,
): BoardValues {
  const reading = new Reading(language);
  reading.read(blocks.filter(({ kind }) => kind !== "pause").map(pieceOf));
  return reading.values();
}
