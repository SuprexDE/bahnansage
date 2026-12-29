import { clips, findClips, folded, shortNames, type Clip } from "../catalogue";

const germanStation = /^80\d{5}$/;
const mostFound = 8;

export const nearestStation = "8002548";

function isGermanStation({ file }: Clip): boolean {
  return germanStation.test(file);
}

export function findSpokenStations(text: string): Clip[] {
  return findClips({ text, language: "dt", group: "stations" }).filter(
    ({ folder }) => folder === shortNames,
  );
}

export function findStations(text: string): Clip[] {
  return findSpokenStations(text).filter(isGermanStation).slice(0, mostFound);
}

export function nameOfStation({ official, text }: Clip): string {
  return official === "" ? text : official;
}

function collectFiles(): Map<string, string> {
  const files = new Map<string, string>();
  const stations = clips.filter(
    ({ language, folder }) => language === "dt" && folder === shortNames,
  );
  for (const name of ["official", "text"] as const) {
    for (const station of stations) {
      const key = folded(station[name]);
      if (key !== "" && !files.has(key)) {
        files.set(key, station.file);
      }
    }
  }
  return files;
}

let filesByName: Map<string, string> | null = null;

export function stationFileOf(name: string): string | null {
  filesByName ??= collectFiles();
  const bare = name.replace(/\s*\([^)]*\)\s*$/, "");
  for (const candidate of [name, `${name} Hbf`, bare, `${bare} Hbf`]) {
    const file = filesByName.get(folded(candidate));
    if (file !== undefined) {
      return file;
    }
  }
  return null;
}
