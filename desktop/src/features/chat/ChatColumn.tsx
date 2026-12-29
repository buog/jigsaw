import { ChevronLeft, Search } from "lucide-react";
import { useRef, useState } from "react";
import type { Turn } from "@shared/chat";
import { goesOn } from "@shared/chat";
import { IconButton } from "@/components/IconButton";
import { PromptField } from "@/components/PromptField";
import { ResizeHandle } from "@/components/ResizeHandle";
import { usePanelWidth } from "@/lib/usePanelWidth";
import { useShortcuts } from "@/lib/useShortcuts";
import { ChatHome } from "./ChatHome";
import { ChatThread } from "./ChatThread";
import { PastChats } from "./PastChats";
import type { Chats } from "./useChats";

type Props = {
  chats: Chats;
  /** The open part, which a question is then about. */
  subject?: string;
  /** Offered while no chat is open. */
  questions: string[];
  /** Plays the flow of an answer on the board. */
  onShow(turn: Turn): void;
};

/** The left side of a project: what is going on, or the open chat. It stays while you move between boards. */
export function ChatColumn({ chats, subject, questions, onShow }: Props) {
  const { store, openId, chat } = chats;
  const [searching, setSearching] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const { width, setWidth, resetWidth } = usePanelWidth("chat-width");
  useShortcuts({ "cmd+k": () => input.current?.focus() });

  function open(id: string | null) {
    setSearching(false);
    void store.open(id);
  }
  const title = searching ? "All chats" : openId ? (chat.title ?? chat.turns[0]?.question) : "Chats";
  const changing = openId && (goesOn(chat.work) || chat.work?.state === "making");
  const placeholder = changing
    ? `Add to “${chat.work?.title}”`
    : openId
      ? "Reply"
      : subject
        ? `Ask or change something about ${subject}`
        : "Ask, or say what to change";
  return (
    <aside style={{ width }} className="relative flex shrink-0 flex-col border-r bg-card">
      <ResizeHandle side="right" label="Resize chat" width={width} onResize={setWidth} onReset={resetWidth} />
      <header className="mb-1 flex h-11 shrink-0 items-center gap-0.5 px-2">
        {(openId || searching) && (
          <IconButton icon={ChevronLeft} label="Back to all" onClick={() => open(null)} />
        )}
        <h2 title={title} className="mr-auto min-w-0 truncate px-2 font-medium">
          {title}
        </h2>
        {!searching && <IconButton icon={Search} label="Find a chat" onClick={() => setSearching(true)} />}
      </header>
      {searching ? (
        <PastChats chats={chats.all} onOpen={open} />
      ) : openId ? (
        <ChatThread key={openId} chats={chats} onShow={onShow} />
      ) : (
        <ChatHome
          chats={chats.all}
          questions={questions}
          onOpen={open}
          onAsk={(question) => store.ask(question)}
        />
      )}
      {!searching && (
        <div className="p-3">
          <PromptField
            // What was typed belongs to the chat it was typed in.
            key={openId}
            multiline
            initialText={store.unsentText()}
            onText={store.keepText}
            inputRef={input}
            placeholder={placeholder}
            submitLabel="Send"
            working={chat.busy}
            onSubmit={(text) => {
              if (!store.canAsk()) return false;
              store.ask(text);
            }}
            onStop={() => openId && store.stop(openId)}
          />
        </div>
      )}
    </aside>
  );
}
