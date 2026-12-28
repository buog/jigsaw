import { useEffect, useState } from "react";
import type { ThemedToken } from "shiki/core";
import { highlight } from "./highlight";

/** The coloured pieces of each line of code, or null until they are there. */
export function useColours(file: string, text: string) {
  const [tokens, setTokens] = useState<ThemedToken[][] | null>(null);
  useEffect(() => {
    let current = true;
    highlight(file, text.replace(/\r/g, "").replace(/\n$/, "")).then(
      (result) => current && setTokens(result),
      // Plain text is still readable.
      (e) => console.warn(`Could not colour ${file}`, e),
    );
    return () => {
      current = false;
    };
  }, [file, text]);
  return tokens;
}
