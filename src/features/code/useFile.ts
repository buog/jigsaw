import { useEffect, useState } from "react";
import { errorMessage } from "@shared/errors";
import { call } from "@/lib/helper";

/** The text of a file in the repository, once `wanted`. */
export function useFile(board: string, file: string, wanted = true) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!wanted) return;
    let current = true;
    call("file", { board, path: file }).then(
      (result) => current && setText(result),
      (e) => current && setError(errorMessage(e)),
    );
    return () => {
      current = false;
    };
  }, [board, file, wanted]);

  return { text, error };
}
