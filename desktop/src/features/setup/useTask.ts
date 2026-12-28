import { useState } from "react";
import { errorMessage } from "@shared/errors";

/** Runs something slow for a button: whether it is still going, and why it failed. */
export function useTask(work: () => Promise<unknown>) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function run() {
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, problem, run: () => void run() };
}
