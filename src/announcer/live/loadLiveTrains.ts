import type { LiveTrainsAnswer } from "../../../shared/liveTrains";

const timeoutMs = 20_000;
const unavailable = "live trains are not available at the moment";

type Loaded =
  { ok: true; data: LiveTrainsAnswer } | { ok: false; error: string };

export async function loadLiveTrains(
  station: number,
  leaving: AbortSignal,
): Promise<Loaded> {
  try {
    const response = await fetch(`/api/live-trains/${String(station)}`, {
      signal: AbortSignal.any([leaving, AbortSignal.timeout(timeoutMs)]),
    });
    if (!response.ok) {
      return { ok: false, error: unavailable };
    }
    return { ok: true, data: (await response.json()) as LiveTrainsAnswer };
  } catch {
    return { ok: false, error: unavailable };
  }
}
