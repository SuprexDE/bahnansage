import type { LiveStop, LiveTrain } from "../../../shared/liveTrains";
import { folded } from "../catalogue";
import { comingStops, isLongDistance } from "./trains";

const largestStations = new Set([
  "Basel SBB",
  "Berlin Hbf",
  "Bremen Hbf",
  "Dortmund Hbf",
  "Dresden Hbf",
  "Düsseldorf Hbf",
  "Essen Hbf",
  "Frankfurt(Main)Hbf",
  "Hamburg Hbf",
  "Hannover Hbf",
  "Karlsruhe Hbf",
  "Köln Hbf",
  "Leipzig Hbf",
  "Mannheim Hbf",
  "München Hbf",
  "Nürnberg Hbf",
  "Stuttgart Hbf",
]);

const largeStations = new Set([
  "Aachen Hbf",
  "Augsburg Hbf",
  "Bielefeld Hbf",
  "Bonn Hbf",
  "Braunschweig Hbf",
  "Duisburg Hbf",
  "Erfurt Hbf",
  "Freiburg(Breisgau) Hbf",
  "Göttingen",
  "Halle(Saale)Hbf",
  "Heidelberg Hbf",
  "Kaiserslautern Hbf",
  "Kassel-Wilhelmshöhe",
  "Kiel Hbf",
  "Koblenz Hbf",
  "Magdeburg Hbf",
  "Mainz Hbf",
  "Münster(Westf)Hbf",
  "Osnabrück Hbf",
  "Rostock Hbf",
  "Saarbrücken Hbf",
  "Schwerin Hbf",
  "Ulm Hbf",
  "Würzburg Hbf",
]);

function cityOf(name: string): string {
  return name.split(/[\s(-]/, 1)[0] ?? name;
}

function withoutKind(name: string): string {
  return folded(name.replace(/\([^)]*\)|\bHbf\b/g, " "));
}

function fullNameOf(via: string, stops: readonly LiveStop[]): string {
  const named = stops.find(
    ({ name }) => withoutKind(name) === withoutKind(via),
  );
  return named?.name ?? via;
}

export function fullVias(train: LiveTrain, stationName: string): string[] {
  const coming = comingStops(train, stationName);
  return train.via.map((via) =>
    fullNameOf(via, coming).replace(/ \(S-Bahn\)$/, ""),
  );
}

export function spokenVias(train: LiveTrain, stationName: string): string[] {
  if (!isLongDistance(train)) {
    return train.via
      .slice(0, 1)
      .map((via) => fullNameOf(via, comingStops(train, stationName)));
  }
  const passedCities = [cityOf(stationName), cityOf(train.destination)];
  const coming = comingStops(train, stationName)
    .filter(({ is_cancelled }) => !is_cancelled)
    .map(({ name }) => name)
    .filter((name) => !passedCities.includes(cityOf(name)));
  const important =
    coming.find((name) => largestStations.has(name)) ??
    coming.find((name) => largeStations.has(name));
  return important === undefined ? [] : [important];
}
