import type { OwnVoice } from "../../shared/recordings";
import { askForRecordings } from "./askForRecordings";
import {
  clipKey,
  frenchGong,
  groups,
  isGroup,
  knownClips,
  knownVoices,
  languages,
  phraseFolder,
  shortNames,
  type Clip,
  type Group,
  type Language,
  type Voice,
} from "./knownClips";

export * from "./knownClips";

const longestBadge = 6;

const found = await askForRecordings();
const foundSets = new Map(
  found?.sets.map(({ voice, areThere, except }) => [
    voice,
    { areThere, except: new Set(except) },
  ]),
);

function isRecorded({ key, voice }: Clip): boolean {
  const set = foundSets.get(voice?.id ?? null);
  return (
    set === undefined ||
    key === frenchGong ||
    set.areThere !== set.except.has(key)
  );
}

function clipsOfOwnVoice({ name, folder, clips: own }: OwnVoice): Clip[] {
  const voice: Voice = {
    id: folder,
    name,
    badge: name.slice(0, longestBadge).trim().toUpperCase(),
    folder,
  };
  return own.flatMap(({ path, group, text }) =>
    isGroup(group)
      ? [
          {
            key: `${folder}/${path}`,
            voice,
            group,
            language: null,
            folder,
            file: path,
            text,
            official: "",
            code: "",
            hasTones: false,
          },
        ]
      : [],
  );
}

const ownClips = (found?.own ?? []).flatMap(clipsOfOwnVoice);

export const clips: readonly Clip[] = [
  ...knownClips.filter(isRecorded),
  ...ownClips,
];

const clipsByVoice = Map.groupBy(clips, ({ voice }) => voice?.id ?? null);

export const maleTrainVoice = "male-train-voice";
const maleTrainSets: ReadonlySet<string> = new Set([
  "regional",
  "north",
  "ic2",
  "onboard",
  "rheinneckar",
  "hannover-notices",
  "hamburg-sbahn",
]);

export function isMaleTrainSet({ id }: Voice): boolean {
  return maleTrainSets.has(id);
}

const maleTrainClips = clips
  .filter(
    ({ voice, language }) =>
      voice !== null && isMaleTrainSet(voice) && language !== "en",
  )
  .sort((a, b) => a.text.localeCompare(b.text, "de"));

if (maleTrainClips.length > 0) {
  clipsByVoice.set(maleTrainVoice, maleTrainClips);
}

const countsByVoice = new Map(
  Array.from(clipsByVoice, ([voice, spoken]) => {
    const counts = new Map<Group, number>();
    for (const { group } of spoken) {
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }
    return [voice, counts];
  }),
);

const ownVoices = new Map(ownClips.map(({ voice }) => [voice?.id, voice]));

export const voices: readonly Voice[] = [
  ...ownVoices.values(),
  ...knownVoices.filter(({ id }) => clipsByVoice.has(id)),
].filter((voice) => voice !== null);

export const hasStationVoice = clips.some(
  ({ key, voice }) => voice === null && key !== frenchGong,
);

export const hasRecordings = hasStationVoice || voices.length > 0;

export const firstVoice: string | null = hasStationVoice
  ? null
  : (voices[0]?.id ?? null);

function hasMainClips(language: Language, folder: string): boolean {
  return clips.some(
    (clip) =>
      clip.voice === null &&
      clip.language === language &&
      clip.folder === folder,
  );
}

export const sentenceLanguages: readonly Language[] = languages.filter(
  (language) =>
    hasMainClips(language, phraseFolder) && hasMainClips(language, shortNames),
);

export function spokenLanguage(wanted: Language): Language {
  return sentenceLanguages.includes(wanted) ? wanted : "dt";
}

export const canAnnounce = sentenceLanguages.includes("dt");

export const canBeRandom = canAnnounce || voices.length > 0;

function canBeGermanInstead({ voice, group, language }: Clip): boolean {
  return voice === null && group === "stations" && language !== "dt";
}

export const shownLanguages: readonly Language[] = languages.filter(
  (language) =>
    clips.some(
      (clip) => clip.language === language && !canBeGermanInstead(clip),
    ),
);

export const firstLanguage: Language = shownLanguages[0] ?? "dt";

export function groupsOf(voice: string | null): readonly Group[] {
  return groups.filter((group) => countsByVoice.get(voice)?.has(group));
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
  return found === null || byKey.has(key);
}

export function clipAt(
  language: Language,
  folder: string,
  file: string,
): Clip | null {
  return clipWith(clipKey(language, folder, file));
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
