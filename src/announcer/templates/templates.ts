import {
  canAnnounce,
  clipAt,
  clips,
  delayFolder,
  noticeFolder,
  reasonFolder,
  sectionFolder,
  shortNames,
  trainFolder,
  type Language,
} from "../catalogue";
import {
  clock,
  directionTo,
  german,
  gong,
  olderPhrase,
  olderWords,
  passingAt,
  phrase,
  repeated,
  words,
} from "../germanClips";
import { blockOf, type Block } from "../model";
import { clipsOfNumber } from "../numbers";
import { translated } from "../translating";
import { austrianRoutes, callsOnRoute, textOfCall } from "./austria";

const templateIds = [
  "arriving",
  "departing",
  "delay",
  "platform",
  "cancellation",
  "passing",
  "safety",
  "austria",
] as const;
export type TemplateId = (typeof templateIds)[number];

export type Field =
  | "train"
  | "destination"
  | "platform"
  | "newPlatform"
  | "sections"
  | "time"
  | "delay"
  | "reason"
  | "notice"
  | "austrianRoute"
  | "austrianCall";

interface Template {
  name: string;
  fields: readonly Field[];
}

const journeyFields: readonly Field[] = ["train", "destination", "time"];

export const templates: Record<TemplateId, Template> = {
  arriving: {
    name: "Arriving train",
    fields: ["platform", ...journeyFields, "sections"],
  },
  departing: {
    name: "Train ready to depart",
    fields: ["platform", ...journeyFields],
  },
  delay: { name: "Delay", fields: [...journeyFields, "delay", "reason"] },
  platform: {
    name: "Platform change",
    fields: [...journeyFields, "newPlatform"],
  },
  cancellation: {
    name: "Cancellation",
    fields: [...journeyFields, "reason"],
  },
  passing: { name: "Train passes through", fields: ["platform"] },
  safety: { name: "Safety notice", fields: ["notice"] },
  austria: {
    name: "On board in Austria",
    fields: ["austrianRoute", "austrianCall"],
  },
};

export interface StationChoice {
  file: string;
  text: string;
}

export interface Values {
  kind: string;
  number: string;
  destination: StationChoice;
  vias: readonly StationChoice[];
  platform: string;
  newPlatform: string;
  sections: string;
  time: string;
  delay: string;
  reason: string;
  notice: string;
  austrianRoute: string;
  austrianCall: string;
}

const noStation: StationChoice = { file: "", text: "" };

export interface Option {
  value: string;
  label: string;
}

function optionsOf(
  folder: string,
  label: (text: string) => string = (text) => text,
): Option[] {
  return clips
    .filter((clip) => clip.language === "dt" && clip.folder === folder)
    .map(({ file, text }) => ({ value: file, label: label(text) }));
}

const commonTrains = ["ice", "ic", "ec", "re", "rb", "s"];

function rankOfTrain({ value }: Option): number {
  const rank = commonTrains.indexOf(value);
  return rank < 0 ? commonTrains.length : rank;
}

export const trainOptions = optionsOf(trainFolder).sort(
  (a, b) => rankOfTrain(a) - rankOfTrain(b),
);
export const delayOptions = optionsOf(delayFolder);
export const reasonOptions = optionsOf(reasonFolder, (text) =>
  text.replace(/^Grund dafür (ist|sind) /, ""),
);
export const noticeOptions = optionsOf(noticeFolder);
export const sectionOptions = optionsOf(sectionFolder).filter(({ value }) =>
  /^[a-h]_(und|bis)_[a-h]$/.test(value),
);

export const austrianRouteOptions: readonly Option[] = austrianRoutes.map(
  (name) => ({ value: name, label: name }),
);

export function austrianCallOptions(route: string): Option[] {
  return callsOnRoute(route).map((call, index) => ({
    value: String(index),
    label: textOfCall(call),
  }));
}

export const usableTemplates: readonly TemplateId[] = templateIds.filter(
  (id) => (id === "austria" ? austrianRoutes.length > 0 : canAnnounce),
);

export const hasTemplates = usableTemplates.length > 0;

function recordedOr(options: readonly Option[], wanted: string): string {
  const isRecorded = options.some(({ value }) => value === wanted);
  return isRecorded ? wanted : (options[0]?.value ?? "");
}

function recordedStation(file: string, text: string): StationChoice {
  return clipAt("dt", shortNames, file) === null ? noStation : { file, text };
}

