import { findClips, folded, type Clip, type Language } from "./catalogue";
import type { Random } from "./germanClips";
import { blockOf, type Block } from "./model";
import { pick } from "./random";
import { austrianRoutes, callsOnRoute } from "./templates/austria";

const austrianVoice = "oebb";
const nextStop =
  /^(unser )?nachste[r]? (halt|station)|^(our )?next (stop|station)/;
const exitSide = /^(ausstieg|exit) /;
const openingSound = /gong|jingle|logo/;
const noticeShare = 0.25;

interface Spoken {
  stations: Clip[];
  notices: Clip[];
  phrases: Clip[];
  gongs: Clip[];
}

function spokenBy(voice: string, language: Language): Spoken {
  const inGroup = (group: "stations" | "notices" | "phrases" | "gongs") =>
    findClips({ text: "", voice, language, group });
  return {
    stations: inGroup("stations"),
    notices: inGroup("notices"),
    phrases: inGroup("phrases"),
    gongs: inGroup("gongs"),
  };
}

function oneLike(
  clips: readonly Clip[],
  wanted: RegExp,
  random: Random,
): Clip[] {
  const found = clips.filter(({ text }) => wanted.test(folded(text)));
  return found.length === 0 ? [] : [pick(random, found)];
}

function austrianCall(random: Random): Clip[] {
  return austrianRoutes.length === 0
    ? []
    : [...pick(random, callsOnRoute(pick(random, austrianRoutes)))];
}

function stationCall(
  { stations, phrases }: Spoken,
  voice: string,
  random: Random,
): Clip[] {
  const austrian = voice === austrianVoice ? austrianCall(random) : [];
  return austrian.length > 0
    ? austrian
    : [
        ...oneLike(phrases, nextStop, random),
        pick(random, stations),
        ...oneLike(phrases, exitSide, random),
      ];
}

function announcementOf(spoken: Spoken, voice: string, random: Random): Clip[] {
  const { stations, notices, phrases } = spoken;
  const isNotice =
    notices.length > 0 && (stations.length === 0 || random() < noticeShare);
  if (isNotice) {
    return [pick(random, notices)];
  }
  return stations.length > 0
    ? stationCall(spoken, voice, random)
    : [pick(random, phrases)];
}

export interface OnBoard {
  language: Language;
  blocks: Block[];
}

export function randomOnBoard(
  voice: string,
  wanted: Language,
  random: Random = Math.random,
): OnBoard {
  const spokenIn = [...new Set<Language>([wanted, "dt", "en", "fr"])].map(
    (language) => ({ language, spoken: spokenBy(voice, language) }),
  );
  const chosen =
    spokenIn.find(
      ({ spoken }) => spoken.stations.length + spoken.notices.length > 0,
    ) ?? spokenIn.find(({ spoken }) => spoken.phrases.length > 0);
  if (chosen === undefined) {
    return { language: wanted, blocks: [] };
  }
  const { language, spoken } = chosen;
  const said = [
    ...oneLike(spoken.gongs, openingSound, random),
    ...announcementOf(spoken, voice, random),
  ];
  return { language, blocks: said.map((clip) => blockOf(clip)) };
}
