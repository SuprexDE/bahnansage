import { longestClipKey } from "../../shared/recordings";
import { browserStorage } from "./browserStorage";
import { languages, type Language, type Tone } from "./catalogue";
import { allBoardLooks, type BoardLook } from "./departures/boardLooks";
import { newId, type Block, type Chain } from "./model";

export interface SavedAnnouncement {
  id: string;
  name: string;
  savedAt: string;
  chains: Chain[];
}

export type IsKnownClip = (key: string) => boolean;

const savedKey = "announcer.saved";
const areaKey = "announcer.area";
const helperKey = "announcer.helper";
const stationKey = "announcer.station";
const volumeKey = "announcer.volume";
const boardLookKey = "announcer.boardLook";

const mostSaved = 200;
const longestName = 80;
const longestId = 100;
const longestWord = 2000;
const longestPause = 10;

const knownTones: Record<Tone, true> = { hoch: true, tief: true };

const anyClip: IsKnownClip = () => true;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown, longest: number): value is string {
  return typeof value === "string" && value !== "" && value.length <= longest;
}

function isPosition(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isLanguage(value: unknown): value is Language {
  return languages.some((language) => language === value);
}

function isTone(value: unknown): value is Tone {
  return typeof value === "string" && Object.hasOwn(knownTones, value);
}

function isPauseLength(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= longestPause
  );
}

function uniqueById<T extends { id: string }>(
  value: unknown,
  read: (entry: unknown) => T | null,
  most = Infinity,
): T[] {
  const found = new Map<string, T>();
  for (const entry of Array.isArray(value) ? value : []) {
    if (found.size >= most) {
      break;
    }
    const item = read(entry);
    if (item !== null && !found.has(item.id)) {
      found.set(item.id, item);
    }
  }
  return [...found.values()];
}

function blockOfStored(value: unknown, isKnown: IsKnownClip): Block | null {
  if (!isRecord(value) || !isText(value.id, longestId)) {
    return null;
  }
  const { kind, id, key, tone, word, seconds } = value;
  if (kind === "word") {
    return isText(word, longestWord) ? { kind, id, word } : null;
  }
  if (kind === "pause") {
    return isPauseLength(seconds) ? { kind, id, seconds } : null;
  }
  return kind === "clip" &&
    isText(key, longestClipKey) &&
    isTone(tone) &&
    isKnown(key)
    ? { kind, id, key, tone }
    : null;
}

function chainOfStored(value: unknown, isKnown: IsKnownClip): Chain | null {
  if (!isRecord(value)) {
    return null;
  }
  const { id, language, x, y } = value;
  if (
    !isText(id, longestId) ||
    !isLanguage(language) ||
    !isPosition(x) ||
    !isPosition(y)
  ) {
    return null;
  }
  const blocks = uniqueById(value.blocks, (block) =>
    blockOfStored(block, isKnown),
  );
  return blocks.length === 0 ? null : { id, language, x, y, blocks };
}

function chainsOfStored(value: unknown, isKnown: IsKnownClip): Chain[] {
  return uniqueById(value, (chain) => chainOfStored(chain, isKnown));
}

function announcementOfStored(
  value: unknown,
  isKnown: IsKnownClip,
): SavedAnnouncement | null {
  if (!isRecord(value)) {
    return null;
  }
  const { id, name, savedAt } = value;
  if (
    !isText(id, longestId) ||
    !isText(name, longestName) ||
    !isText(savedAt, longestId) ||
    Number.isNaN(Date.parse(savedAt))
  ) {
    return null;
  }
  const chains = chainsOfStored(value.chains, isKnown);
  return chains.length === 0 ? null : { id, name, savedAt, chains };
}

export function parsed(key: string): unknown {
  try {
    return JSON.parse(browserStorage.getItem(key) ?? "null") as unknown;
  } catch {
    return null;
  }
}

export function stored(key: string, value: unknown): boolean {
  const written = JSON.stringify(value);
  browserStorage.setItem(key, written);
  return browserStorage.getItem(key) === written;
}

export function loadSaved(isKnown: IsKnownClip = anyClip): SavedAnnouncement[] {
  return uniqueById(
    parsed(savedKey),
    (entry) => announcementOfStored(entry, isKnown),
    mostSaved,
  ).sort(
    (first, second) => Date.parse(second.savedAt) - Date.parse(first.savedAt),
  );
}

function nameToStore(name: string): string {
  return name.trim().slice(0, longestName).trim();
}

export function isNameTaken(name: string): boolean {
  const wanted = nameToStore(name);
  return loadSaved().some((entry) => entry.name === wanted);
}

export function freeName(name: string): string {
  const taken = new Set(loadSaved().map((entry) => entry.name));
  const wanted = nameToStore(name);
  let free = wanted;
  for (let number = 2; taken.has(free); number += 1) {
    const ending = ` (${String(number)})`;
    free = wanted.slice(0, longestName - ending.length).trim() + ending;
  }
  return free;
}

export function saveAnnouncement(
  name: string,
  chains: readonly Chain[],
): boolean {
  const wanted = nameToStore(name);
  const kept = chainsOfStored(chains, anyClip);
  const saved = loadSaved();
  const replaced = saved.find((entry) => entry.name === wanted);
  const others = saved.filter((entry) => entry !== replaced);
  if (wanted === "" || kept.length === 0 || others.length >= mostSaved) {
    return false;
  }
  const added: SavedAnnouncement = {
    id: replaced?.id ?? newId(),
    name: wanted,
    savedAt: new Date().toISOString(),
    chains: kept,
  };
  return stored(savedKey, [added, ...others]);
}

export function deleteSaved(id: string): void {
  stored(
    savedKey,
    loadSaved().filter((entry) => entry.id !== id),
  );
}

export function loadArea(isKnown: IsKnownClip): Chain[] {
  return chainsOfStored(parsed(areaKey), isKnown);
}

export function keepArea(chains: readonly Chain[]): void {
  stored(areaKey, chains);
}

export function isHelperOpen(): boolean {
  return browserStorage.getItem(helperKey) !== "hidden";
}

export function keepHelperOpen(isOpen: boolean): void {
  browserStorage.setItem(helperKey, isOpen ? "shown" : "hidden");
}

export function loadStation(): string | null {
  return browserStorage.getItem(stationKey);
}

export function keepStation(file: string): void {
  browserStorage.setItem(stationKey, file);
}

export function loadBoardLook(): BoardLook {
  const kept = browserStorage.getItem(boardLookKey);
  return allBoardLooks.find((look) => look === kept) ?? "classic";
}

export function keepBoardLook(look: BoardLook): void {
  browserStorage.setItem(boardLookKey, look);
}

export function loadVolume(): number {
  const volume = parsed(volumeKey);
  return typeof volume === "number" && volume >= 0 && volume <= 1 ? volume : 1;
}

export function keepVolume(volume: number): void {
  stored(volumeKey, volume);
}
