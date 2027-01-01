import {
  clipAt,
  clips,
  clipWith,
  delayFolder,
  folded,
  frenchGong,
  germanGong,
  hourFolder,
  minuteFolder,
  noticeFolder,
  phraseFolder,
  reasonFolder,
  shortNames,
  trainFolder,
  voicesIn,
  type Clip,
  type Language,
  type Tone,
} from "./catalogue";
import { blockOf, wordBlock, type Block } from "./model";
import { clipsOfNumber, numberFolder, twoDigits } from "./numbers";

const sectionFolder = "abschnitte";

interface Word {
  raw: string;
  folded: string;
  start: number;
  end: number;
  separator: string;
}

interface Candidate {
  clip: Clip;
  priority: number;
  isCode: boolean;
}

interface Index {
  byText: Map<string, Candidate[]>;
  mostWords: number;
}

type Piece =
  | { kind: "word"; word: string; endsSentence: boolean }
  | {
      kind: "clips";
      clips: Clip[];
      voiced: Clip[];
      isNumber: boolean;
      endsSentence: boolean;
    };

interface Match {
  piece: Piece;
  next: number;
}

const abbreviations: Record<string, string> = {
  hbf: "hauptbahnhof",
  ca: "circa",
};

function normalised(text: string): string {
  return folded(text)
    .split(" ")
    .map((word) => abbreviations[word] ?? word)
    .join(" ");
}

function wordsOf(text: string): Word[] {
  const found = Array.from(text.matchAll(/[\p{L}\p{M}\p{N}]+/gu));
  return found.map((match, position) => {
    const [raw] = match;
    const end = match.index + raw.length;
    return {
      raw,
      folded: normalised(raw),
      start: match.index,
      end,
      separator: text.slice(end, found[position + 1]?.index ?? text.length),
    };
  });
}

const folderPriorities: Record<string, number> = {
  [phraseFolder]: 0,
  module: 1,
  [delayFolder]: 2,
  [reasonFolder]: 3,
  [noticeFolder]: 4,
  zusatztexte: 5,
  [trainFolder]: 6,
  "linien/s_linien_nr": 7,
  "linien/linien_kombi": 8,
  [sectionFolder]: 9,
  [shortNames]: 10,
};
const otherPriority = 11;
const officialNamePriority = 12;
const germanNamePriority = 13;
const shortenedNamePriority = 14;
const codePriority = 15;
const mainStation = " hauptbahnhof";

const spokenByParser = new Set([numberFolder, hourFolder, minuteFolder]);

function addTo(index: Index, text: string, candidate: Candidate) {
  const key = normalised(text);
  if (key === "") {
    return;
  }
  const known = index.byText.get(key);
  if (known === undefined) {
    index.byText.set(key, [candidate]);
  } else {
    known.push(candidate);
  }
  index.mostWords = Math.max(index.mostWords, key.split(" ").length);
}

function clipsOfStations(language: Language): Clip[] {
  return clips.filter(
    (clip) =>
      clip.voice === null &&
      clip.language === language &&
      !spokenByParser.has(clip.folder),
  );
}

function clipsOfOtherVoices(language: Language): Clip[] {
  const offered = new Set(voicesIn(language).map(({ id }) => id));
  return clips.filter(
    (clip) =>
      clip.voice !== null &&
      offered.has(clip.voice.id) &&
      (clip.language === null || clip.language === language),
  );
}

function addClip(index: Index, clip: Clip, language: Language) {
  const add = (text: string, priority: number, isCode = false) => {
    addTo(index, text, { clip, priority, isCode });
  };
  add(clip.text, folderPriorities[clip.folder] ?? otherPriority);
  if (clip.group !== "stations" || clip.folder !== shortNames) {
    return;
  }
  add(clip.official, officialNamePriority);
  const german = clipAt("dt", clip.folder, clip.file);
  if (language !== "dt" && german !== null) {
    add(german.text, germanNamePriority);
  }
  const name = normalised(clip.text);
  if (name.endsWith(mainStation)) {
    add(name.slice(0, -mainStation.length), shortenedNamePriority);
  }
  add(clip.code, codePriority, true);
}

function addGong(index: Index, name: string, key: string) {
  const clip = clipWith(key);
  if (clip !== null) {
    addTo(index, name, { clip, priority: otherPriority, isCode: false });
  }
}

interface Indexes {
  stations: Index;
  others: Index;
}

const indexes = new Map<Language, Indexes>();

const gongNames: readonly (readonly [name: string, key: string])[] = [
  ["gong", germanGong],
  ["french gong", frenchGong],
];

