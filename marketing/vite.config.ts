import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwind()],
  resolve: {
    // The demo is the app itself. Only what it cannot do here is swapped, so these come first.
    alias: [
      { find: "@/lib/helper", replacement: path("./demo/helper.ts") },
      { find: "@/components/ErrorText", replacement: path("./demo/ErrorText.tsx") },
      { find: "@/features/drawing/FailureDialog", replacement: path("./demo/FailureDialog.tsx") },
      { find: "@/features/projects/ProjectMenu", replacement: path("./demo/ProjectMenu.tsx") },
      { find: "@tauri-apps/api/core", replacement: path("./demo/tauri.ts") },
      { find: "@tauri-apps/api/event", replacement: path("./demo/tauri.ts") },
      { find: "@shared", replacement: path("../desktop/shared") },
      { find: "@", replacement: path("../desktop/src") },
    ],
  },
  build: { rolldownOptions: { input: [path("./index.html"), path("./demo/index.html")] } },
  server: { host: "127.0.0.1", port: 4330, strictPort: true },
});
