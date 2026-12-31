import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const folder = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwind()],
  clearScreen: false,
  resolve: { alias: { "@": folder("./src"), "@shared": folder("./shared") } },
  server: {
    host: "127.0.0.1",
    port: 4320,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**", "**/helper/**"] },
  },
  // Some call git many times, which is slow on a busy computer.
  test: { include: ["tests/**/*.test.ts"], testTimeout: 20_000 },
});
