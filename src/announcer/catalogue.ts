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
import {
  isSpoken,
  matches,
  mistakesOf,
  rankOf,
  searchableOf,
  similarWords,
  wantedOf,
  type Searchable,
} from "./searching";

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

const trainSets: ReadonlySet<string> = new Set([
  "regional",
  "north",
  "ic2",
  "onboard",
  "rheinneckar",
  "hannover-notices",
  "hamburg-sbahn",
  "rhein-main-sbahn",
]);

const germanTrainVoice = {
  id: "male-train-voice",
  name: "Ingo Ruff (trains)",
  badge: "TRAIN",
};

const englishTrainVoice = {
  id: "english-train-voice",
  name: "Yvette Coetzee-Hannemann (trains)",
  badge: "TRAIN",
};

const trainVoices = [germanTrainVoice, englishTrainVoice];

const splitVoices = ["hamburg-anke", "hamburg-ingrid"];

function withSpeaker(clip: Clip): Clip {
  const { voice, language } = clip;
  if (voice === null || !trainSets.has(voice.id)) {
    return clip;
  }
  return {
    ...clip,
    voice: {
      ...voice,
      ...(language === "en" ? englishTrainVoice : germanTrainVoice),
    },
  };
}

export const clips: readonly Clip[] = [
  ...knownClips.filter(isRecorded).map(withSpeaker),
  ...ownClips,
];

