import { useEffect, useState } from "react";
import { parseDiff, type FileDiff } from "@shared/diff";
import { errorMessage } from "@shared/errors";
import type { Difference } from "@shared/explanation";
import { call } from "@/lib/helper";
import { chatOfChange, chatsOf } from "../chat/chat-store";
import { rootId } from "@shared/board-id";

type Found = { change: string; differences?: Difference[]; problem?: string };
const NONE: Difference[] = [];
const NO_FILES: FileDiff[] = [];

/** What the open change made different on a board. Then points at the parts that are, instead of all it touched. */
export function useComparison(
  board: string,
  change: string | null,
  onFound: (change: string, parts: string[]) => void,
) {
  const [found, setFound] = useState<Found | null>(null);
  const [code, setCode] = useState<{ change: string; files: FileDiff[] } | null>(null);
  const [reading, setReading] = useState<{ change: string; part: string } | null>(null);
  useEffect(() => {
    if (!change) return;
    let left = false;
    const chat = chatOfChange(change);
    // The code is there at once. Claude needs a few seconds for the words.
    (chat ? call("workCode", { board, chat }) : call("changedCode", { board, sha: change }))
      .then((patch) => !left && setCode({ change, files: parseDiff(patch) }))
      // The words then fail for the same reason, and say so.
      .catch(() => {});
    if (chat) {
      // Claude said it while it made the change.
      // oxlint-disable-next-line react/set-state-in-effect -- the same as for a commit, only known already
      setFound({ change, differences: chatsOf(rootId(board)).get().chats[chat]?.work?.differences ?? [] });
      return () => {
        left = true;
      };
    }
    call("explain", { board, sha: change })
      .then((differences) => {
        if (left) return;
        setFound({ change, differences });
        if (differences.length)
          onFound(
            change,
            differences.map(({ part }) => part),
          );
      })
      .catch((e: unknown) => !left && setFound({ change, problem: errorMessage(e) }));
    return () => {
      left = true;
    };
  }, [board, change, onFound]);
  // What was found may be about the change before this one.
  const now = found?.change === change ? found : null;
  return {
    change,
    differences: now?.differences ?? NONE,
    files: code?.change === change ? code.files : NO_FILES,
    /** The part whose code is open. */
    reading: reading?.change === change ? reading.part : null,
    read: (part: string | null) => setReading(change && part ? { change, part } : null),
    problem: now?.problem,
    busy: !!change && !now,
  };
}
export type Comparison = ReturnType<typeof useComparison>;
