/**
 * Tries out the built helper the way the window uses it, with a stand-in for Claude's servers. So it needs no login:
 *   bun scripts/smoke.ts <helper program>
 * It gets Claude Code if that is missing, lets it read a small project, and checks that it cannot read a secret there.
 */
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { board as drawn } from "../tests/fixtures";

const TIME_LIMIT_MS = 5 * 60_000;
const SECRET = "hidden-from-claude";
const CODE = "export const start = () => listen(4000);";
const check = (what: string, fine: unknown) => {
  if (!fine) throw new Error(`Went wrong: ${what}`);
  console.log(`Fine: ${what}`);
};

const base = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-smoke-")));
const project = path.join(base, "my shop");
await mkdir(path.join(project, "src"), { recursive: true });
// With the line ends of Windows.
await writeFile(path.join(project, "src", "main.ts"), `${CODE}\r\n`);
await writeFile(path.join(project, "src", ".env"), `KEY=${SECRET}\r\n`);

/** What came back from each tool that Claude was told to use. */
const results: string[] = [];
const reads = [path.join(project, "src", "main.ts"), path.join(project, "src", ".env")];
const claude = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(request) {
    if (!new URL(request.url).pathname.endsWith("/v1/messages")) return Response.json({});
    const { messages, tools } = (await request.json()) as {
      messages: { content: unknown }[];
      tools?: unknown[];
    };
    const blocks = messages.flatMap(({ content }) => (Array.isArray(content) ? content : []));
    const done = blocks.filter(({ type }) => type === "tool_result");
    if (done.length > results.length) results.splice(0, Infinity, ...done.map((one) => JSON.stringify(one)));
    const next = tools?.length ? reads[done.length] : undefined;
    return answer(next ? { name: "Read", input: { file_path: next } } : null, done.length);
  },
});

/** An answer as Claude's servers stream it: one use of a tool, or a few words. */
function answer(tool: { name: string; input: object } | null, count: number) {
  const usage = { input_tokens: 1, output_tokens: 1 };
  const about = {
    id: `msg_${count}`,
    type: "message",
    role: "assistant",
    model: "claude",
    content: [],
    usage,
  };
  const block = tool
    ? { type: "tool_use", id: `toolu_${count}`, name: tool.name, input: {} }
    : { type: "text", text: "" };
  const delta = tool
    ? { type: "input_json_delta", partial_json: JSON.stringify(tool.input) }
    : { type: "text_delta", text: "Done." };
  const events = [
    { type: "message_start", message: { ...about, stop_reason: null, stop_sequence: null } },
    { type: "content_block_start", index: 0, content_block: block },
    { type: "content_block_delta", index: 0, delta },
    { type: "content_block_stop", index: 0 },
    {
      type: "message_delta",
      delta: { stop_reason: tool ? "tool_use" : "end_turn", stop_sequence: null },
      usage,
    },
    { type: "message_stop" },
  ];
  const text = events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
  return new Response(text, { headers: { "content-type": "text/event-stream" } });
}

const helper = spawn(path.resolve(process.argv[2]), {
  env: {
    ...process.env,
    BOARD_DATA: path.join(base, "data"),
    ANTHROPIC_BASE_URL: `http://127.0.0.1:${claude.port}`,
    ANTHROPIC_API_KEY: "sk-ant-not-a-real-key",
  },
  stdio: ["pipe", "pipe", "inherit"],
});
const waiting = new Map<number, (reply: { data?: unknown; error?: string }) => void>();
createInterface({ input: helper.stdout }).on("line", (line) => {
  const reply = JSON.parse(line);
  if (!("event" in reply)) waiting.get(reply.id)?.(reply);
});
let asked = 0;
async function call<T>(command: string, input: object = {}) {
  const id = ++asked;
  const reply = new Promise<{ data?: unknown; error?: string }>((resolve) => waiting.set(id, resolve));
  helper.stdin.write(`${JSON.stringify({ id, command, input })}\n`);
  const { data, error } = await reply;
  if (error) throw new Error(`${command}: ${error}`);
  return data as T;
}

const limit = setTimeout(() => {
  console.error("Took too long.", results);
  process.exit(1);
}, TIME_LIMIT_MS);
try {
  const before = await call<{ installed: boolean }>("setup");
  if (!before.installed) await call("installClaude");
  check("Claude Code is there", (await call<{ installed: boolean }>("setup")).installed);

  const board = await call<string>("openFolder", { path: project });
  while (results.length < reads.length) await Bun.sleep(200);
  check("Claude reads the code", results[0].includes("listen(4000)"));
  check(
    "Claude cannot read a secret",
    results[1].includes('"is_error":true') && !results.join().includes(SECRET),
  );
  await call("cancel", { board });

  // It can take a moment to stop.
  for (let tries = 0; ; tries++) {
    const problem = await call("startGit", { board }).then(() => null, String);
    if (!problem) break;
    if (tries > 50) throw new Error(problem);
    await Bun.sleep(200);
  }
  // Files are only shown beside a board.
  await mkdir(path.join(base, "data", "boards"), { recursive: true });
  await writeFile(path.join(base, "data", "boards", `${board}.json`), JSON.stringify(drawn));
  check("git knows the project", (await call<string[]>("files", { board })).join() === "src/main.ts");
  check("a file can be shown", (await call<string>("file", { board, path: "src/main.ts" })).includes(CODE));

  const ended = new Promise((resolve) => helper.once("exit", resolve));
  helper.stdin.end();
  check("it ends when the window closes", (await ended) === 0);
} finally {
  clearTimeout(limit);
  helper.kill();
  void claude.stop(true);
  await rm(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => {});
}
process.exit(0);
