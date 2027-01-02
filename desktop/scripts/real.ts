// Throwaway: uses the installed app on Windows the way a person does.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const out = path.resolve("look"); await mkdir(out, { recursive: true });
const token = process.env.CLAUDE_CODE_OAUTH_TOKEN;
const exe = path.join(process.env.LOCALAPPDATA!, "Jigsaw", "jigsaw.exe");
const failed: string[] = [];
const note = (what: string, fine: boolean, more = "") => { console.log(`${fine ? "FINE" : "WRONG"}: ${what} ${more}`); if (!fine) failed.push(what); };
const ps = (command: string) => spawnSync("powershell", ["-NoProfile", "-Command", command], { encoding: "utf8" }).stdout.trim();
const windows = () => ps("Get-Process | ? MainWindowTitle | % { $_.ProcessName + ': ' + $_.MainWindowTitle }");
const screen = (name: string) => ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${out}\\${name}.png')`);
const type = (title: string, keys: string) => ps(`$w=New-Object -ComObject WScript.Shell; $w.AppActivate('${title}'); Start-Sleep -Milliseconds 700; $w.SendKeys('${keys}')`);
/** Presses the main button of a dialog, if it is still there. */
const press = (title: string) => ps(`Add-Type -Namespace N -Name P -MemberDefinition '[DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c,string t); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);'; $d=[N.P]::FindWindow('#32770','${title}'); if($d -eq [IntPtr]::Zero){'closed already'}else{[void][N.P]::PostMessage($d,0x111,[IntPtr]1,[IntPtr]::Zero);'pressed'}`);
/** Fills in a dialog of Windows and presses its main button, whichever window is in front. */
const fill = (title: string, value: string) => ps(`Add-Type -Namespace N -Name D -MemberDefinition '
[DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c,string t);
[DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p,IntPtr a,string c,string t);
[DllImport("user32.dll")] public static extern int GetDlgCtrlID(IntPtr h);
[DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h,uint m,IntPtr w,string l);
[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);'
$d=[N.D]::FindWindow('#32770','${title}'); if($d -eq [IntPtr]::Zero){ 'no dialog'; exit }
function Edits($p){ $c=[IntPtr]::Zero; while(($c=[N.D]::FindWindowEx($p,$c,[NullString]::Value,[NullString]::Value)) -ne [IntPtr]::Zero){ $e=[N.D]::FindWindowEx($p,[IntPtr]::Zero,'Edit',[NullString]::Value); if($e -eq $c){ $c }; Edits $c } }
$e=@(Edits $d | ? { [N.D]::GetDlgCtrlID($_) -in 1152,1001,1148 }); 'fields ' + $e.Count
if($e.Count){ [void][N.D]::SendMessage($e[0],12,[IntPtr]::Zero,'${value}'); Start-Sleep -Milliseconds 700; [void][N.D]::PostMessage($d,0x111,[IntPtr]1,[IntPtr]::Zero); 'pressed' }`);
/** The window of GitHub's own terminal lies over everything. */
const clear = () => ps(`Add-Type -Name W -Namespace N -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);'; Get-Process WindowsTerminal -ErrorAction SilentlyContinue | % { [N.W]::ShowWindow($_.MainWindowHandle, 6) }`);
const until = async (find: () => any, seconds: number) => { for (let i = 0; i < seconds * 2; i++) { const found = await find(); if (found) return found; await Bun.sleep(500); } return null; };

