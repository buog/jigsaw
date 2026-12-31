import { cn } from "cn";
import { workIn, type Turn } from "@shared/chat";
import { useShortcuts } from "@/lib/useShortcuts";
import { AskBar } from "./AskBar";
import { closedHint, goingOn, hintFor } from "./ask-bar";
import { ChatPanel } from "./ChatPanel";
import { CommitDialog } from "./CommitDialog";
import type { Chats } from "./useChats";
import type { useChatSize } from "./useChatSize";

type Props = {
  chats: Chats;
  sizing: ReturnType<typeof useChatSize>;
  projectName: string;
  questions: string[];
  /** The width of the panel on the right, which only a full chat covers. */
  roomRight: number;
  halfHeight: number;
  onShow(turn: Turn): void;
};

/** The chat over the board: a box to ask in that is always there, and what it opens into. */
export function ChatLayer({ chats, sizing, roomRight, halfHeight, ...rest }: Props) {
  const { store, openId, chat } = chats;
  const subject = chats.whole ? undefined : chats.subject;
  const { size, open, close, pick } = sizing;
  useShortcuts({ "cmd+k": size === "closed" ? open : undefined });
  const draft = store.draft().text.trim();
  const full = size === "full";
  const now = goingOn(chats.chats, chats.all);
  // Its title is already there when it is the one that goes on.
  const hint = (now?.id === openId ? hintFor : closedHint)(openId ? chat : null, subject);
  const { committing } = chats;
  const toCommit = committing && workIn(chats.chats[committing.id] ?? {}, committing.copy);
  return (
    <div
      style={full ? undefined : { right: roomRight, height: size === "half" ? halfHeight : undefined }}
      className={cn("absolute inset-x-0 bottom-0 z-40 p-3", full ? "top-0 pt-0" : "pointer-events-none")}
      onPointerDown={(e) => full && e.target === e.currentTarget && close()}
    >
      {size === "closed" ? (
        <AskBar
          text={draft || hint}
          isDraft={!!draft}
          goingOn={now}
          onAsk={open}
          onOpen={(id) => void store.open(id).then(open)}
        />
      ) : (
        <ChatPanel {...rest} chats={chats} size={size} onSize={pick} onClose={close} />
      )}
      {committing && (committing.folder || toCommit) && (
        <CommitDialog
          what={committing}
          title={committing.folder?.message ?? toCommit?.title ?? ""}
          store={store}
          onClose={store.closeCommit}
        />
      )}
    </div>
  );
}
