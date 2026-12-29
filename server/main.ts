import { createServer, type ServerResponse } from "node:http";
import { isGermanStation, LiveTrains } from "./liveTrains.ts";

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? "8081");
const liveTrains = new LiveTrains(
  process.env.LIVE_TRAINS_SOURCE ?? "https://dbf.finalrewind.org",
);

function answer(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
}

const server = createServer((request, response) => {
  if (request.method !== "GET") {
    answer(response, 405, { error: "only GET is allowed" });
    return;
  }
  if (request.url === "/api/health") {
    answer(response, 200, { ok: true });
    return;
  }
  const asked = /^\/api\/live-trains\/(\d{7})$/.exec(request.url ?? "")?.[1];
  const station = Number(asked);
  if (asked === undefined || !isGermanStation(station)) {
    answer(response, 404, { error: "this is not a German station" });
    return;
  }
  const forwarded = request.headers["x-client-address"];
  const visitor =
    typeof forwarded === "string"
      ? forwarded
      : (request.socket.remoteAddress ?? "");
  void liveTrains.at(visitor, station).then((board) => {
    if (board === null) {
      answer(response, 503, { error: "no live trains at the moment" });
    } else {
      answer(response, 200, board);
    }
  });
});

server.requestTimeout = 10_000;
server.listen(port, host, () => {
  console.log(`live trains on http://${host}:${String(port)}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close();
    server.closeAllConnections();
  });
}
