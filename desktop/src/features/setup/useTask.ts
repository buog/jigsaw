import { useRef, useState } from "react";
import { errorMessage } from "@shared/errors";

/** Runs something slow for a button: whether it is still going, and why it failed. Running it again starts over. */
export function useTask(work: () => Promise<unknown>) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const latest = useRef(0);
  async function run() {
    const mine = ++latest.current;
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (e) {
      if (mine === latest.current) setProblem(errorMessage(e));
    } finally {
      if (mine === latest.current) setBusy(false);
    }
  }
  return { busy, problem, run: () => void run() };
}
