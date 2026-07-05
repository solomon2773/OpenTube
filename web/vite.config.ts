import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

// Dev proxy points at the mock device (or a real tester on your LAN --
// change the target to http://opentube.local).
export default defineConfig({
  plugins: [preact()],
  server: {
    proxy: {
      "/api": "http://localhost:8090",
      "/ws": { target: "ws://localhost:8090", ws: true },
    },
  },
});
