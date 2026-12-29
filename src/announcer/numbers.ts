import { clipAt, type Clip, type Language, type Tone } from "./catalogue";
import { blockOf, type ClipBlock } from "./model";

export const numberFolder = "gleise_zahlen";
const largestNumber = 999_999;

export function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

function filesOfHundreds(value: number): string[] {
  const rest = value % 100;
  if (value < 100 || rest === 0) {
    return [String(value)];
  }
  return [`${String(value - rest)}_`, String(rest)];
}

function filesOfValue(value: number): string[] {
  if (value < 1000) {
    return filesOfHundreds(value);
  }
  const low = twoDigits(value % 100);
  if (value < 10_000) {
    return [String(Math.floor(value / 100)), low];
  }
  if (value < 100_000) {
    return [
      String(Math.floor(value / 1000)),
      String(Math.floor(value / 100) % 10),
      low,
    ];
  }
  return [
    String(Math.floor(value / 10_000)),
    twoDigits(Math.floor(value / 100) % 100),
    low,
  ];
}

function filesOfNumber(language: Language, number: string): string[] {
  const file = number.toLowerCase();
  if (clipAt(language, numberFolder, file) !== null) {
    return [file];
  }
  if (!/^\d+$/.test(file) || Number(file) > largestNumber) {
    return [];
  }
  return filesOfValue(Number(file));
}

export function clipsOfNumber(
  language: Language,
  number: number | string,
  tone: Tone,
): ClipBlock[] {
  const found: Clip[] = [];
  for (const file of filesOfNumber(language, String(number))) {
    const clip = clipAt(language, numberFolder, file);
    if (clip === null) {
      return [];
    }
    found.push(clip);
  }
  return found.map((clip, index) =>
    blockOf(clip, index === found.length - 1 ? tone : "tief"),
  );
}
