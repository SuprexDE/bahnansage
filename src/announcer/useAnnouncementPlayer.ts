import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  keepSoundSettings,
  loadSoundSettings,
  type SoundSettings,
} from "./acoustics/settings";
import { AnnouncementPlayer } from "./player";
import { keepVolume, loadVolume } from "./storage";

export function useAnnouncementPlayer() {
  const [player] = useState(() => new AnnouncementPlayer());
  const state = useSyncExternalStore(player.subscribe, player.state);
  const [sound, setSound] = useState(loadSoundSettings);
  const [volume, setVolume] = useState(loadVolume);
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    player.setVolume(volume);
  }, [player, volume]);

  useEffect(() => {
    player.setSound(sound);
  }, [player, sound]);

  const changeVolume = (next: number) => {
    setVolume(next);
    keepVolume(next);
  };

  const changeSound = (next: SoundSettings) => {
    setSound(next);
    keepSoundSettings(next);
  };

  useEffect(() => {
    if (closing.current !== null) {
      clearTimeout(closing.current);
    }
    return () => {
      player.stop();
      closing.current = setTimeout(() => {
        player.close();
      });
    };
  }, [player]);

  return { player, state, sound, changeSound, volume, changeVolume };
}
