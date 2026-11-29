import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: mode === "browser" ? (process.env.STUDIO_BASE ?? "./") : undefined,
  plugins: [
    react(),
    tailwindcss(),
    mode === "browser" && {
      name: "studio-browser-entry",
      transformIndexHtml: {
        order: "pre",
        handler: (html) => html.replace("/src/main.tsx", "/src/browser-main.tsx"),
      },
    },
  ],
  build: mode === "browser" ? { outDir: "dist-browser" } : undefined,
  preview: mode === "browser" ? { host: "127.0.0.1", port: 5175, strictPort: true } : undefined,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  server:
    mode === "browser"
      ? { host: "127.0.0.1", port: 5175, strictPort: true }
      : {
          host: "127.0.0.1",
          port: 5173,
          proxy: {
            "/api": {
              target: "http://127.0.0.1:8133",
              changeOrigin: false,
            },
          },
        },
}));
