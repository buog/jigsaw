import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { isBoardId } from "@shared/board-id";
import { isPrivate } from "../helper/storage/private-files";
import { board } from "./fixtures";

let base: string;
let project: string;
beforeAll(async () => {
  base = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-")));
  vi.stubEnv("BOARD_DATA", path.join(base, "data"));
  project = path.join(base, "My Shop");
  await mkdir(path.join(project, "src"), { recursive: true });
  await writeFile(path.join(project, "src/main.ts"), "start()\n");
  await writeFile(path.join(project, ".gitignore"), "notes/\n");
  execFileSync("git", ["init", "-q", project]);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

it("reads a folder where it is, and leaves it alone when the project is removed", async () => {
  const { handlers } = await import("../helper/handlers");
  const { addFolder, codeRoot } = await import("../helper/storage/folders");
  const { saveBoard } = await import("../helper/storage/boards");
  const context = { id: 1, emit() {} };

  const id = await addFolder(project);
  expect(isBoardId(id)).toBe(true);
  expect(await addFolder(`${project}/src/..`)).toBe(id);
  expect(await codeRoot(`${id}~api`)).toBe(project);

  await saveBoard(id, board);
  await saveBoard(`${id}~api`, board);
  expect(await handlers.list({}, context)).toMatchObject([{ id, folder: project }]);
  expect(await handlers.file({ board: id, path: "src/main.ts" }, context)).toBe("start()\n");

  await handlers.remove({ board: `${id}~api` }, context);
  expect(await handlers.list({}, context)).toEqual([]);
  await expect(codeRoot(id)).rejects.toThrow("no longer there");
  expect(existsSync(path.join(project, "src/main.ts"))).toBe(true);
});
it("refuses the home folder and anything around it", async () => {
  const { addFolder } = await import("../helper/storage/folders");
  for (const folder of [homedir(), path.dirname(homedir()), "/"])
    await expect(addFolder(folder), folder).rejects.toThrow("one project");
  await expect(addFolder(path.join(base, "missing"))).rejects.toThrow("cannot be opened");
});
it("keeps secrets and ignored files unread", async () => {
  const secret = [
    ".env",
    "apps/web/.env.local",
    "certs/server.pem",
    "node_modules/x/index.js",
    ".git/config",
  ];
  for (const file of [...secret, "node_modules", "notes/todo.md", "ID_RSA"])
    expect(await isPrivate(project, file), file).toBe(true);
  for (const file of ["", "src/main.ts", "src/env.ts", "keys.ts", "src/key/index.ts"])
    expect(await isPrivate(project, file), file).toBe(false);
});
