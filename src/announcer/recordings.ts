import { largestRecording } from "../../shared/recordings";
import type { RecordingSet } from "./catalogue";

const loadsAtOnce = 6;
const timeoutMs = 20_000;
const readAgainAfterMs = 1500;
const address = (import.meta.env.VITE_RECORDINGS_URL ?? "/recordings").replace(
  /\/+$/,
  "",
);

export type LoadProblem = "offline" | "missing" | "unreadable";

export class RecordingError extends Error {
  readonly problem: LoadProblem;

  constructor(problem: LoadProblem) {
    super(problem);
    this.name = "RecordingError";
    this.problem = problem;
  }
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function addressOf(folder: string, path: string): string {
  const parts = `${folder}/${path}`.split("/").map(encodeURIComponent);
  return `${address}/${parts.join("/")}`;
}

function isPage(response: Response): boolean {
  return response.headers.get("Content-Type")?.startsWith("text/html") ?? false;
}

export class Recordings {
  readonly #folder: string;
  readonly #closing = new AbortController();
  readonly #queue: (() => void)[] = [];
  #loads = 0;

  constructor({ folder }: RecordingSet) {
    this.#folder = folder;
  }

  close(): void {
    this.#closing.abort();
  }

  async load(paths: readonly string[]): Promise<ArrayBuffer> {
    for (const path of paths) {
      const answer = await this.#read(path);
      if (answer !== "missing") {
        return answer;
      }
    }
    throw new RecordingError("missing");
  }

  async #read(path: string): Promise<ArrayBuffer | "missing"> {
    const first = await this.#fetchFile(path);
    if (first !== "offline") {
      return first;
    }
    await pause(readAgainAfterMs);
    const second = await this.#fetchFile(path);
    if (second === "offline") {
      throw new RecordingError("offline");
    }
    return second;
  }

  async #fetchFile(path: string): Promise<ArrayBuffer | "missing" | "offline"> {
    await this.#takeSlot();
    try {
      const response = await fetch(addressOf(this.#folder, path), {
        signal: AbortSignal.any([
          this.#closing.signal,
          AbortSignal.timeout(timeoutMs),
        ]),
      });
      const size = Number(response.headers.get("Content-Length"));
      if (response.ok && !isPage(response) && size <= largestRecording) {
        const bytes = await response.arrayBuffer();
        return bytes.byteLength === 0 ? "missing" : bytes;
      }
      await response.body?.cancel();
      return response.ok || response.status === 404 ? "missing" : "offline";
    } catch {
      return "offline";
    } finally {
      this.#freeSlot();
    }
  }

  async #takeSlot(): Promise<void> {
    if (this.#loads < loadsAtOnce) {
      this.#loads += 1;
      return;
    }
    await new Promise<void>((resolve) => {
      this.#queue.push(resolve);
    });
  }

  #freeSlot(): void {
    const next = this.#queue.shift();
    if (next === undefined) {
      this.#loads -= 1;
    } else {
      next();
    }
  }
}
