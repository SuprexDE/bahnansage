import { useEffect } from "react";

export function useWakeLock(): void {
  useEffect(() => {
    if (!("wakeLock" in navigator)) {
      return undefined;
    }
    let hasLeft = false;
    let lock: WakeLockSentinel | null = null;
    const stayAwake = async () => {
      if (document.hidden) {
        return;
      }
      try {
        const granted = await navigator.wakeLock.request("screen");
        if (hasLeft) {
          await granted.release();
        } else {
          lock = granted;
        }
      } catch {
        lock = null;
      }
    };
    const onVisible = () => {
      void stayAwake();
    };
    onVisible();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      hasLeft = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, []);
}
