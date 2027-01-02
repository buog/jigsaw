import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { tryOut, type TryOut } from "../helper/storage/try-out";

let root: string;
let trying: TryOut;
const outside = path.join(homedir(), `.jigsaw-sandbox-test-${process.pid}`);
beforeAll(async () => {
  root = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-")));
  await mkdir(path.join(root, "node_modules/dep"), { recursive: true });
  await mkdir(path.join(root, "app"));
  await writeFile(path.join(root, "node_modules/dep/index.js"), "42\n");
  await writeFile(path.join(root, ".gitignore"), "node_modules\nbuild\n");
  await writeFile(path.join(root, ".env"), "SECRET=hunter2\n");
  await writeFile(path.join(root, "main.txt"), "one\n");
  await writeFile(path.join(root, "app/main.txt"), "app\n");
  execFileSync("git", ["init", "-q"], { cwd: root });
  await writeFile(outside, "private\n");
  trying = tryOut(root, root, new AbortController().signal);
});
afterAll(async () => {
  await trying.done();
  await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  await rm(outside, { force: true });
});

// The sandbox is a part of macOS, and one cannot be inside another, as when Jigsaw runs these tests itself.
const hasSandbox = spawnSync("/usr/bin/sandbox-exec", ["-p", "(version 1)(allow default)", "/usr/bin/true"]);
const onMac = it.runIf(hasSandbox.status === 0);
onMac("runs a command on a copy with its packages, without secrets", async () => {
  const { ok, said } = await trying.run("cat main.txt node_modules/dep/index.js; ls -a");
  expect(ok).toBe(true);
  expect(said).toContain("one\n42\n");
  expect(said).not.toContain(".env");
  expect(await trying.run("pwd; exit 3", "app")).toMatchObject({
    ok: false,
    said: expect.stringMatching(/app\n$/),
  });
  expect(await trying.run("false | tail -1")).toMatchObject({ ok: false });
  expect(await trying.run("ls", "../..")).toMatchObject({ ok: false });
});
onMac("runs the code as it is by then, and writes nothing to the folder", async () => {
  await trying.run("echo two > main.txt; echo x > new.txt; echo x > node_modules/dep/index.js");
  expect(await readFile(path.join(root, "main.txt"), "utf8")).toBe("one\n");
  expect(await readFile(path.join(root, "node_modules/dep/index.js"), "utf8")).toBe("42\n");
  expect(existsSync(path.join(root, "new.txt"))).toBe(false);
  await writeFile(path.join(root, "main.txt"), "three\n");
  expect((await trying.run("cat main.txt")).said).toBe("three\n");
});
onMac("keeps the network, the person's files and the keychain out of reach", async () => {
  for (const command of [
    `cat ${outside}`,
    `ls ${homedir()}`,
    "ls /private/var/tmp",
    `echo x > ${outside}`,
    `cat ${root}/.env`,
    `echo x > ${root}/main.txt`,
    "curl -sS -m 3 http://1.1.1.1",
    "nc -z -w 2 127.0.0.1 22",
    "security list-keychains && security find-generic-password -l x -g",
    "osascript -e 'tell application \"Finder\" to count windows'",
    "open -a Calculator",
  ])
    expect(await trying.run(command), command).toMatchObject({ ok: false });
  expect(await readFile(outside, "utf8")).toBe("private\n");
});
onMac("ends everything a command started when it is stopped", async () => {
  const abort = new AbortController();
  const one = tryOut(root, root, abort.signal);
  setTimeout(() => abort.abort(), 1000);
  expect((await one.run("sleep 60 & sleep 60")).said).toContain("stopped");
  await one.done();
});
