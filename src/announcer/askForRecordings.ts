import type { FoundRecordings } from "../../shared/recordings";

const timeoutMs = 5000;

function isAnswer(value: unknown): value is FoundRecordings {
  return (
    typeof value === "object" &&
    value !== null &&
    "sets" in value &&
    Array.isArray(value.sets) &&
    "own" in value &&
    Array.isArray(value.own)
  );
}

export async function askForRecordings(): Promise<FoundRecordings | null> {
  if (import.meta.env.VITE_RECORDINGS_URL !== undefined) {
    return null;
  }
  try {
    const response = await fetch("/api/recordings", {
      signal: AbortSignal.timeout(timeoutMs),
    });
    const answer: unknown = response.ok ? await response.json() : null;
    return isAnswer(answer) ? answer : null;
  } catch {
    return null;
  }
}
