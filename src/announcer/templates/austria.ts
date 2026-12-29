import routes from "../austrianRoutes.json";
import { clipWith, type Clip } from "../catalogue";

function clipsOfCall(call: string): Clip[] {
  const files = call.split(" ");
  const found = files
    .map((file) => clipWith(`voice/oebb/${file}.wav`))
    .filter((clip) => clip !== null);
  return found.length === files.length ? found : [];
}

export function callsOnRoute(route: string): readonly Clip[][] {
  const found = routes.find(({ name }) => name === route);
  return (found?.calls ?? [])
    .map(clipsOfCall)
    .filter((call) => call.length > 0);
}

export const austrianRoutes: readonly string[] = routes
  .filter(({ calls }) => calls.some((call) => clipsOfCall(call).length > 0))
  .map(({ name }) => name);

export function textOfCall(call: readonly Clip[]): string {
  return call.map(({ text }) => text).join(" ");
}