async function attach(seconds = 60) {
  const target = await until(() => fetch("http://127.0.0.1:9222/json").then((r) => r.json()).then((l: any[]) => l.find((t) => t.type === "page"), () => null), seconds);
  if (!target) { screen("no-window"); throw new Error("no window"); }
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let n = 0; const wait = new Map<number, (v: any) => void>();
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); wait.get(m.id)?.(m.result ?? m.error); };
  const cdp = (method: string, params: object = {}) => new Promise<any>((r) => { wait.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (expression: string) => { const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); return r.exceptionDetails ? `ERROR ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text} ${JSON.stringify(r.exceptionDetails.exception?.value ?? "")}` : r.result?.value; };
  const text = async () => String(await js("document.body.innerText")).replace(/\s+/g, " ");
  const click = (label: string) => js(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim().startsWith(${JSON.stringify(label)}));b?.click();return !!b})()`);
  const shot = async (name: string) => { const { data } = await cdp("Page.captureScreenshot"); await writeFile(`${out}/${name}.png`, Buffer.from(data, "base64")); };
  /** Asks the helper through the window, as the window itself does. */
  const ask = (command: string, input: object) => js(`new Promise(async (done)=>{const t=window.__TAURI_INTERNALS__;const id=${Math.floor(Math.random() * 1e6) + 2e9};
    const cb=t.transformCallback((e)=>{const r=JSON.parse(e.payload);if(r.id===id&&!('event' in r))done(r)});
    await t.invoke('plugin:event|listen',{event:'helper',target:{kind:'Any'},handler:cb});
    await t.invoke('send',{line:JSON.stringify({id,command:${JSON.stringify(command)},input:${JSON.stringify(input)}})})})`);
  await cdp("Runtime.enable");
  return { js, text, click, shot, ask };
}
const open = (env: object) => spawn(exe, [], { env: { ...process.env, ...env } as any, stdio: "ignore" });
const close = async () => { ps("Get-Process jigsaw | % { $_.CloseMainWindow() }"); await until(() => !ps("Get-Process jigsaw,helper -ErrorAction SilentlyContinue | % Id"), 15); };

// Edge greets its first user over the whole screen, which hides everything else.
spawnSync("reg", ["add", "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge", "/v", "HideFirstRunExperience", "/t", "REG_DWORD", "/d", "1", "/f"]);

clear();

// 1. Someone new: Claude Code is downloaded, and the sign-in page opens.
const clean: any = { ...process.env }; delete clean.CLAUDE_CODE_OAUTH_TOKEN;
spawn(exe, [], { env: clean, stdio: "ignore" });
let app = await attach();
note("starts for someone new", !!(await until(async () => (await app.text()).includes("Sign in with Claude"), 20)));
await app.click("Sign in with Claude");
const page = await until(() => windows().split("\n").find((w) => /^(msedge|chrome|firefox): /.test(w)), 150);
await Bun.sleep(4000); screen("1-sign-in");
console.log("windows:", windows());
note("sign-in opens the browser", !!page, page ?? (await app.text()).slice(0, 200));
ps("Get-Process msedge,chrome -ErrorAction SilentlyContinue | Stop-Process -Force"); await Bun.sleep(1500); screen("1-browser-gone");
await close();
note("closes completely", !ps("Get-Process jigsaw,helper,claude -ErrorAction SilentlyContinue | % ProcessName"));

// 2. Someone signed in picks a folder in the picker of Windows.
const project = "C:\\Work\\corner shop";
const files: Record<string, string> = {
  "package.json": '{ "name": "corner-shop", "type": "module", "scripts": { "start": "node src/server.js" }, "dependencies": { "express": "^5.1.0", "better-sqlite3": "^12.0.0" } }\n',
  "README.md": "# Corner shop\nA small web shop. Customers order from a page, and the owner gets a mail for each order.\n",
  "src/server.js": 'import express from "express";\nimport { saveOrder, listOrders } from "./orders.js";\nimport { tellOwner } from "./mail.js";\n\nconst app = express();\napp.use(express.json());\napp.use(express.static("public"));\n\napp.post("/orders", async (request, response) => {\n  const order = saveOrder(request.body.product, request.body.amount);\n  await tellOwner(order);\n  response.status(201).json(order);\n});\napp.get("/orders", (_request, response) => response.json(listOrders()));\n\napp.listen(3000);\n',
  "src/orders.js": 'import Database from "better-sqlite3";\n\nconst db = new Database("shop.db");\ndb.exec("CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, product TEXT NOT NULL, amount INTEGER NOT NULL)");\n\nexport function saveOrder(product, amount) {\n  const { lastInsertRowid } = db.prepare("INSERT INTO orders (product, amount) VALUES (?, ?)").run(product, amount);\n  return { id: lastInsertRowid, product, amount };\n}\nexport const listOrders = () => db.prepare("SELECT * FROM orders").all();\n',
  "src/mail.js": 'export async function tellOwner(order) {\n  await fetch("https://api.resend.com/emails", {\n    method: "POST",\n    headers: { authorization: `Bearer ${process.env.RESEND_KEY}` },\n    body: JSON.stringify({ to: "owner@shop.example", subject: `Order ${order.id}: ${order.amount} x ${order.product}` }),\n  });\n}\n',
  "public/index.html": '<form id="order"><input name="product"><input name="amount" type="number"><button>Order</button></form>\n<script>\norder.onsubmit = (e) => { e.preventDefault(); fetch("/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(order))) }); };\n</script>\n',
  ".env": "RESEND_KEY=hidden-from-claude\n",
};
for (const [file, text] of Object.entries(files)) { await mkdir(path.dirname(path.join(project, file)), { recursive: true }); await writeFile(path.join(project, file), text.replaceAll("\n", "\r\n")); }
for (const args of [["init", "-q"], ["config", "user.name", "Me"], ["config", "user.email", "me@shop.example"], ["add", "README.md", "package.json", "src", "public"], ["commit", "-qm", "First"]]) spawnSync("git", args, { cwd: project });
const data = path.join(process.env.APPDATA!, "io.github.buog.jigsaw");
await writeFile(path.join(data, "settings.json"), JSON.stringify({ runOn: "login", drawAhead: false, keepUpToDate: false })).catch(() => {});
open(token ? {} : { ANTHROPIC_API_KEY: "sk-ant-not-a-real-key", ANTHROPIC_BASE_URL: "http://127.0.0.1:9" });
app = await attach();
note("offers to choose a folder", !!(await until(async () => (await app.text()).includes("Choose a folder"), 30)), (await app.text()).slice(0, 150));
await app.click("Choose a folder");
await Bun.sleep(4000); clear(); screen("2-picker");
console.log("picker:", fill("Choose a project folder", project)); await Bun.sleep(2500);
screen("2-picker-filled"); console.log("again:", press("Choose a project folder"));
const list = () => (existsSync(path.join(data, "folders")) ? readdirSync(path.join(data, "folders")) : []);
await until(() => list().length, 15);
let id = list()[0]?.replace(".txt", "");
note("the picker opens the folder", !!id && readFileSync(path.join(data, "folders", `${id}.txt`), "utf8") === project, id);
if (!id) { console.log("open:", JSON.stringify(await app.ask("openFolder", { path: project }))); id = list()[0]?.replace(".txt", ""); }
await Bun.sleep(3000); screen("3-drawing");

// 3. A real drawing, a question and a change.
const boardFile = path.join(data, "boards", `${id}.json`);
if (token) {
  const start = Date.now();
  await until(async () => existsSync(boardFile) || /try again/i.test(await app.text()), 900);
  await Bun.sleep(4000); await app.shot("4-board"); screen("4-board-screen");
  note("Claude draws the board", existsSync(boardFile), `${Math.round((Date.now() - start) / 1000)} s | ${(await app.text()).slice(0, 700)}`);
  if (existsSync(boardFile)) {
    const saved = await readFile(boardFile, "utf8"); await writeFile(path.join(out, "board.json"), saved);
    note("paths have forward slashes", !/"file": ?"[^"]*\\\\/.test(saved)); note("no secret in it", !saved.includes("hidden-from-claude"));
    const say = async (text: string, name: string) => {
      await app.js(`[...document.querySelectorAll('button')].find(b=>b.title.startsWith('Ask ('))?.click()`); await Bun.sleep(1200);
      await app.js(`(()=>{const t=document.querySelector('textarea');t.focus();document.execCommand('insertText',false,${JSON.stringify(text)})})()`); await Bun.sleep(500);
      await app.js(`document.querySelector('textarea').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))`);
      await Bun.sleep(5000);
      await app.shot(`${name}-busy`);
    };
    const chats = () => { const dir = path.join(data, "chats", id!); return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8"))) : []; };
    await say("Where is an order saved?", "5-question");
    const answered = await until(() => chats().find((c) => c.turns?.some((t: any) => (t.answer ?? t.text ?? "").length > 10)), 240);
    await Bun.sleep(3000); await app.shot("5-question"); note("Claude answers a question", !!answered, JSON.stringify(answered?.turns?.at(-1) ?? null).slice(0, 500));
    await say("Refuse an order with an amount below 1, with status 400. Just do it.", "6-change");
    const before = files["src/server.js"];
    const changed = await until(() => readFileSync(path.join(project, "src/server.js"), "utf8").replaceAll("\r\n", "\n") !== before, 600);
    await Bun.sleep(5000); await app.shot("6-change"); const now = readFileSync(path.join(project, "src/server.js"), "utf8");
    note("Claude changes the code in the folder", !!changed, `| ${(await app.text()).slice(0, 900)}`);
    note("line ends stay as they were", !!changed && !/[^\r]\n/.test(now)); console.log(spawnSync("git", ["diff"], { cwd: project, encoding: "utf8" }).stdout);
  }
} else {
  await until(async () => /try again/i.test(await app.text()), 60);
  console.log("without a login it says:", (await app.text()).slice(0, 300)); await app.shot("4-no-login");
}

// 4. Opening a file, saving a picture and a message of Windows.
if (!existsSync(boardFile)) { await mkdir(path.dirname(boardFile), { recursive: true }); const { board } = await import("../tests/fixtures"); await writeFile(boardFile, JSON.stringify(board)); }
console.log("edit:", JSON.stringify(await app.ask("edit", { board: id, path: "src/server.js", line: 10 })));
note("opens a file in Notepad", !!(await until(() => /notepad.*server\.js/i.test(windows()), 15)), windows().replaceAll("\n", " ; ")); screen("7-notepad");
ps("Get-Process notepad -ErrorAction SilentlyContinue | Stop-Process");
spawnSync("choco", ["install", "vscode", "-y", "--no-progress"], { stdio: "ignore", shell: true });
console.log("edit:", JSON.stringify(await app.ask("edit", { board: id, path: "src/server.js", line: 10 })));
const code = await until(() => windows().split("\n").find((w) => /^Code: /.test(w)), 40); await Bun.sleep(6000); screen("8-editor");
note("opens VS Code", !!code, windows().replaceAll("\n", " ; "));
ps("Get-Process Code -ErrorAction SilentlyContinue | Stop-Process -Force");
console.log("notify:", await app.js(`window.__TAURI_INTERNALS__.invoke('notify',{title:'Claude is done',body:'Your board is ready'}).then(()=>'ok')`)); await Bun.sleep(1500); screen("9-message");
const saving = app.js(`window.__TAURI_INTERNALS__.invoke('save_picture',new Uint8Array([1,2,3]),{headers:{name:'shop.png'}})`);
await Bun.sleep(3000); screen("10-save"); console.log("saving:", fill("Save As", "C:\\Work\\shop.png")); await Bun.sleep(2500); if (!existsSync("C:\\Work\\shop.png")) { screen("10-save-filled"); console.log("by keys:", type("Save As", "C:\\Work\\shop.png{ENTER}")); }
console.log("save:", await Promise.race([saving, Bun.sleep(15000).then(() => "no answer")])); const pictures = ps("Get-ChildItem C:\\Work,$HOME -Recurse -Depth 3 -Filter shop*.png -ErrorAction SilentlyContinue | % { $_.FullName + ' ' + $_.Length }"); note("saves a picture", / 3$/m.test(pictures), pictures);
ps(`Add-Type -Namespace N -Name K -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k,byte s,uint f,IntPtr e);'; [N.K]::keybd_event(0x5B,0,0,[IntPtr]::Zero); [N.K]::keybd_event(0x4E,0,0,[IntPtr]::Zero); [N.K]::keybd_event(0x4E,0,2,[IntPtr]::Zero); [N.K]::keybd_event(0x5B,0,2,[IntPtr]::Zero)`); await Bun.sleep(3000); screen("10-messages");

