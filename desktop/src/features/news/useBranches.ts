import { useState } from "react";
import type { Branches } from "@shared/changes";
import { errorMessage } from "@shared/errors";
import { call } from "@/lib/helper";

/** The branches of a project, and a way to go to one. Looked up each time the menu opens. */
export function useBranches(board: string, onSwitched: () => Promise<unknown>) {
  const [branches, setBranches] = useState<Branches>();
  const [switching, setSwitching] = useState(false);
  const [problem, setProblem] = useState("");

  async function look() {
    setProblem("");
    try {
      setBranches(await call("branches", { board }));
    } catch (e) {
      setProblem(errorMessage(e));
    }
  }
  async function switchTo(branch: string) {
    setSwitching(true);
    setProblem("");
    try {
      await call("switchBranch", { board, branch });
      await onSwitched();
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setSwitching(false);
    }
  }
  return {
    branches,
    switching,
    problem,
    look: () => void look(),
    switchTo: (to: string) => void switchTo(to),
  };
}
