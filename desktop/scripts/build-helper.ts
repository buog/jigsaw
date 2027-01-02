import { mkdir } from "node:fs/promises";
import path from "node:path";

/** Makes the helper into one program for the computer this runs on, named the way Tauri wants it. */
const PLATFORMS: Record<string, [target: string, name: string]> = {
  "darwin-arm64": ["bun-darwin-arm64", "helper-aarch64-apple-darwin"],
  // Also runs on older processors.
  "win32-x64": ["bun-windows-x64-baseline", "helper-x86_64-pc-windows-msvc.exe"],
};

const here = `${process.platform}-${process.arch}`;
const found = PLATFORMS[here];
if (!found) throw new Error(`Jigsaw cannot be built on ${here} yet.`);
const [target, name] = found;
const args = ["build", "--compile", "--minify", `--target=${target}`, "helper/main.ts"];
// Bun unpacks what it downloads for this beside the temporary files, and on Windows cannot move it to another disk.
const near = path.resolve("src-tauri/binaries/bun");
await mkdir(near, { recursive: true });
const { exitCode } = Bun.spawnSync(["bun", ...args, "--outfile", `src-tauri/binaries/${name}`], {
  env: {
    ...process.env,
    ...(process.platform === "win32" && {
      TEMP: near,
      TMP: near,
      BUN_TMPDIR: near,
      BUN_INSTALL_CACHE_DIR: near,
    }),
  },
  stdio: ["inherit", "inherit", "inherit"],
});
process.exit(exitCode);
