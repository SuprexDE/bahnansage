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

function spellingsOf(name: string): string[] {
  const full = name
    .replace(/^Frankfurt(\(M\)| (?=Hbf))/, "Frankfurt (Main) ")
    .replace(/Str\.$/, "Straße")
    .replace(/ Gl\. ?[\d-]+$/, "");
  const bare = full.replace(/\s*\([^)]*\)\s*$/, "");
  const withoutKind = full.replace(/\s*\b(Hbf|Bf|st)$/, "");
  return [name, full, `${full} Hbf`, bare, `${bare} Hbf`, withoutKind];
}

export function stationFileOf(name: string): string | null {
  filesByName ??= collectFiles();
  for (const candidate of spellingsOf(name)) {
    const file = filesByName.get(folded(candidate));
    if (file !== undefined) {
      return file;
    }
  }
  return null;
}
