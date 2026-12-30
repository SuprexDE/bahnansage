import catalogue from "./catalogue.json" with { type: "json" };
import furtherVoices from "./voices.json" with { type: "json" };

export const languages = ["dt", "en", "fr"] as const;
export type Language = (typeof languages)[number];
export type Tone = "hoch" | "tief";

export const groups = [
  "phrases",
  "stations",
  "trains",
  "numbers",
  "times",
  "delays",
  "reasons",
  "notices",
  "gongs",
] as const;
export type Group = (typeof groups)[number];

export interface RecordingSet {
  folder: string;
}

export interface Voice extends RecordingSet {
  id: string;
  name: string;
  badge: string;
  decibels?: number;
}

export interface Part {
  start: number;
  end: number | null;
}

export interface Clip {
  key: string;
  voice: Voice | null;
  group: Group;
  language: Language | null;
  folder: string;
  file: string;
  text: string;
  official: string;
  code: string;
  hasTones: boolean;
  part?: Part;
}

interface ClipSet {
  group: string;
  folder: string;
  hasTones: boolean;
  clips: Record<Language, string[][]>;
}

export const shortNames = "ziele/variante1";
export const longNames = "ziele/variante2";
export const phraseFolder = "module_3_1";
export const olderPhraseFolder = "module";
export const trainFolder = "zuggattungen";
export const cityLineFolder = "linien/s_linien_nr";
export const sectionFolder = "abschnitte";
export const longDelayFolder = "zeiten/verspaetung_ab";
export const delayFolder = "zeiten/verspaetung_heute";
export const reasonFolder = "gruende/grund_dafuer";
export const noticeFolder = "nza";
export const hourFolder = "zeiten/stunden";
export const minuteFolder = "zeiten/minuten";
export const frenchGong = "gong/french";
export const germanGong = "gong//513/513_1";

export function clipKey(
  language: Language | null,
  folder: string,
  file: string,
) {
  return `${language ?? "gong"}/${folder}/${file}`;
}

export function isGroup(name: string): name is Group {
  return groups.some((group) => group === name);
}

function clipsOfSet({ group, folder, hasTones, clips }: ClipSet): Clip[] {
  if (!isGroup(group)) {
    return [];
  }
  return languages.flatMap((language) =>
    clips[language].map(([file = "", text = ""]) => ({
      key: clipKey(language, folder, file),
      voice: null,
      group,
      language,
      folder,
      file,
      text,
      official: "",
      code: "",
      hasTones,
    })),
  );
}

function clipsOfStation(row: string[]): Clip[] {
  const [file = "", code = "", official = "", ...names] = row;
  const [germanShort = "", englishShort = "", frenchShort = ""] = names;
  const [, , , germanLong = "", englishLong = "", frenchLong = ""] = names;
  const german = germanShort === "" ? official : germanShort;
  const texts: Record<Language, [string, string]> = {
    dt: [german, germanLong],
    en: [englishShort === "" ? german : englishShort, englishLong],
    fr: [frenchShort === "" ? german : frenchShort, frenchLong],
  };
  return languages.flatMap((language) => {
    const [short, long] = texts[language];
    const station = {
      voice: null,
      group: "stations" as const,
      language,
      file,
      official,
      code,
      hasTones: true,
    };
    const clip = (folder: string, text: string): Clip => ({
      ...station,
      key: clipKey(language, folder, file),
      folder,
      text,
    });
    return long === "" || long === short
      ? [clip(shortNames, short)]
      : [clip(shortNames, short), clip(longNames, long)];
  });
}

function gongName(file: string): string {
  return file
    .replace("klangtyp_", "Sound ")
    .replace(/(\d)klang/, "$1 tones")
    .replaceAll("/", ", ")
    .replaceAll("_", " ");
}

function clipOfGong(file: string): Clip {
  return {
    key: clipKey(null, "", file),
    voice: null,
    group: "gongs",
    language: null,
    folder: "",
    file,
    text: `Gong ${gongName(file)}`,
    official: "",
    code: "",
    hasTones: false,
  };
}

const ownGong: Clip = {
  key: frenchGong,
  voice: null,
  group: "gongs",
  language: null,
  folder: "",
  file: "",
  text: "French gong",
  official: "Gong à la française",
  code: "",
  hasTones: false,
};

type VoiceRow = (string | number | null)[];

const gongMark = "#gong";

interface FurtherVoice extends Voice {
  keyId?: string;
  clips: VoiceRow[];
}

function clipOfVoice(voice: Voice, keyFolder: string, row: VoiceRow): Clip[] {
  const [path, group, text, language, station] = row.map((cell) =>
    typeof cell === "string" ? cell : "",
  );
  const [start, end] = row.filter((cell) => typeof cell === "number");
  const mark = row[5];
  const usualMark = end === undefined ? "" : gongMark;
  if (!path || !group || !text || !isGroup(group)) {
    return [];
  }
  return [
    {
      key: `${keyFolder}/${path}${typeof mark === "string" ? mark : usualMark}`,
      voice,
      group,
      language: languages.find((known) => known === language) ?? null,
      folder: keyFolder,
      file: station === undefined || station === "" ? path : station,
      text,
      official: "",
      code: "",
      hasTones: false,
      ...(start !== undefined && { part: { start, end: end ?? null } }),
    },
  ];
}

function withoutClips({ id, name, badge, folder, decibels }: Voice): Voice {
  return {
    id,
    name,
    badge,
    folder,
    ...(decibels !== undefined && { decibels }),
  };
}

const loadedVoices: readonly FurtherVoice[] = furtherVoices.voices;

export const knownVoices: readonly Voice[] = loadedVoices.map(withoutClips);

export const mainRecordings: RecordingSet = {
  folder: "blechelse",
};

export const knownClips: readonly Clip[] = [
  ...catalogue.sets.flatMap(clipsOfSet),
  ...catalogue.stations.flatMap(clipsOfStation),
  ownGong,
  ...catalogue.gongs.map(clipOfGong),
  ...loadedVoices.flatMap((loaded) => {
    const voice = withoutClips(loaded);
    const keyFolder = `voice/${loaded.keyId ?? loaded.id}`;
    return loaded.clips.flatMap((row) => clipOfVoice(voice, keyFolder, row));
  }),
];

const knownKeys = new Set(knownClips.map(({ key }) => key));

export function pathsOf(clip: Clip, tone: Tone): string[] {
  if (clip.key === frenchGong) {
    return [];
  }
  if (clip.voice !== null) {
    const [path = ""] = clip.key.slice(clip.folder.length + 1).split("#");
    return [path];
  }
  if (clip.language === null) {
    return [`gong/${clip.file}.wav`];
  }
  const isOnlyName =
    clip.folder === shortNames &&
    !knownKeys.has(clipKey(clip.language, longNames, clip.file));
  const folders = isOnlyName ? [shortNames, longNames] : [clip.folder];
  const pathsIn = (language: Language, wanted: Tone) =>
    folders.map((folder) =>
      clip.hasTones
        ? `${language}/${folder}/${wanted}/${clip.file}.wav`
        : `${language}/${folder}/${clip.file}.wav`,
    );
  const other: Tone = tone === "hoch" ? "tief" : "hoch";
  const own = pathsIn(clip.language, tone);
  if (clip.hasTones) {
    own.push(...pathsIn(clip.language, other));
  }
  if (clip.group === "stations" && clip.language !== "dt") {
    own.push(...pathsIn("dt", tone), ...pathsIn("dt", other));
  }
  return own;
}