function indexOf(
  language: Language,
  spoken: readonly Clip[],
  gongs: typeof gongNames = [],
): Index {
  const index: Index = { byText: new Map(), mostWords: 1 };
  spoken.forEach((clip) => {
    addClip(index, clip, language);
  });
  gongs.forEach(([name, key]) => {
    addGong(index, name, key);
  });
  index.byText.forEach((candidates) => {
    candidates.sort((a, b) => a.priority - b.priority);
  });
  return index;
}

function indexesOf(language: Language): Indexes {
  const known = indexes.get(language);
  if (known !== undefined) {
    return known;
  }
  const made = {
    stations: indexOf(language, clipsOfStations(language), gongNames),
    others: indexOf(language, clipsOfOtherVoices(language)),
  };
  indexes.set(language, made);
  return made;
}

function isCapitals(word: string): boolean {
  return word.length > 1 && word === word.toUpperCase() && /\p{Lu}/u.test(word);
}

function startsWithDigit(word: Word | undefined): boolean {
  return word !== undefined && /^\d/.test(word.raw);
}

function followsSection(pieces: readonly Piece[]): boolean {
  return pieces
    .slice(-3)
    .some(
      (piece) =>
        piece.kind === "clips" &&
        piece.clips.some(
          (clip) =>
            clip.folder === sectionFolder ||
            /abschnitt|section/.test(folded(clip.text)),
        ),
    );
}

function isTitleOfNotice(clip: Clip, count: number): boolean {
  return (
    count === 1 &&
    clip.voice !== null &&
    clip.language !== null &&
    clip.group === "notices"
  );
}

function fits(
  { clip, isCode }: Candidate,
  words: readonly Word[],
  from: number,
  count: number,
  pieces: readonly Piece[],
): boolean {
  const first = words[from];
  if (first === undefined) {
    return false;
  }
  if (isCode) {
    return count === 1 && isCapitals(first.raw);
  }
  if (isTitleOfNotice(clip, count)) {
    const isFirst = pieces.at(-1)?.endsSentence ?? true;
    return isFirst && endsSentence(words, from);
  }
  if (clip.folder === sectionFolder) {
    return followsSection(pieces);
  }
  const isAbbreviation =
    clip.folder === trainFolder && clip.text === clip.text.toUpperCase();
  if (isAbbreviation) {
    return (
      (first.raw === first.raw.toUpperCase() && first.raw.length > 1) ||
      startsWithDigit(words[from + count])
    );
  }
  return true;
}

function endsSentence(words: readonly Word[], last: number): boolean {
  const word = words[last];
  if (word === undefined || last === words.length - 1) {
    return true;
  }
  const next = words[last + 1]?.raw ?? "";
  const isAbbreviationDot =
    abbreviations[word.raw.toLowerCase()] !== undefined &&
    !/^\p{Lu}/u.test(next);
  return !isAbbreviationDot && /[.!?;]/.test(word.separator);
}

function clipsMatch(
  found: Clip[],
  words: readonly Word[],
  next: number,
  isNumber = false,
  voiced: Clip[] = [],
): Match {
  return {
    piece: {
      kind: "clips",
      clips: found,
      voiced,
      isNumber,
      endsSentence: endsSentence(words, next - 1),
    },
    next,
  };
}

function textMatch(
  index: Index,
  words: readonly Word[],
  from: number,
  shortest: number,
  pieces: readonly Piece[],
): Match | null {
  const longest = Math.min(index.mostWords, words.length - from);
  for (let count = longest; count >= shortest; count -= 1) {
    const key = words
      .slice(from, from + count)
      .map((word) => word.folded)
      .join(" ");
    const fitting = (index.byText.get(key) ?? [])
      .filter((entry) => fits(entry, words, from, count, pieces))
      .map(({ clip }) => clip);
    const [first] = fitting;
    if (first !== undefined) {
      return clipsMatch([first], words, from + count, false, fitting);
    }
  }
  return null;
}

interface Time {
  hour: number;
  minute: number | null;
  next: number;
}

const hourWords = new Set(["uhr", "h", "heure", "heures"]);

function minuteFrom(word: Word | undefined): number | null {
  if (word === undefined || !/^\d{1,2}$/.test(word.raw)) {
    return null;
  }
  const minute = Number(word.raw);
  return minute < 60 ? minute : null;
}

function afterHourWord(words: readonly Word[], next: number): number {
  const isHourWord =
    hourWords.has(words[next]?.folded ?? "") &&
    !/[.!?;]/.test(words[next - 1]?.separator ?? "");
  return isHourWord ? next + 1 : next;
}

function joinedTime(words: readonly Word[], from: number): Time | null {
  const word = words[from];
  const after = words[from + 1];
  if (word === undefined) {
    return null;
  }
  const compact = /^(\d{1,2})h(\d{2})$/i.exec(word.raw);
  if (compact !== null) {
    return {
      hour: Number(compact[1]),
      minute: Number(compact[2]),
      next: afterHourWord(words, from + 1),
    };
  }
  const isSplit =
    /^\d{1,2}$/.test(word.raw) &&
    (word.separator === ":" || word.separator === ".") &&
    after !== undefined &&
    /^\d{2}$/.test(after.raw);
  return isSplit
    ? {
        hour: Number(word.raw),
        minute: Number(after.raw),
        next: afterHourWord(words, from + 2),
      }
    : null;
}

