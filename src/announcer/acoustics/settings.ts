import { isRecord, parsed, stored } from "../storage";

export const places = ["platform", "hall", "underground", "recording"] as const;
export type Place = (typeof places)[number];

export type NoisyPlace = Exclude<Place, "recording">;

export const faults = [
  "overloaded",
  "broken",
  "plug",
  "megaphone",
  "hanging",
] as const;
export type Fault = (typeof faults)[number];

export const loudspeakers = ["working", ...faults] as const;
export type Loudspeaker = (typeof loudspeakers)[number];

export interface SoundSettings {
  place: Place;
  loudspeaker: Loudspeaker;
  hasBackground: boolean;
}

export function roomOf({ place, loudspeaker }: SoundSettings): Place {
  return loudspeaker === "megaphone" ? "recording" : place;
}

export function noisyPlaceOf({
  place,
  hasBackground,
}: SoundSettings): NoisyPlace | null {
  return hasBackground && place !== "recording" ? place : null;
}

export const placeNames: Record<Place, string> = {
  platform: "Open platform",
  hall: "Station hall",
  underground: "Underground station",
  recording: "Plain recording",
};

export const loudspeakerNames: Record<Loudspeaker, string> = {
  working: "Loudspeaker works",
  overloaded: "Microphone too loud",
  broken: "Loudspeaker half broken",
  plug: "Loose headphone plug",
  megaphone: "Megaphone",
  hanging: "Computer hangs",
};

const settingsKey = "announcer.sound";

const usualSettings: SoundSettings = {
  place: "platform",
  loudspeaker: "working",
  hasBackground: true,
};

export function loadSoundSettings(): SoundSettings {
  const saved = parsed(settingsKey);
  if (!isRecord(saved)) {
    return usualSettings;
  }
  const { place, loudspeaker, hasBackground } = saved;
  return {
    place: places.find((known) => known === place) ?? usualSettings.place,
    loudspeaker:
      loudspeakers.find((known) => known === loudspeaker) ??
      usualSettings.loudspeaker,
    hasBackground:
      typeof hasBackground === "boolean"
        ? hasBackground
        : usualSettings.hasBackground,
  };
}

export function keepSoundSettings(settings: SoundSettings): void {
  stored(settingsKey, settings);
}
