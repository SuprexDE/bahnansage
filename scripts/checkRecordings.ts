import { existsSync } from "node:fs";
import { join } from "node:path";
import { ownVoicesIn } from "../server/ownVoices.ts";
import { knownSetsIn } from "../server/recordings.ts";
import {
  backgroundFiles,
  backgroundFolder,
} from "../src/announcer/acoustics/backgroundFiles.ts";
import { mainRecordings, pathsOf } from "../src/announcer/knownClips.ts";

const mostListed = 20;
const root = process.argv[2] ?? process.env.RECORDINGS_DIR ?? "recordings";

if (!existsSync(root)) {
  console.error(`There is no folder ${root}.`);
  process.exit(1);
}

const sets = await knownSetsIn(root);
const { voices, problems } = await ownVoicesIn(root);
const incomplete: string[] = [];

console.log("Your own voices:");
for (const { name, clips } of voices) {
  console.log(`  ${name}: ${String(clips.length)}`);
}
if (voices.length === 0) {
  console.log("  none");
}

console.log("\nKnown sets:");
for (const { name, there, missing } of sets) {
  const all = there.length + missing.length;
  console.log(`  ${name}: ${String(there.length)} of ${String(all)}`);
  if (there.length > 0) {
    incomplete.push(
      ...missing.map((clip) => {
        const { folder } = clip.voice ?? mainRecordings;
        return `${folder}/${pathsOf(clip, "hoch")[0] ?? ""}`;
      }),
    );
  }
}

const sounds = Object.values(backgroundFiles);
const heard = sounds.filter((file) =>
  existsSync(join(root, backgroundFolder, file)),
);
console.log(
  `  Background sounds: ${String(heard.length)} of ${String(sounds.length)}`,
);

function list(title: string, lines: readonly string[]): void {
  if (lines.length === 0) {
    return;
  }
  console.log(`\n${title} (${String(lines.length)}):`);
  lines.slice(0, mostListed).forEach((line) => {
    console.log(`  ${line}`);
  });
}

list("Not used", problems);
list("Missing in sets that are there", incomplete);
