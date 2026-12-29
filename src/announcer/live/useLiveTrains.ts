import { useEffect, useEffectEvent, useState } from "react";
import type { LiveTrain } from "../../../shared/liveTrains";
import { loadLiveTrains } from "./loadLiveTrains";

const refreshMs = 60_000;

interface Loaded {
  station: string;
  trains: readonly LiveTrain[] | null;
  loadedAt: number;
  error: string | null;
}

function nothingFor(station: string): Loaded {
  return { station, trains: null, loadedAt: 0, error: null };
}

export function useLiveTrains(station: string, isAwake: boolean): Loaded {
  const [loaded, setLoaded] = useState(() => nothingFor(station));
  const isNeeded = useEffectEvent(() => isAwake || !document.hidden);
  useEffect(() => {
    const leaving = new AbortController();
    const load = async () => {
      const result = await loadLiveTrains(Number(station), leaving.signal);
      if (leaving.signal.aborted) {
        return;
      }
      setLoaded((before) => {
        if (!result.ok) {
          const kept =
            before.station === station ? before : nothingFor(station);
          return { ...kept, error: result.error };
        }
        const { trains, seconds_old } = result.data;
        const loadedAt = Date.now() - seconds_old * 1000;
        return { station, trains, loadedAt, error: null };
      });
    };
    void load();
    const refreshing = setInterval(() => {
      if (isNeeded()) {
        void load();
      }
    }, refreshMs);
    return () => {
      clearInterval(refreshing);
      leaving.abort();
    };
  }, [station]);
  return loaded.station === station ? loaded : nothingFor(station);
}
