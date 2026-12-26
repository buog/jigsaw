import { useEffect, useState } from "react";
import { errorMessage } from "@shared/errors";
import type { BoardSummary } from "@shared/protocol";
import { call } from "@/lib/helper";
import { useDrawings } from "../drawing/useDrawings";

/** Every repository that has a board, newest first. Stays up to date as drawings finish. */
export function useProjects() {
  const [projects, setProjects] = useState<BoardSummary[]>([]);
  const [error, setError] = useState("");
  const { revision } = useDrawings();
  useEffect(() => {
    call("list", {}).then(setProjects, (e) => setError(errorMessage(e)));
  }, [revision]);
  return { projects, error };
}
