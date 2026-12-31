import { Search, SquarePen, X } from "lucide-react";
import { useState } from "react";
import type { ChatSummary } from "@shared/chat";
import { IconButton } from "@/components/IconButton";
import { ListRow } from "@/components/ListRow";
import { listChats, parseView, viewText, type ListView } from "./chat-list";
import { ChatRow } from "./ChatRow";
import { ListViewMenu } from "./ListViewMenu";
import { PastChats } from "./PastChats";

const VIEW_KEY = "chat-list";

type Props = {
  chats: ChatSummary[];
  openId: string | null;
  onOpen(id: string | null): void;
  onClose(id: string): void;
};

/** The left side of the chat: a new one, and every chat about this project. */
export function ChatHistory({ chats, openId, onOpen, onClose }: Props) {
  const [view, setView] = useState(() => parseView(localStorage.getItem(VIEW_KEY)));
  const [searching, setSearching] = useState(false);
  const listed = listChats(chats, view);
  function show(to: ListView) {
    setView(to);
    localStorage.setItem(VIEW_KEY, viewText(to));
  }
  return (
    <nav aria-label="Chats" className="flex w-56 shrink-0 flex-col border-r">
      <div className="p-2">
        <ListRow className={openId ? undefined : "bg-foreground/8"} onClick={() => onOpen(null)}>
          <SquarePen className="size-4" />
          New chat
        </ListRow>
      </div>
      <div className="flex items-center justify-between px-4 pb-1">
        {searching ? <span /> : <ListViewMenu view={view} onChange={show} />}
        <IconButton
          icon={searching ? X : Search}
          label={searching ? "Stop searching" : "Find a chat"}
          onClick={() => setSearching(!searching)}
        />
      </div>
      {searching ? (
        <PastChats chats={chats} openId={openId} onOpen={onOpen} onClose={onClose} />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {!listed.length && (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <p>{chats.length ? "No open chats" : "No chats yet"}</p>
            </div>
          )}
          <div className="-mx-2">
            {listed.map((chat) => (
              <ChatRow
                key={chat.id}
                chat={chat}
                current={chat.id === openId}
                onOpen={onOpen}
                onClose={onClose}
              />
            ))}
          </div>
        </div>
      )}
    </nav>
  );
}
