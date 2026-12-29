import { isRecord, parsed, stored } from "../storage";

export const places = ["platform", "hall", "underground", "recording"] as const;
export type Place = (typeof places)[number];

export type NoisyPlace = Exclude<Place, "recording">;

export interface SoundSettings {
  place: Place;
  hasBackground: boolean;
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

const settingsKey = "announcer.sound";

const usualSettings: SoundSettings = { place: "platform", hasBackground: true };

export function loadSoundSettings(): SoundSettings {
  const saved = parsed(settingsKey);
  if (!isRecord(saved)) {
    return usualSettings;
  }
  const { place, hasBackground } = saved;
  return {
    place: places.find((known) => known === place) ?? usualSettings.place,
    hasBackground:
      typeof hasBackground === "boolean"
        ? hasBackground
        : usualSettings.hasBackground,
  };
}

export function keepSoundSettings(settings: SoundSettings): void {
  stored(settingsKey, settings);
}