export const defaultValues: Values = {
  kind: recordedOr(trainOptions, "ice"),
  number: "597",
  destination: recordedStation("8000261", "München Hbf"),
  vias: [recordedStation("8000284", "Nürnberg Hbf"), noStation, noStation],
  platform: "7",
  newPlatform: "9",
  sections: "",
  time: "14:35",
  delay: recordedOr(delayOptions, "010"),
  reason: "",
  notice: recordedOr(noticeOptions, "001"),
  austrianRoute: austrianRoutes[0] ?? "",
  austrianCall: "0",
};

export type Built = { blocks: Block[] } | { problem: string };

class Missing extends Error {}

function numberClips(
  text: string,
  tone: "hoch" | "tief",
  problem: string,
): Block[] {
  const found = clipsOfNumber("dt", text.trim(), tone);
  if (found.length === 0) {
    throw new Missing(problem);
  }
  return found;
}

function platformClips(text: string, name: string): Block[] {
  return numberClips(text, "tief", `Enter ${name} that has a recording.`);
}

function trainBlocks({ kind, number }: Values): Block[] {
  return [
    ...german(trainFolder, kind, "tief"),
    ...numberClips(number, "hoch", "Enter a train number."),
  ];
}

function direction({ destination, vias }: Values): Block[] {
  if (destination.file === "") {
    throw new Missing("Pick a destination from the list.");
  }
  if (vias.some(({ file, text }) => file === "" && text.trim() !== "")) {
    throw new Missing("Pick each via station from the list or clear it.");
  }
  const stops = vias.map(({ file }) => file).filter((file) => file !== "");
  return directionTo(destination.file, stops);
}

function departure({ time }: Values, tone: "hoch" | "tief"): Block[] {
  if (time === "") {
    throw new Missing("Enter a departure time.");
  }
  return clock(phrase.departure, time, tone);
}

function trip(values: Values, tone: "hoch" | "tief"): Block[] {
  return [
    ...trainBlocks(values),
    ...direction(values),
    ...departure(values, tone),
  ];
}

function information(values: Values): Block[] {
  return [...words(phrase.information), ...trip(values, "hoch")];
}

function atPlatform(values: Values, word: string): Block[] {
  return [
    ...words(phrase.platform),
    ...platformClips(values.platform, "a platform"),
    ...words(word),
    ...trip(values, "tief"),
  ];
}

function apology({ reason }: Values): Block[] {
  return [
    ...(reason === "" ? [] : german(reasonFolder, reason)),
    ...words(phrase.sorry),
  ];
}

const builders: Record<TemplateId, (values: Values) => Block[]> = {
  arriving: (values) => [
    ...atPlatform(values, phrase.arriving),
    ...(values.sections === ""
      ? []
      : [
          ...olderWords(olderPhrase.firstClassIn),
          ...german(sectionFolder, values.sections, "tief"),
        ]),
    ...words(phrase.careful),
  ],
  departing: (values) => [
    ...atPlatform(values, phrase.standing),
    ...olderWords(olderPhrase.doorsClose),
  ],
  delay: (values) => [
    ...information(values),
    ...german(delayFolder, values.delay),
    ...apology(values),
  ],
  platform: (values) => {
    const intro = information(values);
    const change = [
      ...words(phrase.fromPlatform),
      ...platformClips(values.newPlatform, "a new platform"),
    ];
    return [...intro, ...repeated(trainBlocks(values), change)];
  },
  cancellation: (values) => [
    ...information(values),
    ...words(phrase.cancelled),
    ...apology(values),
  ],
  passing: ({ platform }) => passingAt(platformClips(platform, "a platform")),
  safety: ({ notice }) => german(noticeFolder, notice),
  austria: ({ austrianRoute, austrianCall }) =>
    (callsOnRoute(austrianRoute)[Number(austrianCall)] ?? []).map((clip) =>
      blockOf(clip),
    ),
};

export function buildTemplate(
  template: TemplateId,
  values: Values,
  language: Language,
): Built {
  try {
    const spoken = builders[template](values);
    if (template === "austria") {
      return { blocks: spoken };
    }
    return { blocks: [...gong(language), ...translated(spoken, language)] };
  } catch (error) {
    if (error instanceof Missing) {
      return { problem: error.message };
    }
    throw error;
  }
}
