import { Search } from "lucide-react";
import { useState } from "react";
import type { ChatSummary } from "@shared/chat";
import { Section } from "@/components/Section";
import { TextInput } from "@/components/TextInput";
import { byDay } from "./by-day";
import { ChatRow } from "./ChatRow";

type Props = { chats: ChatSummary[]; onOpen(id: string): void };

/** Every chat about this project, to find one again. */
export function PastChats({ chats, onOpen }: Props) {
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
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
        {!found.length && (
          <p className="text-muted-foreground">{chats.length ? "Nothing found." : "No chats yet."}</p>
        )}
        {byDay(found).map(({ day, chats: used }) => (
          <Section key={day} title={day}>
            <div className="-mx-2">
              {used.map((chat) => (
                <ChatRow key={chat.id} chat={chat} onOpen={onOpen} />
              ))}
            </div>
          </Section>
        ))}
      </div>
    </>
  );
}
