import { execFile } from "node:child_process";
import { userInfo } from "node:os";

const TIME_LIMIT_MS = 5000;
const MARK = "__JIGSAW_PATH__";

/**
 * Where the person's terminal looks for programs. Some tools, such as Node version managers, only tell the terminal.
 * Empty if it cannot be told.
 */
export function shellPath(shell = userInfo().shell || "/bin/zsh"): Promise<string> {
  const args = ["-ilc", `printf '${MARK}%s${MARK}' "$PATH"`];
  return new Promise((resolve) => {
    const child = execFile(shell, args, { timeout: TIME_LIMIT_MS, killSignal: "SIGKILL" }, (_, out) =>
      // Start-up files may print things of their own around it.
      resolve(out.split(MARK)[1] ?? ""),
    );
    // Nobody is there to answer a question a start-up file may ask.
    child.stdin?.end();
  });
}
