import { defineConfig } from "vite";
import react from "@vitejs/plugin-react"

// Dev/preview proxy to the local API (same /api routing nginx uses in Docker).
const apiProxy = { "/api": "http://127.0.0.1:8000" };

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: apiProxy,
  },
  preview: {
    host: "127.0.0.1",
    port: 4191,
    strictPort: true,
    proxy: apiProxy,
  },
});
