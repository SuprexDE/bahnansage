import type { LiveStop, LiveTime, LiveTrain } from "../../../shared/liveTrains";
import { folded } from "../catalogue";

const longDistance = /^(ICE|IC|EC|ECE|FLX|NJ|EN|RJ|RJX|TGV|EST|THA|ES)( |$)/;
const minutesPerDay = 24 * 60;
const mentionedDelay = 5;
const announcedBeforeMinutes = 1;
const departureBeforeMinutes = 2;
const newsAheadMinutes = 30;

export type Announced =
  "arriving" | "cancelled" | "platform" | "delay" | "information";

const berlinTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Berlin",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function minuteOf(clock: string): number {
  const [hour = 0, minute = 0, second = 0] = clock.split(":").map(Number);
  return hour * 60 + minute + second / 60;
}

export function berlinMinute(now: Date): number {
  return minuteOf(berlinTime.format(now));
}

export function timeAt(train: LiveTrain): LiveTime | null {
  return train.departure ?? train.arrival;
}

export function delayOf(train: LiveTrain): number {
  return Math.max(0, timeAt(train)?.delay_minutes ?? 0);
}

function isLate(train: LiveTrain): boolean {
  return delayOf(train) >= mentionedDelay;
}

export function hasChangedPlatform(train: LiveTrain): boolean {
  return (
    train.platform !== null &&
    train.scheduled_platform !== null &&
    train.platform !== train.scheduled_platform
  );
}

export function cityLineOf(name: string): string | null {
  return /^\S+ (S\d+)$/.exec(name)?.[1] ?? null;
}

export function shortNameOf(train: LiveTrain): string {
  const name = train.name.trim();
  return isLongDistance(train) && !/\d/.test(name)
    ? `${name} ${train.number}`.trim()
    : (/^\S+ ([A-Z]+\d+)$/i.exec(name)?.[1] ?? name);
}

export function isLongDistance({ name }: LiveTrain): boolean {
  return longDistance.test(name);
}

function isCityTrain({ name }: LiveTrain): boolean {
  return cityLineOf(name) !== null;
}

function minutesUntilTime(time: LiveTime | null, now: number): number {
  if (time === null) {
    return Number.POSITIVE_INFINITY;
  }
  const expected = minuteOf(time.scheduled) + (time.delay_minutes ?? 0);
  const half = minutesPerDay / 2;
  const shifted = (expected - now + half) % minutesPerDay;
  return ((shifted + minutesPerDay) % minutesPerDay) - half;
}

function minutesUntil(train: LiveTrain, now: number): number {
  return minutesUntilTime(train.arrival ?? train.departure, now);
}

export function minutesUntilDeparture(train: LiveTrain, now: number): number {
  return minutesUntilTime(train.departure, now);
}

export function keyOf(train: LiveTrain): string {
  const time = train.arrival ?? train.departure;
  return [train.name, train.number, time?.scheduled ?? ""].join(" ");
}

export function comingStops(
  { stops }: LiveTrain,
  stationName: string,
): LiveStop[] {
  const own = folded(stationName);
  const at = stops.findIndex(({ name }) => folded(name).startsWith(own));
  return stops.slice(at + 1);
}

export function skippedStops(
  train: LiveTrain,
  stationName: string,
): LiveStop[] {
  return comingStops(train, stationName).filter(
    ({ is_cancelled }) => is_cancelled,
  );
}

export function shownTrains(
  trains: readonly LiveTrain[],
  now: number,
  withCityTrains: boolean,
): LiveTrain[] {
  return trains
    .filter((train) => withCityTrains || !isCityTrain(train))
    .map((train) => ({ train, until: minutesUntil(train, now) }))
    .filter(({ until }) => until > -1.5)
    .sort((a, b) => a.until - b.until)
    .map(({ train }) => train);
}

function minutesUntilDue(train: LiveTrain, now: number): number {
  const before =
    train.arrival === null ? departureBeforeMinutes : announcedBeforeMinutes;
  return minutesUntil(train, now) - before;
}

function isDue(train: LiveTrain, now: number): boolean {
  return minutesUntilDue(train, now) <= 0 && minutesUntil(train, now) > -0.5;
}

export function waitingFor(
  trains: readonly LiveTrain[],
  now: number,
): string | null {
  const [next] = trains
    .filter(({ is_cancelled }) => !is_cancelled)
    .map((train) => ({ train, minutes: minutesUntilDue(train, now) }))
    .filter(({ minutes }) => minutes > 0)
    .sort((a, b) => a.minutes - b.minutes);
  if (next === undefined) {
    return null;
  }
  const { train, minutes } = next;
  const origin = train.stops[0]?.name ?? "elsewhere";
  const way =
    train.departure === null ? `from ${origin}` : `to ${train.destination}`;
  return `Next announcement: ${shortNameOf(train)} ${way} in about ${String(Math.ceil(minutes))} min.`;
}

export function kindFor(train: LiveTrain, now: number): Announced {
  if (train.is_cancelled) {
    return "cancelled";
  }
  if (isDue(train, now)) {
    return "arriving";
  }
  if (hasChangedPlatform(train)) {
    return "platform";
  }
  return isLate(train) ? "delay" : "information";
}

export interface News {
  train: LiveTrain;
  kind: Announced;
}

interface Heard {
  isArriving: boolean;
  isCancelled: boolean;
  delay: number;
  platform: string | null;
}

export class Hearing {
  readonly #heard = new Map<string, Heard>();

  nextArrival(trains: readonly LiveTrain[], now: number): News | null {
    const due = trains.find(
      (train) =>
        !train.is_cancelled && isDue(train, now) && !this.#of(train).isArriving,
    );
    return due === undefined ? null : { train: due, kind: "arriving" };
  }

  nextNews(trains: readonly LiveTrain[], now: number): News | null {
    for (const train of trains) {
      const kind =
        minutesUntil(train, now) <= newsAheadMinutes
          ? this.#newsOf(train)
          : null;
      if (kind !== null) {
        return { train, kind };
      }
    }
    return null;
  }

  skipDue(trains: readonly LiveTrain[], now: number): void {
    for (const train of trains) {
      if (!train.is_cancelled && isDue(train, now)) {
        this.remember({ train, kind: "arriving" });
      }
    }
  }

  skipNews(trains: readonly LiveTrain[]): void {
    for (const train of trains) {
      let kind = this.#newsOf(train);
      while (kind !== null) {
        this.remember({ train, kind });
        kind = this.#newsOf(train);
      }
    }
  }

  remember({ train, kind }: News): void {
    const before = this.#of(train);
    this.#heard.set(keyOf(train), {
      isArriving: before.isArriving || kind === "arriving",
      isCancelled: train.is_cancelled,
      delay: kind === "delay" ? delayOf(train) : before.delay,
      platform: kind === "platform" ? train.platform : before.platform,
    });
  }

  #of(train: LiveTrain): Heard {
    return (
      this.#heard.get(keyOf(train)) ?? {
        isArriving: false,
        isCancelled: false,
        delay: 0,
        platform: train.scheduled_platform,
      }
    );
  }

  #newsOf(train: LiveTrain): Announced | null {
    const heard = this.#of(train);
    if (train.is_cancelled) {
      return heard.isCancelled ? null : "cancelled";
    }
    if (heard.isArriving) {
      return null;
    }
    if (hasChangedPlatform(train) && train.platform !== heard.platform) {
      return "platform";
    }
    const isNew = Math.abs(delayOf(train) - heard.delay) >= mentionedDelay;
    return isLate(train) && isNew ? "delay" : null;
  }
}