function spokenTime(words: readonly Word[], from: number): Time | null {
  const word = words[from];
  const unit = words[from + 1];
  if (word === undefined || !/^\d{1,2}$/.test(word.raw)) {
    return null;
  }
  const hour = Number(word.raw);
  if (unit?.folded === "o" && words[from + 2]?.folded === "clock") {
    return { hour, minute: null, next: from + 3 };
  }
  if (unit === undefined || !hourWords.has(unit.folded)) {
    return null;
  }
  const minute = /[.!?;]/.test(unit.separator)
    ? null
    : minuteFrom(words[from + 2]);
  return { hour, minute, next: from + (minute === null ? 2 : 3) };
}

function timeMatch(
  language: Language,
  words: readonly Word[],
  from: number,
): Match | null {
  const time = joinedTime(words, from) ?? spokenTime(words, from);
  if (time === null) {
    return null;
  }
  const { hour, minute, next } = time;
  const hourClip = clipAt(language, hourFolder, twoDigits(hour));
  if (hourClip === null || (minute !== null && minute >= 60)) {
    return null;
  }
  const isFullHourInGerman = language === "dt" && minute === 0;
  const minuteClip =
    minute === null || isFullHourInGerman
      ? null
      : clipAt(language, minuteFolder, twoDigits(minute));
  const found = minuteClip === null ? [hourClip] : [hourClip, minuteClip];
  return clipsMatch(found, words, next);
}

function numberMatch(
  language: Language,
  words: readonly Word[],
  from: number,
): Match | null {
  const word = words[from];
  if (word === undefined || !/^\d+[ab]?$/i.test(word.raw)) {
    return null;
  }
  const direction = words[from + 1]?.folded;
  const directed =
    direction === "nord" || direction === "sud" || direction === "sued"
      ? clipAt(
          language,
          numberFolder,
          `${word.raw}_${direction === "nord" ? "nord" : "sued"}`,
        )
      : null;
  if (directed !== null) {
    return clipsMatch([directed], words, from + 2, true);
  }
  const found = clipsOfNumber(language, word.raw, "hoch").flatMap(
    (block) => clipWith(block.key) ?? [],
  );
  return found.length === 0 ? null : clipsMatch(found, words, from + 1, true);
}

function stationMatch(
  language: Language,
  words: readonly Word[],
  from: number,
  pieces: readonly Piece[],
): Match | null {
  const index = indexesOf(language).stations;
  return (
    textMatch(index, words, from, 2, pieces) ??
    timeMatch(language, words, from) ??
    numberMatch(language, words, from) ??
    textMatch(index, words, from, 1, pieces)
  );
}

function reaches(
  language: Language,
  words: readonly Word[],
  first: Match,
  end: number,
  pieces: readonly Piece[],
): boolean {
  const said = [...pieces, first.piece];
  let from = first.next;
  while (from < end) {
    const match = stationMatch(language, words, from, said);
    if (match === null) {
      return false;
    }
    said.push(match.piece);
    from = match.next;
  }
  return true;
}

function clipMatch(
  language: Language,
  words: readonly Word[],
  from: number,
  pieces: readonly Piece[],
): Match | null {
  const station = stationMatch(language, words, from, pieces);
  const other = textMatch(indexesOf(language).others, words, from, 1, pieces);
  if (station === null || other === null) {
    return station ?? other;
  }
  return reaches(language, words, station, other.next, pieces)
    ? station
    : other;
}

