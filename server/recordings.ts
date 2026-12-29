import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { FoundRecordings, FoundSet } from "../shared/recordings.ts";
import {
  frenchGong,
  knownClips,
  knownVoices,
  mainRecordings,
  pathsOf,
  type Clip,
} from "../src/announcer/knownClips.ts";
import { filesBelow } from "./folders.ts";
import { ownVoicesIn } from "./ownVoices.ts";

const freshForMs = 15_000;
const unusualLetters = /[^ -~]/;

export interface KnownSet {
  voice: string | null;
  name: string;
  there: string[];
  missing: Clip[];
}

const clipsByVoice = Map.groupBy(
  knownClips.filter(({ key }) => key !== frenchGong),
  ({ voice }) => voice?.id ?? null,
);

const sets = [
  { id: null, name: "Station announcements", ...mainRecordings },
  ...knownVoices,
];

export async function knownSetsIn(root: string): Promise<KnownSet[]> {
  await readdir(root);
  const files = new Map<string, ReadonlySet<string>>();
  for (const folder of new Set(sets.map((set) => set.folder))) {
    const found = await filesBelow(join(root, folder)).catch(() => []);
    files.set(folder, new Set(found));
  }
  return sets.map(({ id, name, folder }) => {
    const present = files.get(folder);
    const isThere = (path: string) =>
      present?.has(path) === true ||
      (unusualLetters.test(path) && existsSync(join(root, folder, path)));
    const there: string[] = [];
    const missing: Clip[] = [];
    for (const clip of clipsByVoice.get(id) ?? []) {
      if (pathsOf(clip, "hoch").some(isThere)) {
        there.push(clip.key);
      } else {
        missing.push(clip);
      }
    }
    return { voice: id, name, there, missing };
  });
}

function shortest({ voice, there, missing }: KnownSet): FoundSet {
  return missing.length <= there.length
    ? { voice, areThere: true, except: missing.map(({ key }) => key) }
    : { voice, areThere: false, except: there };
}

export class RecordingsFolder {
  readonly #root: string;
  #known: { readAt: number; json: string | null } | null = null;
  #reading: Promise<string | null> | null = null;
  #lastProblems = "";

  constructor(root: string) {
    this.#root = root;
  }

  async found(): Promise<string | null> {
    if (this.#known !== null && Date.now() - this.#known.readAt < freshForMs) {
      return this.#known.json;
    }
    this.#reading ??= this.#read().finally(() => {
      this.#reading = null;
    });
    return this.#reading;
  }

  async #read(): Promise<string | null> {
    const json = await this.#answer().catch(() => {
      this.#report([`${this.#root}: the folder cannot be read`]);
      return null;
    });
    this.#known = { readAt: Date.now(), json };
    return json;
  }

  async #answer(): Promise<string> {
    const known = await knownSetsIn(this.#root);
    const { voices, problems } = await ownVoicesIn(this.#root);
    this.#report(problems);
    const answer: FoundRecordings = {
      sets: known.map(shortest),
      own: voices,
    };
    return JSON.stringify(answer);
  }

  #report(problems: readonly string[]): void {
    const report = problems.join("\n");
    if (report !== this.#lastProblems) {
      this.#lastProblems = report;
      problems.forEach((problem) => {
        console.warn(`recording not used: ${problem}`);
      });
    }
  }
}
