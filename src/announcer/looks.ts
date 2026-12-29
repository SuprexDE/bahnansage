import type { Group, Language } from "./catalogue";

export type Kind = Group | "word" | "pause";

export const kindNames: Record<Kind, string> = {
  phrases: "Phrase",
  stations: "Station",
  trains: "Train",
  numbers: "Number",
  times: "Time",
  delays: "Delay",
  reasons: "Reason",
  notices: "Notice",
  gongs: "Gong",
  word: "Not recorded",
  pause: "Pause",
};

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

export const sentenceExamples: Record<Language, string> = {
  dt: "Gleis 2 Einfahrt ICE 623 nach Köln Hbf",
  en: "Information on ICE 623 to Dortmund main station",
  fr: "Arrivée à la voie 2",
};
