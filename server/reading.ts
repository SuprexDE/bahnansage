import type { LiveStop, LiveTime, LiveTrain } from "../shared/liveTrains.ts";

const longestText = 200;
const mostTrains = 60;
const mostStops = 100;
const mostReasons = 10;

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function listOf(value: unknown, most: number): unknown[] {
  return Array.isArray(value) ? value.slice(0, most) : [];
}

function textOf(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).slice(0, longestText)
    : "";
}

function textsOf(value: unknown, most: number): string[] {
  return listOf(value, most)
    .map(textOf)
    .filter((text) => text !== "");
}

function platformOf(value: unknown): string | null {
  const text = textOf(value);
  return text === "" ? null : text;
}

function isSet(value: unknown): boolean {
  return value === true || (typeof value === "number" && value !== 0);
}

function timeOf(scheduled: unknown, delay: unknown): LiveTime | null {
  return typeof scheduled === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(scheduled)
    ? {
        scheduled,
        delay_minutes: Number.isInteger(delay) ? Number(delay) : null,
      }
    : null;
}

function stopOf(value: unknown): LiveStop[] {
  return isFields(value) && typeof value.name === "string"
    ? [{ name: textOf(value.name), is_cancelled: isSet(value.isCancelled) }]
    : [];
}

function reasonsOf(messages: unknown): string[] {
  const delays = isFields(messages) ? listOf(messages.delay, mostReasons) : [];
  return delays.flatMap((message) =>
    isFields(message) && typeof message.text === "string"
      ? [textOf(message.text)]
      : [],
  );
}

function trainOf(value: unknown): LiveTrain[] {
  if (
    !isFields(value) ||
    typeof value.train !== "string" ||
    typeof value.destination !== "string"
  ) {
    return [];
  }
  return [
    {
      name: textOf(value.train),
      number: textOf(value.trainNumber),
      destination: textOf(value.destination),
      via: textsOf(value.via, mostStops),
      stops: listOf(value.route, mostStops).flatMap(stopOf),
      arrival: timeOf(value.scheduledArrival, value.delayArrival),
      departure: timeOf(value.scheduledDeparture, value.delayDeparture),
      scheduled_platform: platformOf(value.scheduledPlatform),
      platform: platformOf(value.platform),
      is_cancelled: isSet(value.isCancelled),
      reasons: reasonsOf(value.messages),
    },
  ];
}

export function trainsIn(body: string): LiveTrain[] {
  const board: unknown = JSON.parse(body);
  if (!isFields(board) || !Array.isArray(board.departures)) {
    throw new Error("the board has no departures");
  }
  return listOf(board.departures, mostTrains).flatMap(trainOf);
}
