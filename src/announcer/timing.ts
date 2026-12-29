import { folded, type Clip } from "./catalogue";
import { clipOf, type Block } from "./model";

const insideSentence = 0.03;
const beforePart = 0.18;
const afterSentence = 0.45;
const afterGong = 0.55;
const audibleLevel = 0.012;

const sentenceBeginnings =
  /^(grund dafur|ich wiederhole|wir bitten|wir informieren|achtung|bitte|vorsicht|hinweis|sicherheitshinweis|berichtigung|ihre nachsten|die turen|dieser zug|information|i repeat|we apologise|please|caution|attention|your next|the doors|je repete|nous vous|priere|veuillez|vos prochaines|les portes|ceci est du|planmassige anschlusszuge|diese zugfahrt endet|die wagen der 1 klasse|we cannot guarantee|do not board|you will find|les correspondances|ce train termine|les voitures de premiere classe|montez dans|nachster halt|nachste station|umsteigmoglichkeit|fur ihre anschlusse|beachten sie|bedarfshalt|endstation|sehr geehrte)( |$)/;
const partBeginnings =
  /^(uber|via|abfahrt|ankunft|departure|arrival|scheduled|due to|depart|arrivee prevue|heute|fallt|voraussichtlich|today|delayed|has been|partira|ne circulera)( |$)/;

export interface Heard {
  block: Block;
  buffer: AudioBuffer;
}

export interface Timing {
  starts: number[];
  end: number;
}

function secondsOfSilence(buffer: AudioBuffer, isAtEnd: boolean): number {
  const samples = buffer.getChannelData(0);
  const isAudible = (sample: number) => Math.abs(sample) > audibleLevel;
  const at = isAtEnd
    ? samples.findLastIndex(isAudible)
    : samples.findIndex(isAudible);
  if (at === -1) {
    return 0;
  }
  return (isAtEnd ? samples.length - 1 - at : at) / buffer.sampleRate;
}

function endsSentence(clip: Clip | null): boolean {
  return (
    clip !== null && (clip.group === "notices" || /[.!?]$/.test(clip.text))
  );
}

function goesDownBefore(block: Block, next: Clip | null): boolean {
  const isPartOfNumber =
    next !== null && (next.group === "numbers" || next.group === "times");
  return block.kind === "clip" && block.tone === "tief" && !isPartOfNumber;
}

function wantedGap(before: Block, after: Block): number {
  const spoken = clipOf(before);
  if (spoken?.group === "gongs") {
    return afterGong;
  }
  const next = clipOf(after);
  const text = folded(next?.text ?? "");
  if (endsSentence(spoken) || sentenceBeginnings.test(text)) {
    return afterSentence;
  }
  const isInList = spoken?.group === "stations" && next?.group === "stations";
  return isInList || goesDownBefore(before, next) || partBeginnings.test(text)
    ? beforePart
    : insideSentence;
}

function gapBetween(before: Heard, after: Heard): number {
  const isPauseBeside =
    before.block.kind === "pause" || after.block.kind === "pause";
  if (isPauseBeside) {
    return 0;
  }
  const wanted = wantedGap(before.block, after.block);
  if (wanted === insideSentence) {
    return insideSentence;
  }
  const silence =
    secondsOfSilence(before.buffer, true) +
    secondsOfSilence(after.buffer, false);
  return Math.max(insideSentence, wanted - silence);
}

export function timingOf(heard: readonly Heard[]): Timing {
  let end = 0;
  const starts = heard.map((sound, index) => {
    const before = heard[index - 1];
    const gap = before === undefined ? 0 : gapBetween(before, sound);
    const start = end + gap;
    end = start + sound.buffer.duration;
    return start;
  });
  return { starts, end };
}
