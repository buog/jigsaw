import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { DEFAULT_MODEL, readSettings } from "@shared/settings";

let data: string;
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-settings-"));
  vi.stubEnv("BOARD_DATA", data);
  vi.stubEnv("BOARD_MODEL", "");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

it("keeps what was chosen and uses the defaults for the rest", async () => {
  const { loadSettings, saveSettings } = await import("../helper/storage/settings");
  expect(await loadSettings()).toEqual({
    runOn: "login",
    drawWith: DEFAULT_MODEL,
    answerWith: DEFAULT_MODEL,
    drawAhead: true,
    followCode: true,
    runsChecks: [],
  });
  await Promise.all([saveSettings({ drawAhead: false }), saveSettings({ answerWith: "claude-sonnet-5-6" })]);
  expect(await loadSettings()).toEqual({
    runOn: "login",
    drawWith: DEFAULT_MODEL,
    answerWith: "claude-sonnet-5-6",
    drawAhead: false,
    followCode: true,
    runsChecks: [],
  });
  const file = path.join(data, "settings.json");
  expect(JSON.parse(await readFile(file, "utf8"))).not.toHaveProperty("drawWith");

  vi.stubEnv("BOARD_MODEL", "my-own-model");
  expect(await loadSettings()).toMatchObject({ drawWith: "my-own-model", answerWith: "claude-sonnet-5-6" });
  vi.stubEnv("BOARD_MODEL", "");

  await writeFile(file, "half a fi");
  expect((await loadSettings()).drawAhead).toBe(true);
});
it("leaves out what is no setting", () => {
  expect(readSettings({ drawAhead: "yes", drawWith: "", answerWith: "m", other: 1 })).toEqual({
    answerWith: "m",
  });
  expect(readSettings(null)).toEqual({});
});
it("tells which Claude account is used", async () => {
  const { readAccount } = await import("../helper/claude/account");
  const said = (status: object) => readAccount(JSON.stringify(status));
  expect(said({ loggedIn: true, apiProvider: "firstParty", email: "a@b.co", orgName: "Acme" })?.name).toBe(
    "a@b.co, Acme",
  );
  expect(said({ loggedIn: true, apiProvider: "bedrock" })?.name).toBe("bedrock");
  expect(said({ loggedIn: false })?.signedIn).toBe(false);
  expect(readAccount("unknown command")).toBeNull();
});
it("keeps who runs Claude for the person, but nothing of a session around the app", async () => {
  const { cleanEnvironment, withKey } = await import("../helper/claude/access");
  vi.stubEnv("CLAUDE_CODE_USE_BEDROCK", "1");
  vi.stubEnv("CLAUDE_CODE_SKIP_VERTEX_AUTH", "1");
  vi.stubEnv("CLAUDE_CODE_ENTRYPOINT", "cli");
  expect(cleanEnvironment()).toMatchObject({
    CLAUDE_CODE_USE_BEDROCK: "1",
    CLAUDE_CODE_SKIP_VERTEX_AUTH: "1",
  });
  expect(cleanEnvironment()).not.toHaveProperty("CLAUDE_CODE_ENTRYPOINT");
  expect(withKey("key")).not.toHaveProperty("CLAUDE_CODE_USE_BEDROCK");
});
it("gives Claude Code the API key and no other login", async () => {
  const { withKey } = await import("../helper/claude/access");
  vi.stubEnv("CLAUDE_CODE_OAUTH_TOKEN", "login");
  vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "other");
  vi.stubEnv("ANTHROPIC_BASE_URL", "https://elsewhere.example");
  const given = Object.entries(withKey("key")).filter(([name]) => /^(ANTHROPIC|CLAUDE)/.test(name));
  expect(given).toEqual([["ANTHROPIC_API_KEY", "key"]]);
});
it("refuses what is no API key before sending it anywhere", async () => {
  const { saveKey } = await import("../helper/storage/api-key");
  await expect(saveKey('oops" -A')).rejects.toThrow("does not look like");
});
