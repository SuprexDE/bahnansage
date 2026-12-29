import { createServer, type ServerResponse } from "node:http";
import { isGermanStation, LiveTrains } from "./liveTrains.ts";
import { RecordingsFolder } from "./recordings.ts";

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? "8081");
const liveTrains = new LiveTrains(
  process.env.LIVE_TRAINS_SOURCE ?? "https://dbf.finalrewind.org",
);

const recordings = new RecordingsFolder(
  process.env.RECORDINGS_DIR ?? "recordings",
);

function send(response: ServerResponse, status: number, json: string): void {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(json);
}

function answer(response: ServerResponse, status: number, body: unknown): void {
  send(response, status, JSON.stringify(body));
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
  if (request.url === "/api/recordings") {
    void recordings.found().then((json) => {
      if (json === null) {
        answer(response, 503, { error: "the recordings cannot be read" });
      } else {
        send(response, 200, json);
      }
    });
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
