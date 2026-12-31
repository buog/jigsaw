import { useMemo, useEffect, useSyncExternalStore } from "react";
import { chatsOf, type OpenChat } from "./chat-store";

const NONE: OpenChat = { turns: [], busy: false, waiting: [] };

/** The chats about one project, with the one that is open. */
export function useChats(project: string) {
  const store = chatsOf(project);
  const state = useSyncExternalStore(store.listen, store.get);
  useEffect(() => {
    void store.refresh().catch(() => {});
  }, [store]);
  const { chats } = state;
  // Whatever Claude is busy with says so, also a question.
  const all = useMemo(
    () =>
      state.all.map((chat) => {
        const { busy, stopping } = chats[chat.id] ?? {};
        if (busy) return { ...chat, work: "making" as const };
        // It is about to be.
        return stopping && chat.work === "making" ? { ...chat, work: "stopped" as const } : chat;
      }),
    [state.all, chats],
  );
  return { ...state, all, store, project, chat: (state.openId && state.chats[state.openId]) || NONE };
}
export type Chats = ReturnType<typeof useChats>;
