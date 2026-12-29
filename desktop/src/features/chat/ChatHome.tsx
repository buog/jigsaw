import { useState } from "react";
import type { ChatSummary } from "@shared/chat";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { listChats, parseView, viewText, type ListView } from "./chat-list";
import { ChatRow } from "./ChatRow";
import { ListViewMenu } from "./ListViewMenu";

const VIEW_KEY = "chat-list";

type Props = {
  chats: ChatSummary[];
  questions: string[];
  onOpen(id: string): void;
  onAsk(question: string): void;
};

/** What is going on in the project. Whatever is finished leaves this list, unless all chats are shown. */
export function ChatHome({ chats, questions, onOpen, onAsk }: Props) {
  const [view, setView] = useState(() => parseView(localStorage.getItem(VIEW_KEY)));
  const groups = listChats(chats, view);
  function show(to: ListView) {
    setView(to);
    localStorage.setItem(VIEW_KEY, viewText(to));
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-1">
      {chats.length > 0 && (
        <div className="space-y-2">
          <ListViewMenu view={view} onChange={show} />
          {!groups.length && <p className="text-muted-foreground">Nothing open.</p>}
          {groups.map(({ day, chats: listed }) => (
            <Section key={day ?? ""} title={day}>
              <div className="-mx-2">
                {listed.map((chat) => (
                  <ChatRow key={chat.id} chat={chat} onOpen={onOpen} />
                ))}
              </div>
            </Section>
          ))}
        </div>
      )}
      {!groups.length && questions.length > 0 && (
        <div className="mt-auto">
          <Section title="Questions to ask">
            <div className="-mx-2">
              {questions.map((question) => (
                <ListRow key={question} onClick={() => onAsk(question)}>
                  {question}
                </ListRow>
              ))}
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}