function looksOf({ voice, group, language, text }: Clip): string {
  const words = text
    .toLowerCase()
    .split(/[\s.,:;!?'’"]+|(?<=\p{L})-(?=\p{L})/u);
  return [
    voice?.id,
    group,
    language,
    ...words.filter((word) => word !== ""),
  ].join(" ");
}

function withoutRepeated(spoken: readonly Clip[]): Clip[] {
  const shown = new Map<string, Clip>();
  for (const clip of spoken) {
    const looks = looksOf(clip);
    const known = shown.get(looks);
    if (known === undefined || (clip.hasTones && !known.hasTones)) {
      shown.set(looks, clip);
    }
  }
  return [...shown.values()];
}

const clipsByVoice = Map.groupBy(clips, ({ voice }) => voice?.id ?? null);

for (const { id } of trainVoices) {
  clipsByVoice.set(
    id,
    withoutRepeated(clipsByVoice.get(id) ?? []).sort((a, b) =>
      a.text.localeCompare(b.text, "de"),
    ),
  );
}

for (const id of splitVoices) {
  clipsByVoice.set(id, withoutRepeated(clipsByVoice.get(id) ?? []));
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

const voicesById = new Map(clips.map(({ voice }) => [voice?.id, voice]));

export const voices: readonly Voice[] = [
  ...new Set([
    ...ownClips.map(({ voice }) => voice?.id),
    ...trainVoices.map(({ id }) => id),
    ...knownVoices.map(({ id }) => id),
  ]),
]
  .map((id) => voicesById.get(id) ?? null)
  .filter((voice) => voice !== null);

export const hasStationVoice = clips.some(
  ({ key, voice }) => voice === null && key !== frenchGong,
);

export const hasRecordings = hasStationVoice || voices.length > 0;

export const firstVoice: string | null = hasStationVoice
  ? null
  : (voices[0]?.id ?? null);

export function stationVoiceName(language: Language): string {
  return language === "dt"
    ? "Alisa Palmer (stations)"
    : "Station announcements";
}

function speaks({ id }: Voice, language: Language): boolean {
  const spoken = clipsByVoice.get(id) ?? [];
  return (
    spoken.some((clip) => clip.language === language) ||
    spoken.every((clip) => clip.language === null)
  );
}

function countIn({ id }: Voice, language: Language): number {
  const spoken = clipsByVoice.get(id) ?? [];
  return spoken.filter((clip) => isFor(clip, language)).length;
}

function largestFirst(language: Language): readonly Voice[] {
  return voices
    .filter((voice) => speaks(voice, language))
    .map((voice) => ({ voice, count: countIn(voice, language) }))
    .sort((a, b) => b.count - a.count)
    .map(({ voice }) => voice);
}

const voicesByLanguage = new Map(
  languages.map((language) => [language, largestFirst(language)]),
);

export function voicesIn(language: Language): readonly Voice[] {
  return voicesByLanguage.get(language) ?? [];
}

export function voiceIn(
  language: Language,
  chosen: string | null,
): string | null {
  const offered = voicesIn(language);
  if (chosen === null || offered.some(({ id }) => id === chosen)) {
    return chosen;
  }
  return hasStationVoice ? null : (offered[0]?.id ?? chosen);
}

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

interface Entry extends Searchable {
  clip: Clip;
}

const entriesByVoice = new Map<string | null, readonly Entry[]>();

function entriesOf(voice: string | null): readonly Entry[] {
  const known = entriesByVoice.get(voice);
  if (known !== undefined) {
    return known;
  }
  const made = (clipsByVoice.get(voice) ?? []).map((clip) => ({
    clip,
    ...searchableOf(
      folded(clip.text),
      folded(clip.official),
      folded(clip.code),
    ),
  }));
  entriesByVoice.set(voice, made);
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

type Wish = Omit<ClipFilter, "voice">;

function offeredFor(
  entries: readonly Entry[],
  { language, group }: Wish,
): Entry[] {
  return entries.filter(
    ({ clip }) =>
      (group === null || clip.group === group) &&
      (language === null || isFor(clip, language)),
  );
}

function sorted(
  ranked: readonly { entry: Entry; rank: number }[],
  text: string,
): Clip[] {
  const typed = text.trim().toLowerCase();
  const asTyped = new Set(
    ranked
      .map(({ entry }) => entry)
      .filter(({ clip }) => clip.text.toLowerCase().startsWith(typed)),
  );
  const spellingOf = (entry: Entry) => (asTyped.has(entry) ? 0 : 1);
  const lengthOf = ({ texts }: Entry) => texts[0]?.length ?? 0;
  return ranked
    .toSorted(
      (a, b) =>
        a.rank - b.rank ||
        spellingOf(a.entry) - spellingOf(b.entry) ||
        lengthOf(a.entry) - lengthOf(b.entry) ||
        a.entry.clip.text.localeCompare(b.entry.clip.text, "de"),
    )
    .map(({ entry }) => entry.clip);
}

function matching(entries: readonly Entry[], wish: Wish): Clip[] {
  const offered = offeredFor(entries, wish);
  const text = folded(wish.text);
  if (text === "") {
    return offered.map(({ clip }) => clip);
  }
  const wanted = wantedOf(text);
  const found = offered.filter((entry) => matches(entry, wanted));
  const areCodesFirst =
    wish.group !== null || !found.some((entry) => isSpoken(entry, wanted));
  return sorted(
    found.map((entry) => ({
      entry,
      rank: rankOf(entry, wanted, areCodesFirst),
    })),
    wish.text,
  );
}

function similar(entries: readonly Entry[], wish: Wish): Clip[] {
  const text = folded(wish.text);
  if (text === "") {
    return [];
  }
  const offered = offeredFor(entries, wish);
  const vocabulary = new Set(offered.flatMap(({ names }) => names.split(" ")));
  const wanted = similarWords(wantedOf(text), vocabulary);
  const found = offered
    .map((entry) => ({ entry, rank: mistakesOf(entry.names, wanted) }))
    .filter(({ rank }) => rank !== Infinity);
  const fewest = found.reduce(
    (least, { rank }) => Math.min(least, rank),
    Infinity,
  );
  const nearest = found.filter(({ rank }) => rank === fewest);
  return sorted(
    nearest.map(({ entry }) => {
      const isInText = entry.texts.some(
        (own) => mistakesOf(` ${own}`, wanted) === fewest,
      );
      return { entry, rank: isInText ? 0 : 1 };
    }),
    wish.text,
  );
}

export function findClips({ voice = null, ...wish }: ClipFilter): Clip[] {
  const entries = entriesOf(voice);
  const found = matching(entries, wish);
  return found.length > 0 ? found : similar(entries, wish);
}

function entriesOfAllVoices(language: Language): Entry[] {
  const offered = [null, ...voicesIn(language).map(({ id }) => id)];
  return offered.flatMap(entriesOf);
}

export function findInAllVoices(text: string, language: Language): Clip[] {
  const wish = { text, language, group: null };
  return withoutRepeated(matching(entriesOfAllVoices(language), wish));
}

export function findSimilar(text: string, language: Language): Clip[] {
  const wish = { text, language, group: null };
  return withoutRepeated(similar(entriesOfAllVoices(language), wish));
}
