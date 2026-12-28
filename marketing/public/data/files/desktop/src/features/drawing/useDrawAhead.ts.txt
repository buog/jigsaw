import { useEffect, useState } from "react";
import { call } from "@/lib/helper";

const KEY = "draw-ahead";

/** Has the insides of the board on screen drawn in the background, unless the person turned that off. */
export function useDrawAhead(boardId: string) {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) !== "off");
  useEffect(() => {
    // Only saves time later, so failing changes nothing for the person.
    call("ahead", { board: boardId, on }).catch(() => {});
  }, [boardId, on]);
  return {
    on,
    toggle() {
      localStorage.setItem(KEY, on ? "off" : "on");
      setOn(!on);
    },
  };
}
