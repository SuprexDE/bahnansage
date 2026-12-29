import { stat } from "node:fs/promises";
import { join } from "node:path";
import { createServer } from "vite";

const atOnce = 200;
const mostListed = 20;
const root = process.argv[2] ?? "recordings";

async function hasContent(path: string): Promise<boolean> {
  try {
    return (await stat(join(root, path))).size > 0;
  } catch {
    return false;
  }
}

async function isAnyThere(paths: readonly string[]): Promise<boolean> {
  for (const path of paths) {
    if (await hasContent(path)) {
      return true;
    }
  }
  return false;
}

interface Clip {
  text: string;
  voice: { folder: string; name: string } | null;
}

interface Catalogue {
  clips: readonly Clip[];
  mainRecordings: { folder: string };
  pathsOf: (clip: Clip, tone: "hoch") => string[];
}

interface Scenes {
  stationSounds: { folder: string };
  beds: Record<string, { path: string }>;
  trains: Record<string, { path: string }>;
}

const vite = await createServer({
  appType: "custom",
  logLevel: "error",
  server: { middlewareMode: true, ws: false },
});
const { clips, mainRecordings, pathsOf } = (await vite.ssrLoadModule(
  "/src/announcer/catalogue.ts",
)) as Catalogue;
const { stationSounds, beds, trains } = (await vite.ssrLoadModule(
  "/src/announcer/acoustics/scenes.ts",
)) as Scenes;
await vite.close();

const wanted = [
  ...clips.map((clip) => {
    const { folder } = clip.voice ?? mainRecordings;
    return {
      name: clip.voice?.name ?? "Station announcements",
      paths: pathsOf(clip, "hoch").map((path) => `${folder}/${path}`),
    };
  }),
  ...[...Object.values(beds), ...Object.values(trains)].map(({ path }) => ({
    name: "Background sounds",
    paths: [`${stationSounds.folder}/${path}`],
  })),
].filter(({ paths }) => paths.length > 0);

const totals = new Map<string, { found: number; all: number }>();
const missing: string[] = [];
for (let start = 0; start < wanted.length; start += atOnce) {
  const part = wanted.slice(start, start + atOnce);
  const found = await Promise.all(part.map(({ paths }) => isAnyThere(paths)));
  part.forEach(({ name, paths }, index) => {
    const total = totals.get(name) ?? { found: 0, all: 0 };
    total.all += 1;
    if (found[index] === true) {
      total.found += 1;
    } else {
      missing.push(paths[0] ?? "");
    }
    totals.set(name, total);
  });
}

for (const [name, { found, all }] of totals) {
  console.log(`${name}: ${String(found)} of ${String(all)}`);
}
if (missing.length > 0) {
  console.log(`\n${String(missing.length)} missing, for example:`);
  missing.slice(0, mostListed).forEach((path) => {
    console.log(`  ${path}`);
  });
  process.exitCode = 1;
}
