import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { germanPage, searchEngines } from "./scripts/searchEngines.ts";

const liveTrains = process.env.LIVE_TRAINS_URL ?? "http://127.0.0.1:8081";
const recordings = process.env.RECORDINGS_URL ?? "http://127.0.0.1:8090";

export default defineConfig({
  plugins: [react(), searchEngines(process.env.SITE_URL)],
  build: {
    license: { fileName: "licenses.txt" },
    rolldownOptions: { input: ["index.html", germanPage] },
  },
  server: {
    proxy: {
      "/api": liveTrains,
      "/recordings": { target: recordings, changeOrigin: true },
    },
  },
});
