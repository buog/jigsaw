import type { Ref } from "react";
import type { Turn } from "@shared/chat";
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
  /** Whether the list of past chats is shown in place of the open one. */
  listing: boolean;
  onListing(listing: boolean): void;
  inputRef: Ref<HTMLTextAreaElement>;
};

/** A chat about the project. It stays while you move between its boards. */
export function ChatTab({ project, chat, onShow, subject, questions, listing, onListing, inputRef }: Props) {
  function ask(question: string) {
    onListing(false);
    void chat.ask(question);
  }
  return (
    <>
      {listing ? (
        <PastChats
          project={project}
          openId={chat.openId}
          onOpen={async (id) => {
            await chat.open(id);
            onListing(false);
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
