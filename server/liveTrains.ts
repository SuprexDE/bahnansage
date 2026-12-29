import type { LiveTrain, LiveTrainsAnswer } from "../shared/liveTrains.ts";
import { trainsIn } from "./reading.ts";
import { Turns } from "./turns.ts";

const freshForMs = 60_000;
const usableForMs = 10 * 60_000;
const longestWaitMs = 13_000;
const requestTimeoutMs = 12_000;
const usualPauseMs = 60_000;
const longestPauseMs = 60 * 60_000;
const largestBoard = 2 * 1024 * 1024;
const trainsPerBoard = "40";
const userAgent = "Mozilla/5.0 (compatible; station-board/1.0)";

interface Board {
  loadedAt: number;
  trains: LiveTrain[];
}

export function isGermanStation(station: number): boolean {
  return station >= 8_000_000 && station <= 8_099_999;
}

function pauseAskedFor(response: Response): number {
  const seconds = Number(response.headers.get("Retry-After"));
  return seconds > 0 ? Math.min(seconds * 1000, longestPauseMs) : usualPauseMs;
}

async function bodyOf(response: Response): Promise<string> {
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  const parts: AsyncIterable<Uint8Array> | null = response.body;
  if (parts === null) {
    return "";
  }
  for await (const part of parts) {
    size += part.byteLength;
    if (size > largestBoard) {
      throw new Error("the board is too large");
    }
    text += decoder.decode(part, { stream: true });
  }
  return text + decoder.decode();
}

export class LiveTrains {
  readonly #source: string;
  readonly #boards = new Map<number, Board>();
  readonly #turns = new Turns();
  #queue: Promise<void> = Promise.resolve();

  constructor(source: string) {
    this.#source = source.replace(/\/+$/, "");
  }

  async at(visitor: string, station: number): Promise<LiveTrainsAnswer | null> {
    const fresh = this.#known(station, freshForMs);
    if (fresh !== null) {
      return fresh;
    }
    const refreshed = this.#queue.then(() => this.#refresh(visitor, station));
    this.#queue = refreshed;
    const waiting = Promise.withResolvers<undefined>();
    const timer = setTimeout(() => {
      waiting.resolve(undefined);
    }, longestWaitMs);
    await Promise.race([refreshed, waiting.promise]);
    clearTimeout(timer);
    return this.#known(station, usableForMs);
  }

  async #refresh(visitor: string, station: number): Promise<void> {
    if (
      this.#known(station, freshForMs) !== null ||
      !this.#turns.take(visitor, station)
    ) {
      return;
    }
    try {
      const response = await fetch(
        `${this.#source}/${String(station)}.json?version=3&limit=${trainsPerBoard}`,
        {
          headers: { "User-Agent": userAgent },
          redirect: "manual",
          signal: AbortSignal.timeout(requestTimeoutMs),
        },
      );
      if (response.status === 403 || response.status === 429) {
        this.#turns.pause(pauseAskedFor(response));
      }
      if (response.status !== 200) {
        await response.body?.cancel();
        throw new Error(`the source answered ${String(response.status)}`);
      }
      this.#keep(station, trainsIn(await bodyOf(response)));
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown";
      console.warn(`live trains of ${String(station)} not loaded: ${reason}`);
    }
  }

  #keep(station: number, trains: LiveTrain[]): void {
    const now = Date.now();
    for (const [old, { loadedAt }] of this.#boards) {
      if (now - loadedAt >= usableForMs) {
        this.#boards.delete(old);
      }
    }
    this.#boards.set(station, { loadedAt: now, trains });
  }

  #known(station: number, longestMs: number): LiveTrainsAnswer | null {
    const board = this.#boards.get(station);
    const age = board === undefined ? Infinity : Date.now() - board.loadedAt;
    return board === undefined || age >= longestMs
      ? null
      : {
          station,
          seconds_old: Math.floor(age / 1000),
          trains: board.trains,
        };
  }
}
