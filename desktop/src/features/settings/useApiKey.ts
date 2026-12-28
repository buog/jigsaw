import { useEffect, useState } from "react";
import { errorMessage } from "@shared/errors";
import { call } from "@/lib/helper";

/** The person's API key. Only its last characters ever come back to the window. */
export function useApiKey() {
  const [ending, setEnding] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    call("apiKey", {}).then(setEnding, (e) => setProblem(errorMessage(e)));
  }, []);

  /** Returns whether it worked. */
  async function send(key: string | null) {
    setSaving(true);
    setProblem("");
    try {
      setEnding(await call("saveApiKey", { key }));
      return true;
    } catch (e) {
      setProblem(errorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  }
  return { ending, saving, problem, save: (key: string) => send(key), remove: () => send(null) };
}
