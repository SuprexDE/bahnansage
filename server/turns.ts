const periodMs = 60_000;
const requestsPerPeriod = 9;
const requestsPerVisitor = 4;

interface Turn {
  at: number;
  visitor: string;
  station: number;
}

export class Turns {
  #recent: Turn[] = [];
  #pausedUntil = 0;

  take(visitor: string, station: number): boolean {
    const now = Date.now();
    this.#recent = this.#recent.filter(({ at }) => now - at < periodMs);
    const ofVisitor = this.#recent.filter((turn) => turn.visitor === visitor);
    const isAllowed =
      this.#pausedUntil <= now &&
      this.#recent.length < requestsPerPeriod &&
      ofVisitor.length < requestsPerVisitor &&
      this.#recent.every((turn) => turn.station !== station);
    if (isAllowed) {
      this.#recent.push({ at: now, visitor, station });
    }
    return isAllowed;
  }

  pause(ms: number): void {
    this.#pausedUntil = Date.now() + ms;
  }
}
