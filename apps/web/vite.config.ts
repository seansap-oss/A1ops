import { defineConfig, version } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: Number(version.split(".")[0]) >= 7 ? [react()] : [],
  server: {
    hmr: Number(version.split('.')[0]) >= 7 ? undefined : false,
    host: "localhost",
    port: Number(process.env.WEB_PORT || 5173),
    strictPort: true,
    proxy: {
      "/api": process.env.API_PROXY || "http://127.0.0.1:4000",
      "/health": process.env.API_PROXY || "http://127.0.0.1:4000",
    },
  },
});
