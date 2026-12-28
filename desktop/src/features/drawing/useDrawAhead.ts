import { useEffect } from "react";
import { call } from "@/lib/helper";
import { useSettings } from "../settings/useSettings";

/** Has the insides of the board on screen drawn in the background, unless the person turned that off. */
export function useDrawAhead(boardId: string) {
  const on = useSettings().settings?.drawAhead;
  useEffect(() => {
    if (on === undefined) return;
    // Only saves time later, so failing changes nothing for the person.
    call("ahead", { board: boardId, on }).catch(() => {});
  }, [boardId, on]);
}
