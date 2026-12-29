import { constants, existsSync } from "node:fs";
import { access, readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  largestRecording,
  longestClipKey,
  ownFolder,
  type OwnClip,
  type OwnVoice,
} from "../shared/recordings.ts";
import { groups } from "../src/announcer/knownClips.ts";
import { filesBelow, subfoldersOf } from "./folders.ts";

const textFile = "texts.txt";
const largestTextFile = 1024 * 1024;
const longestText = 300;
const mostClips = 10_000;
const checkedAtOnce = 50;
const audio = /\.(wav|mp3|ogg|oga|opus|m4a|aac|flac)$/i;

export interface OwnVoices {
  voices: OwnVoice[];
  problems: string[];
}

function shortened(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, longestText);
}

function textOfName(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1).replace(audio, "");
  return shortened(name.replaceAll("_", " ")) || name;
}

function groupOf(path: string): string {
  const folder = path.includes("/") ? path.split("/", 1)[0] : undefined;
  return (
    groups.find((group) => group === folder?.trim().toLowerCase()) ?? "phrases"
  );
}

async function textsIn(folder: string): Promise<ReadonlyMap<string, string>> {
  const path = join(folder, textFile);
  try {
    if ((await stat(path)).size > largestTextFile) {
      return new Map();
    }
    const lines = (await readFile(path, "utf8"))
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/);
    return new Map(
      lines.flatMap((line): [string, string][] => {
        const at = line.indexOf("=");
        const file = line.slice(0, Math.max(0, at)).trim().normalize("NFC");
        const text = shortened(line.slice(at + 1));
        return file === "" || text === "" ? [] : [[file, text]];
      }),
    );
  } catch {
    return new Map();
  }
}

async function problemOf(path: string, key: string): Promise<string | null> {
  if (key.length > longestClipKey) {
    return `the path is longer than ${String(longestClipKey)} characters`;
  }
  try {
    const { size } = await stat(path);
    if (size === 0) {
      return "the file is empty";
    }
    if (size > largestRecording) {
      return `larger than ${String(largestRecording / 1024 / 1024)} MB`;
    }
    await access(path, constants.R_OK);
    return null;
  } catch {
    return "the file cannot be read";
  }
}

async function voiceIn(root: string, name: string, most: number) {
  const folder = `${ownFolder}/${name}`;
  const texts = await textsIn(join(root, folder));
  const files = await filesBelow(join(root, folder));
  const recordings = files.filter((file) => audio.test(file)).sort();
  const clips: OwnClip[] = [];
  const problems: string[] = [];
  const checked = recordings.slice(0, most);
  for (let start = 0; start < checked.length; start += checkedAtOnce) {
    const part = checked.slice(start, start + checkedAtOnce);
    const found = await Promise.all(
      part.map((path) =>
        problemOf(join(root, folder, path), `${folder}/${path}`),
      ),
    );
    part.forEach((path, index) => {
      const problem = found[index] ?? null;
      if (problem !== null) {
        problems.push(`${folder}/${path}: ${problem}`);
        return;
      }
      const text = texts.get(path.normalize("NFC")) ?? textOfName(path);
      clips.push({ path, group: groupOf(path), text });
    });
  }
  if (recordings.length > most) {
    problems.push(
      `${folder}: only ${String(mostClips)} recordings of your own are used`,
    );
  }
  clips.sort((a, b) => a.text.localeCompare(b.text, "de", { numeric: true }));
  return { voice: { name: shortened(name), folder, clips }, problems };
}

async function looseFiles(folder: string): Promise<string[]> {
  const names = await readdir(folder);
  return names
    .filter((name) => audio.test(name) && !name.startsWith("."))
    .map(
      (name) =>
        `${ownFolder}/${name}: put it into a folder, the folder is the voice`,
    );
}

export async function ownVoicesIn(root: string): Promise<OwnVoices> {
  const own = join(root, ownFolder);
  if (!existsSync(own)) {
    return { voices: [], problems: [] };
  }
  const voices: OwnVoice[] = [];
  const problems: string[] = [];
  let left = mostClips;
  try {
    const names = await subfoldersOf(own);
    problems.push(...(await looseFiles(own)));
    for (const name of names.sort((a, b) => a.localeCompare(b, "de"))) {
      const read = await voiceIn(root, name, left).catch(() => null);
      if (read === null) {
        problems.push(`${ownFolder}/${name}: the folder cannot be read`);
        continue;
      }
      problems.push(...read.problems);
      left -= read.voice.clips.length;
      if (read.voice.clips.length > 0) {
        voices.push(read.voice);
      }
    }
  } catch {
    problems.push(`${ownFolder}: the folder cannot be read`);
  }
  return { voices, problems };
}
