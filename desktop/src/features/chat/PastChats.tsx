import { Search } from "lucide-react";
import { useState } from "react";
import type { ChatSummary } from "@shared/chat";
import { TextInput } from "@/components/TextInput";
import { ChatRow } from "./ChatRow";

type Props = {
  chats: ChatSummary[];
  openId: string | null;
  onOpen(id: string): void;
  onClose(id: string): void;
};

/** Every chat about this project, to find one again. */
export function PastChats({ chats, openId, onOpen, onClose }: Props) {
  const [text, setText] = useState("");
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const found = chats.filter(({ title, about = "" }) => {
    const all = `${title} ${about}`.toLowerCase();
    return words.every((word) => all.includes(word));
  });
  return (
    <>
      <div className="px-3 pb-3">
        <TextInput autoFocus icon={Search} value={text} onChange={setText} placeholder="Find a chat" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {!found.length && (
          <p className="text-muted-foreground">{chats.length ? "Nothing found." : "No chats yet."}</p>
        )}
        <div className="-mx-2">
          {found.map((chat) => (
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
    </>
  );
}
