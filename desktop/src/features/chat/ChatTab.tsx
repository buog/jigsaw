import { History, Plus } from "lucide-react";
import { useState, type RefObject } from "react";
import type { Turn } from "@shared/chat";
import { IconButton } from "@/components/IconButton";
import { ListRow } from "@/components/ListRow";
import { PromptField } from "@/components/PromptField";
import { Section } from "@/components/Section";
import { ChatThread } from "./ChatThread";
import { PastChats } from "./PastChats";
import type { Chats } from "./useChats";

type Props = {
  project: string;
  chat: Chats;
  /** Plays the flow of an answer on the board. */
  onShow(turn: Turn): void;
  /** The open part, which a question is then about. */
  subject?: string;
  /** Offered in a new chat. */
  questions: string[];
  inputRef: RefObject<HTMLTextAreaElement | null>;
};

/** A chat about the project. It stays while you move between its boards. */
export function ChatTab({ project, chat, onShow, subject, questions, inputRef }: Props) {
  /** Whether the list of past chats is shown in place of the open one. */
  const [listing, setListing] = useState(false);
  function ask(question: string) {
    setListing(false);
    void chat.ask(question);
  }
  function startNew() {
    setListing(false);
    chat.startNew();
    inputRef.current?.focus();
  }
  return (
    <>
      <div className="mb-2 flex shrink-0 items-center gap-0.5 pr-2 pl-4">
        <h2 className="mr-auto min-w-0 truncate pr-2 font-medium">
          {listing ? "Past chats" : (chat.turns[0]?.question ?? "New chat")}
        </h2>
        <IconButton
          icon={History}
          label="Past chats"
          aria-pressed={listing}
          variant={listing ? "secondary" : "ghost"}
          onClick={() => setListing(!listing)}
        />
        <IconButton icon={Plus} label="New chat" onClick={startNew} />
      </div>
      {listing ? (
        <PastChats
          project={project}
          openId={chat.openId}
          onOpen={async (id) => {
            await chat.open(id);
            setListing(false);
          }}
        />
      ) : chat.turns.length ? (
        <ChatThread key={chat.openId} board={project} turns={chat.turns} busy={chat.busy} onShow={onShow} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 [&>:first-child]:mt-auto">
          {chat.openId === null && questions.length > 0 && (
            <Section title="Questions to ask">
              <div className="-mx-2">
                {questions.map((question) => (
                  <ListRow key={question} onClick={() => ask(question)}>
                    {question}
                  </ListRow>
                ))}
              </div>
            </Section>
          )}
        </div>
      )}
      <div className="p-3">
        <PromptField
          multiline
          initialText={chat.unsentText()}
          onText={chat.keepText}
          inputRef={inputRef}
          placeholder={subject ? `Ask about ${subject}` : "Ask or describe a fix"}
          submitLabel="Send"
          busy={chat.busy}
          onSubmit={ask}
          onStop={chat.stop}
        />
      </div>
    </>
  );
}