function unknownWord(
  language: Language,
  text: string,
  words: readonly Word[],
  from: number,
  pieces: readonly Piece[],
): Match {
  let last = from;
  while (
    /^['’-]$/.test(words[last]?.separator ?? "") &&
    last + 1 < words.length &&
    clipMatch(language, words, last + 1, pieces) === null
  ) {
    last += 1;
  }
  return {
    piece: {
      kind: "word",
      word: text.slice(words[from]?.start, words[last]?.end),
      endsSentence: endsSentence(words, last),
    },
    next: last + 1,
  };
}

function withFewVoices(pieces: readonly Piece[], language: Language): Piece[] {
  const counts = new Map<string, number>();
  for (const piece of pieces) {
    const voiced = piece.kind === "clips" ? piece.voiced : [];
    for (const id of new Set(voiced.map(({ voice }) => voice?.id ?? ""))) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const ranked = voicesIn(language)
    .map(({ id }) => id)
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
  return pieces.map((piece) => {
    if (piece.kind === "word") {
      return piece;
    }
    const best = ranked
      .map((id) => piece.voiced.find(({ voice }) => voice?.id === id))
      .find((clip) => clip !== undefined);
    return best === undefined ? piece : { ...piece, clips: [best] };
  });
}

function piecesOf(text: string, language: Language): Piece[] {
  const whole = text.normalize("NFC");
  const words = wordsOf(whole);
  const pieces: Piece[] = [];
  let from = 0;
  while (from < words.length) {
    const { piece, next } =
      clipMatch(language, words, from, pieces) ??
      unknownWord(language, whole, words, from, pieces);
    pieces.push(piece);
    from = next;
  }
  return withFewVoices(pieces, language);
}

function isWholeSentence(piece: Piece | undefined): boolean {
  if (piece?.kind !== "clips") {
    return false;
  }
  return piece.clips.some(
    (clip) =>
      clip.folder === noticeFolder ||
      clip.folder === "zusatztexte" ||
      clip.folder === reasonFolder ||
      clip.text.endsWith(".") ||
      clip.text.endsWith("!"),
  );
}

function namesPlatform(piece: Piece | undefined): boolean {
  if (piece?.kind !== "clips") {
    return false;
  }
  const last = piece.clips.at(-1);
  return last !== undefined && /(gleis|platform|voie)$/.test(folded(last.text));
}

function blocksOfPiece(pieces: readonly Piece[], position: number): Block[] {
  const piece = pieces[position];
  if (piece === undefined) {
    return [];
  }
  if (piece.kind === "word") {
    return [wordBlock(piece.word)];
  }
  const next = pieces[position + 1];
  const isLast = piece.endsSentence || isWholeSentence(next);
  const isPlatform = piece.isNumber && namesPlatform(pieces[position - 1]);
  const introducesNumber =
    next?.kind === "clips" &&
    next.isNumber &&
    piece.clips.every((clip) => clip.folder === trainFolder);
  const closing: Tone =
    isLast || isPlatform || introducesNumber ? "tief" : "hoch";
  return piece.clips.map((clip, index) => {
    const isEarlierDigit = piece.isNumber && index < piece.clips.length - 1;
    const isHour = clip.folder === hourFolder && piece.clips.length > 1;
    if (isEarlierDigit) {
      return blockOf(clip, "tief");
    }
    return blockOf(clip, isHour ? "hoch" : closing);
  });
}

export function blocksOfSentence(text: string, language: Language): Block[] {
  const pieces = piecesOf(text, language);
  return pieces.flatMap((_, position) => blocksOfPiece(pieces, position));
}

interface Suggestable {
  clip: Clip;
  text: string;
  words: string[];
}

const suggestables = new Map<Language, Suggestable[]>();

function suggestablesOf(language: Language): Suggestable[] {
  const known = suggestables.get(language);
  if (known !== undefined) {
    return known;
  }
  const seen = new Set<string>();
  const spoken = [
    ...clipsOfStations(language),
    ...clipsOfOtherVoices(language),
  ];
  const found = spoken.flatMap((clip) => {
    const text = normalised(clip.text);
    if (text === "" || seen.has(text)) {
      return [];
    }
    seen.add(text);
    return [{ clip, text, words: text.split(" ") }];
  });
  suggestables.set(language, found);
  return found;
}

function distance(from: string, to: string): number {
  let before: number[] = [];
  let row = Array.from({ length: to.length + 1 }, (_, index) => index);
  for (let i = 1; i <= from.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= to.length; j += 1) {
      const changed = from[i - 1] === to[j - 1] ? 0 : 1;
      let best = Math.min(
        (row[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (row[j - 1] ?? 0) + changed,
      );
      if (from[i - 1] === to[j - 2] && from[i - 2] === to[j - 1]) {
        best = Math.min(best, (before[j - 2] ?? 0) + 1);
      }
      current.push(best);
    }
    before = row;
    row = current;
  }
  return row[to.length] ?? from.length;
}

const insideTextPenalty = 0.5;
const lengthPenalty = 0.02;

function scoreOf(wanted: string, { text, words }: Suggestable): number {
  const inside = text.startsWith(wanted)
    ? 0
    : Math.min(...words.map((word) => distance(wanted, word)));
  const whole =
    Math.abs(text.length - wanted.length) <= wanted.length
      ? distance(wanted, text)
      : wanted.length;
  return (
    Math.min(whole, inside + insideTextPenalty) + text.length * lengthPenalty
  );
}

export function suggestionsFor(
  word: string,
  language: Language,
  count = 5,
): Clip[] {
  const wanted = normalised(word);
  if (wanted === "") {
    return [];
  }
  return suggestablesOf(language)
    .map((entry) => ({ clip: entry.clip, score: scoreOf(wanted, entry) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map(({ clip }) => clip);
}
