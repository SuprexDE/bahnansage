import catalogue from "./catalogue.json";
import furtherVoices from "./voices.json";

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
export const lineFolder = "linien/linien_kombi";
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

function clipKey(language: Language | null, folder: string, file: string) {
  return `${language ?? "gong"}/${folder}/${file}`;
}

function isGroup(name: string): name is Group {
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

interface FurtherVoice extends Voice {
  keyId?: string;
  clips: (string | null)[][];
}

function clipOfVoice(
  voice: Voice,
  keyFolder: string,
  row: (string | null)[],
): Clip[] {
  const [path, group, text, language, station] = row;
  if (!path || !group || !text || !isGroup(group)) {
    return [];
  }
  return [
    {
      key: `${keyFolder}/${path}`,
      voice,
      group,
      language: languages.find((known) => known === language) ?? null,
      folder: keyFolder,
      file: station === undefined || station === "" ? path : (station ?? path),
      text,
      official: "",
      code: "",
      hasTones: false,
    },
  ];
}

function withoutClips({ id, name, badge, folder }: Voice): Voice {
  return { id, name, badge, folder };
}

const loadedVoices: readonly FurtherVoice[] = furtherVoices.voices;

export const voices: readonly Voice[] = loadedVoices.map(withoutClips);

export const mainRecordings: RecordingSet = {
  folder: "blechelse",
};

export const clips: readonly Clip[] = [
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

const clipsByVoice = Map.groupBy(clips, ({ voice }) => voice?.id ?? null);

const countsByVoice = new Map(
  Array.from(clipsByVoice, ([voice, spoken]) => {
    const counts = new Map<Group, number>();
    for (const { group } of spoken) {
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }
    return [voice, counts];
  }),
);

export function groupsOf(voice: string | null): readonly Group[] {
  return voice === null
    ? groups
    : groups.filter((group) => countsByVoice.get(voice)?.has(group));
}

export function largestGroupOf(voice: string | null): Group {
  const counts = voice === null ? [] : [...(countsByVoice.get(voice) ?? [])];
  return counts.sort(([, a], [, b]) => b - a)[0]?.[0] ?? "phrases";
}

const byKey = new Map(clips.map((clip) => [clip.key, clip]));

export function clipWith(key: string): Clip | null {
  return byKey.get(key) ?? null;
}

export function isKnownClip(key: string): boolean {
  return byKey.has(key);
}

export function clipAt(
  language: Language,
  folder: string,
  file: string,
): Clip | null {
  return clipWith(clipKey(language, folder, file));
}

export function pathsOf(clip: Clip, tone: Tone): string[] {
  if (clip.key === frenchGong) {
    return [];
  }
  if (clip.voice !== null) {
    return [clip.key.slice(clip.folder.length + 1)];
  }
  if (clip.language === null) {
    return [`gong/${clip.file}.wav`];
  }
  const isOnlyName =
    clip.folder === shortNames &&
    clipAt(clip.language, longNames, clip.file) === null;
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

export function folded(text: string): string {
  return text
    .toLowerCase()
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

interface Searchable {
  clip: Clip;
  text: string;
  code: string;
  all: string;
}

const searchableByVoice = new Map<string | null, readonly Searchable[]>();

function searchableClips(voice: string | null): readonly Searchable[] {
  const known = searchableByVoice.get(voice);
  if (known !== undefined) {
    return known;
  }
  const made = (clipsByVoice.get(voice) ?? []).map((clip) => {
    const text = folded(clip.text);
    const code = folded(clip.code);
    return {
      clip,
      text,
      code,
      all: ` ${text} ${folded(clip.official)} ${code}`,
    };
  });
  searchableByVoice.set(voice, made);
  return made;
}

interface ClipFilter {
  text: string;
  voice?: string | null;
  language: Language | null;
  group: Group | null;
}

function isFor(clip: Clip, language: Language): boolean {
  if (clip.language !== null) {
    return clip.language === language;
  }
  const isStationGong = clip.group === "gongs" && clip.voice === null;
  return !isStationGong || (clip.key === frenchGong) === (language === "fr");
}

function rank({ text, code }: Searchable, wanted: string): number {
  if (text === wanted || code === wanted) {
    return 0;
  }
  return text.startsWith(wanted) ? 1 : 2;
}

export function findClips({
  text,
  voice = null,
  language,
  group,
}: ClipFilter): Clip[] {
  const wanted = folded(text);
  const words = wanted === "" ? [] : wanted.split(" ");
  const found = searchableClips(voice).filter(
    ({ clip, all }) =>
      (group === null || clip.group === group) &&
      (language === null || isFor(clip, language)) &&
      words.every((word) => all.includes(` ${word}`)),
  );
  if (words.length === 0) {
    return found.map(({ clip }) => clip);
  }
  return found
    .map((entry) => ({ entry, rank: rank(entry, wanted) }))
    .sort(
      (a, b) => a.rank - b.rank || a.entry.text.length - b.entry.text.length,
    )
    .map(({ entry }) => entry.clip);
}
