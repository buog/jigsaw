import { useCallback, useEffect, useRef, useState } from "react";
import { parseDiff, type FileDiff } from "@shared/diff";
import { errorMessage } from "@shared/errors";
import type { Difference, Explained, FlowPair } from "@shared/explanation";
import { call } from "@/lib/helper";
import { chatOfChange, chatsOf } from "../chat/chat-store";
import { rootId } from "@shared/board-id";

type Found = { change: string; problem?: string } & Partial<Explained>;
/** What can be watched. Until it is there or failed, it is being made. `wanted` once the person asked for it. */
type Watched = { change: string; wanted?: boolean; pair?: FlowPair; problem?: string };
const NONE: Difference[] = [];
const NO_FILES: FileDiff[] = [];

/** What the open change made different on a board. Then points at the parts that are, instead of all it touched. */
export function useComparison(
  board: string,
  change: string | null,
  onFound: (change: string, parts: string[]) => void,
  /** The person asked to watch the change, and now it is there. */
  onPair: (change: string, pair: FlowPair) => void,
  /** Set while it is on the board, playing or paused. */
  onBoard: { playing: boolean; toggle(): void } | null,
) {
  const [watched, setWatched] = useState<Watched | null>(null);
  /** The change to play as soon as it can be. */
  const wanted = useRef<string>(null);
  const prepare = useCallback(
    (sha: string) => {
      // Another change may be open by the time this one is there.
      const keep = (next: Watched) => setWatched((last) => (last?.change === sha ? next : last));
      call("flowPair", { board, sha })
        .then((pair) => {
          keep({ change: sha, pair });
          if (wanted.current !== sha) return;
          wanted.current = null;
          onPair(sha, pair);
        })
        .catch((e: unknown) => keep({ change: sha, problem: errorMessage(e) }));
    },
    [board, onPair],
  );
  const [found, setFound] = useState<Found | null>(null);
  const [code, setCode] = useState<{ change: string; files: FileDiff[] } | null>(null);
  const [reading, setReading] = useState<{ change: string; part: string } | null>(null);
  useEffect(() => {
    if (!change) return;
    let left = false;
    wanted.current = null;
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
      .then((explained) => {
        if (left) return;
        const { differences } = explained;
        setFound({ change, ...explained });
        if (explained.watch) {
          setWatched({ change });
          prepare(change);
        }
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
  }, [board, change, onFound, prepare]);
  // What was found may be about the change before this one.
  const now = found?.change === change ? found : null;
  const seen = watched?.change === change ? watched : null;
  /** Plays it once it is there. It is being made since the change was opened. */
  function watch() {
    if (!change) return;
    if (onBoard) return onBoard.toggle();
    if (seen?.pair) return onPair(change, seen.pair);
    wanted.current = change;
    setWatched({ change, wanted: true });
    if (seen?.problem) prepare(change);
  }
  return {
    change,
    /** What there is to watch as it was and as it is. */
    toWatch: now?.watch,
    watch,
    watchProblem: seen?.problem,
    /** Whether it is being played right now. */
    watching: !!onBoard?.playing,
    willPlay: !!seen?.wanted,
    makingWatch: !!seen && !seen.pair && !seen.problem,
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
