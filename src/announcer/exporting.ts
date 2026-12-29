import { clipWith, folded, frenchGong, type Group } from "./catalogue";
import type { Block } from "./model";
import {
  endBed,
  sceneEnd,
  startBed,
  startTrain,
  trainStart,
} from "./acoustics/background";
import { acousticsOf, limiterOf, secondsOfEcho } from "./acoustics/room";
import { beds, trainMoveOf, trains } from "./acoustics/scenes";
import { noisyPlaceOf, type SoundSettings } from "./acoustics/settings";
import { heardOf, type AnnouncementPlayer } from "./player";
import { frenchGongRate } from "./synthesis";
import { timingOf } from "./timing";
import { wavOf } from "./wav";

const stationVoiceRate = 16_000;
const longestName = 60;
const namingGroups: readonly Group[] = ["trains", "numbers", "stations"];

type SoundSource = Pick<AnnouncementPlayer, "soundOf" | "stationSound">;

export interface ExportedAnnouncement {
  file: Blob;
  missing: number;
}

export async function exportedWav(
  player: SoundSource,
  blocks: readonly Block[],
  sound: SoundSettings,
): Promise<ExportedAnnouncement | null> {
  const wanted = blocks.filter((block) => block.kind === "clip");
  const { place } = sound;
  const noisyPlace = noisyPlaceOf(sound);
  const move = noisyPlace === null ? null : trainMoveOf(blocks);
  const [heard, bed, train] = await Promise.all([
    heardOf(player, blocks),
    noisyPlace === null ? null : player.stationSound(beds[noisyPlace]),
    move === null ? null : player.stationSound(trains[move]),
  ]);
  const spoken = heard.filter(({ block }) => block.kind === "clip");
  if (spoken.length === 0) {
    return null;
  }
  const isPlain = place === "recording";
  const isStationVoice = wanted.every(
    ({ key }) => key !== frenchGong && clipWith(key)?.voice === null,
  );
  const rate = isPlain && isStationVoice ? stationVoiceRate : frenchGongRate;
  const { starts, end } = timingOf(heard);
  const heardMove = train === null ? null : move;
  const quiet = end + secondsOfEcho(place);
  const isSceneHeard = bed !== null || train !== null;
  const seconds = isSceneHeard
    ? Math.max(quiet, sceneEnd(end, heardMove))
    : quiet;
  const context = new OfflineAudioContext(
    isPlain ? 1 : 2,
    Math.ceil(seconds * rate),
    rate,
  );
  const acoustics = acousticsOf(context, place);
  const output = isPlain ? context.destination : limiterOf(context);
  if (output !== context.destination) {
    output.connect(context.destination);
  }
  acoustics.output.connect(output);
  if (bed !== null && noisyPlace !== null) {
    const playing = startBed(context, output, bed, noisyPlace, 0);
    endBed(playing, noisyPlace, seconds);
  }
  if (train !== null && heardMove !== null) {
    startTrain(context, output, train, heardMove, trainStart(end));
  }
  heard.forEach(({ buffer }, index) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(acoustics.input);
    source.start(starts[index] ?? 0);
  });
  const rendered = await context.startRendering();
  return {
    file: wavOf(
      Array.from({ length: rendered.numberOfChannels }, (_, channel) =>
        rendered.getChannelData(channel),
      ),
      rate,
    ),
    missing: wanted.length - spoken.length,
  };
}

function safe(text: string): string {
  const spelledOut = text
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue");
  return folded(spelledOut)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function shortened(name: string): string {
  if (name.length <= longestName) {
    return name;
  }
  const cut = name.slice(0, longestName + 1);
  const lastDash = cut.lastIndexOf("-");
  return cut.slice(0, lastDash > 0 ? lastDash : longestName);
}

export function fileNameFor(blocks: readonly Block[]): string {
  const named = blocks.filter((block) => block.kind !== "pause");
  const words = named.map((block) => {
    if (block.kind === "word") {
      return { text: block.word, isNaming: true };
    }
    const clip = clipWith(block.key);
    return {
      text: clip?.text ?? "",
      isNaming: clip !== null && namingGroups.includes(clip.group),
    };
  });
  const naming = words.filter(({ isNaming }) => isNaming);
  const chosen = naming.length > 0 ? naming : words;
  const name = shortened(safe(chosen.map(({ text }) => text).join(" ")));
  return name === "" ? "ansage.wav" : `ansage-${name}.wav`;
}
