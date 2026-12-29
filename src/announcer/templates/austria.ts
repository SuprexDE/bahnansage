import routes from "../austrianRoutes.json";
import { clipWith, type Clip } from "../catalogue";

export const austrianRoutes: readonly string[] = routes.map(({ name }) => name);

function clipsOfCall(call: string): Clip[] {
  return call
    .split(" ")
    .map((file) => clipWith(`voice/oebb/${file}.wav`))
    .filter((clip) => clip !== null);
}

export function callsOnRoute(route: string): readonly Clip[][] {
  const found = routes.find(({ name }) => name === route);
  return found?.calls.map(clipsOfCall) ?? [];
}

export function textOfCall(call: readonly Clip[]): string {
  return call.map(({ text }) => text).join(" ");
}
