import type { Group, Language } from "./catalogue";

export type Paint = Group | "word" | "pause";

export const paints: Record<Paint, readonly [string, string, string]> = {
  phrases: ["#7fb6f5", "#2e73cf", "#1b5cb4"],
  stations: ["#f59682", "#d64a31", "#b83420"],
  trains: ["#c29df0", "#8450c8", "#6c38b0"],
  numbers: ["#a6e27c", "#4aac35", "#2f8a22"],
  times: ["#74dcda", "#179c9e", "#0d7f84"],
  delays: ["#ffc277", "#ee8216", "#d06a04"],
  reasons: ["#ee95c4", "#bf3f84", "#a12a6b"],
  notices: ["#fff3a0", "#f4cf22", "#e2b400"],
  gongs: ["#f0dfae", "#c9a047", "#a67c22"],
  word: ["#d9dde3", "#a3abb6", "#8d96a3"],
  pause: ["#aebbd0", "#70809e", "#5d6c89"],
};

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
