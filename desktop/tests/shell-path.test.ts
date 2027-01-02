import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { shellPath } from "../helper/claude/shell-path";

// Windows tells every program where to look.
it.skipIf(process.platform === "win32")(
  "finds where the terminal looks, whatever its start-up files print",
  async () => {
    const folder = await mkdtemp(path.join(tmpdir(), "jigsaw-shell-"));
    try {
      const shell = path.join(folder, "shell");
      await writeFile(
        shell,
        '#!/bin/sh\necho Welcome back\nPATH=/my/node/bin:/usr/bin\neval "$2"\necho Bye\n',
      );
      await chmod(shell, 0o755);
      expect(await shellPath(shell)).toBe("/my/node/bin:/usr/bin");
      expect(await shellPath(path.join(folder, "missing"))).toBe("");
    } finally {
      await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    }
  },
);
