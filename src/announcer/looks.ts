import type { Group, Language } from "./catalogue";

export type Paint = Group | "word" | "pause";

export const paints: Record<Paint, string> = {
  phrases: "#1f5fb8",
  stations: "#b83420",
  trains: "#6c3fb4",
  numbers: "#2b7a2b",
  times: "#0b7377",
  delays: "#b04f00",
  reasons: "#a12a6b",
  notices: "#f2c618",
  gongs: "#d3ad5a",
  word: "#c3c9d0",
  pause: "#56657f",
};

export const darkText = "#1c1a12";

export const darkTextOn: ReadonlySet<Paint> = new Set([
  "notices",
  "gongs",
  "word",
]);

export const groupNames: Record<Group, string> = {
  phrases: "Phrases",
  stations: "Stations",
  trains: "Trains",
  numbers: "Numbers",
  times: "Times",
  delays: "Delays",
  reasons: "Reasons",
  notices: "Notices",
  gongs: "Gongs",
};

export function counted(count: number, noun: string): string {
  return `${String(count)} ${noun}${count === 1 ? "" : "s"}`;
}

export const languageNames: Record<Language, string> = {
  dt: "German",
  en: "English",
  fr: "French",
};

export const languageCodes: Record<Language, string> = {
  dt: "DE",
  en: "EN",
  fr: "FR",
};

export const sentenceExamples: Record<Language, string> = {
  dt: "Gleis 2 Einfahrt ICE 623 nach Köln Hbf",
  en: "Information on ICE 623 to Dortmund main station",
  fr: "Arrivée à la voie 2",
};