// 5. A newer version is out.
const version = () => ps(`(Get-Item '${exe}').VersionInfo.ProductVersion`);
const old = version(); const signature = readFileSync("new/Setup.exe.sig", "utf8").trim();
Bun.serve({ port: 8123, hostname: "127.0.0.1", fetch: (r) => r.url.endsWith("json") ? Response.json({ version: "0.4.1", platforms: { "windows-x86_64": { url: "http://127.0.0.1:8123/Setup.exe", signature } } }) : new Response(Bun.file("new/Setup.exe")) });
await app.js("location.reload()"); await Bun.sleep(4000); await app.shot("11-update");
note("says that there is an update", await app.click("Update Jigsaw")); await Bun.sleep(1500);
if ((await Promise.race([app.text(), Bun.sleep(2000).then(() => "")])).includes("Stop drawing")) await app.click("Update");
await until(() => version() !== old, 60); await Bun.sleep(8000);
note("installs it", version().startsWith("0.4.1"), `${old} -> ${version()}`);
app = await attach(40); await Bun.sleep(3000); screen("12-updated");
note("opens again, with the projects", /corner.?shop|shop/i.test(await app.text()), (await app.text()).slice(0, 200));
await close();
console.log(failed.length ? `WRONG: ${failed.join("; ")}` : "ALL FINE");
process.exit(failed.length ? 1 : 0);
