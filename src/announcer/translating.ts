import {
  clipAt,
  clips,
  folded,
  languages,
  noticeFolder,
  olderPhraseFolder,
  phraseFolder,
  shortNames,
  type Clip,
  type Language,
} from "./catalogue";
import {
  blockOf,
  clipOf,
  copyOf,
  wordBlock,
  type Block,
  type ClipBlock,
} from "./model";
import { numberFolder } from "./numbers";

const number = "number";
const station = "station";

interface Phrase extends Record<Language, readonly string[]> {
  sources: readonly Language[];
}

function same(dt: string, en: string, fr: string): Phrase {
  return phrase([dt], [en], [fr]);
}

function phrase(
  dt: readonly string[],
  en: readonly string[],
  fr: readonly string[],
  sources: readonly Language[] = languages,
): Phrase {
  return { dt, en, fr, sources };
}

const equivalentPhrases: readonly Phrase[] = [
  phrase(["016", number, "012"], ["023", number, "022"], ["006", number]),
  phrase(
    ["016", number, "034"],
    ["023", number],
    ["022", number],
    ["dt", "fr"],
  ),
  phrase(["045", station, "015"], ["030", station], ["013", station]),
  same("001", "008", "020"),
  same("002", "027", "021"),
  same("004", "004", "005"),
  same("005", "026", "007"),
  same("007", "024", "036"),
  same("010", "029", "027"),
  same("011", "009", "019"),
  phrase(["012"], ["022"], []),
  same("013", "025", "039"),
  same("014", "015", "030"),
  same("016", "023", "042"),
  same("017", "010", "014"),
  phrase(["018"], ["012"], ["028", "017"]),
  same("019", "044", "010"),
  phrase(["019"], ["044"], ["008"]),
  same("020", "037", "004"),
  same("021", "011", "029"),
  same("022", "038", "031"),
  same("023", "034", "035"),
  same("024", "001", "016"),
  same("025", "016", "026"),
  same("026", "040", "043"),
  phrase(["027"], ["040"], ["043"]),
  same("028", "017", "017"),
  phrase(["028"], ["017"], ["037"]),
  same("029", "018", "018"),
  phrase(["029"], ["018"], ["038"]),
  same("030", "020", "025"),
  same("031", "039", "011"),
  same("032", "031", "002"),
  same("033", "028", "040"),
  same("035", "035", "041"),
  same("036", "002", "024"),
  phrase(["037"], ["003"], ["024", "003"]),
  same("038", "013", "023"),
  same("039", "014", "003"),
  same("040", "006", "012"),
  phrase(["041"], ["007"], []),
  same("042", "036", "034"),
  same("043", "019", "032"),
  same("044", "021", "033"),
  same("046", "005", "009"),
  same("047", "041", "044"),
  same("048", "042", "045"),
  same("049", "043", "046"),
  same("050", "033", "015"),
  phrase(["003"], ["nza/006"], ["nza/006"]),
  phrase(["nza/006"], ["nza/006"], ["nza/006"]),
  phrase(["153"], ["023"], ["module/0342"], ["dt"]),
  phrase(
    ["155"],
    ["module/0006", "016", "023"],
    ["module/0014", "026", "module/0342"],
    ["dt"],
  ),
  phrase(
    ["module/0050"],
    ["module/0024", "module/0043"],
    ["module/0323", "module/0580"],
    ["dt"],
  ),
  same("159", "module/0006", "module/0014"),
  same("module/0310", "module/0389", "module/0084"),
  same("module/0356", "module/0336", "module/0382"),
  same("module/0431", "module/0431", "module/0344"),
  same("module/0011", "module/0029", "module/0011"),
  same("module/0330", "module/0313", "module/0324"),
  same("module/0071", "module/0056", "module/0071"),
];

function partsBySource(language: Language): readonly Phrase[] {
  return equivalentPhrases
    .filter(
      (entry) => entry.sources.includes(language) && entry[language].length > 0,
    )
    .sort((a, b) => b[language].length - a[language].length);
}

const bySource: Record<Language, readonly Phrase[]> = {
  dt: partsBySource("dt"),
  en: partsBySource("en"),
  fr: partsBySource("fr"),
};

let phraseFiles: Map<string, string> | null = null;

function textKey(language: Language, text: string): string {
  return `${language} ${folded(text)}`;
}

function phraseFileOfText(language: Language, text: string): string | null {
  phraseFiles ??= new Map(
    clips.flatMap((clip): [string, string][] =>
      clip.language !== null && clip.folder === phraseFolder
        ? [[textKey(clip.language, clip.text), clip.file]]
        : [],
    ),
  );
  return phraseFiles.get(textKey(language, text)) ?? null;
}

function phrasePartOf(clip: Clip, language: Language): string | null {
  if (clip.folder === phraseFolder) {
    return clip.file;
  }
  if (clip.folder === olderPhraseFolder) {
    return (
      phraseFileOfText(language, clip.text) ??
      `${olderPhraseFolder}/${clip.file}`
    );
  }
  return clip.folder === noticeFolder ? `${noticeFolder}/${clip.file}` : null;
}

function clipOfPart(language: Language, part: string): Clip | null {
  const [folder, file] = part.includes("/")
    ? part.split("/")
    : [phraseFolder, part];
  return clipAt(language, folder ?? "", file ?? "");
}

interface Found {
  captured: Block[];
  pauses: Block[];
  end: number;
}

function pausesAt(blocks: readonly Block[], from: number): Block[] {
  let end = from;
  while (blocks[end]?.kind === "pause") {
    end += 1;
  }
  return blocks.slice(from, end);
}

function matchAt(
  blocks: readonly Block[],
  from: number,
  parts: readonly string[],
  language: Language,
): Found | null {
  const captured: Block[] = [];
  const pauses: Block[] = [];
  let end = from;
  for (const part of parts) {
    const passed = pausesAt(blocks, end);
    end += passed.length;
    (part === station || part === number ? captured : pauses).push(...passed);
    const block = blocks[end];
    const clip = clipOf(block);
    if (block === undefined || clip?.language !== language) {
      return null;
    }
    if (part === station) {
      if (clip.group !== "stations") {
        return null;
      }
      captured.push(block);
      end += 1;
    } else if (part === number) {
      if (clip.folder !== numberFolder) {
        return null;
      }
      for (
        let next = blocks[end];
        next !== undefined &&
        (next.kind === "pause" || clipOf(next)?.folder === numberFolder);
        next = blocks[end]
      ) {
        captured.push(next);
        end += 1;
      }
    } else if (phrasePartOf(clip, language) === part) {
      end += 1;
    } else {
      return null;
    }
  }
  return { captured, pauses, end };
}

function switched(block: ClipBlock, clip: Clip, to: Language): Block {
  const found =
    clipAt(to, clip.folder, clip.file) ??
    (clip.group === "stations" ? clipAt(to, shortNames, clip.file) : null);
  return found === null ? wordBlock(clip.text) : blockOf(found, block.tone);
}

function translatedBlock(block: Block, to: Language): Block {
  const clip = clipOf(block);
  if (
    block.kind !== "clip" ||
    clip === null ||
    clip.language === null ||
    clip.language === to
  ) {
    return copyOf(block);
  }
  if (clip.folder === phraseFolder || clip.folder === olderPhraseFolder) {
    return wordBlock(clip.text);
  }
  return switched(block, clip, to);
}

function translatedPhrase(
  blocks: readonly Block[],
  from: number,
  to: Language,
): { blocks: Block[]; end: number } | null {
  const first = blocks[from];
  const clip = clipOf(first);
  const language = clip?.language;
  if (first?.kind !== "clip" || !language || language === to) {
    return null;
  }
  for (const entry of bySource[language]) {
    const found =
      entry[to].length > 0
        ? matchAt(blocks, from, entry[language], language)
        : null;
    if (found === null) {
      continue;
    }
    const result = entry[to].flatMap((part) => {
      if (part === number || part === station) {
        return found.captured.map((block) => translatedBlock(block, to));
      }
      const target = clipOfPart(to, part);
      return target === null ? [] : [blockOf(target, first.tone)];
    });
    return {
      blocks: [...result, ...found.pauses.map(copyOf)],
      end: found.end,
    };
  }
  return null;
}

export function translated(blocks: readonly Block[], to: Language): Block[] {
  const result: Block[] = [];
  let from = 0;
  for (let block = blocks[0]; block !== undefined; block = blocks[from]) {
    const found = translatedPhrase(blocks, from, to);
    if (found === null) {
      result.push(translatedBlock(block, to));
      from += 1;
    } else {
      result.push(...found.blocks);
      from = found.end;
    }
  }
  return result;
}
