import { Maximize2, PanelBottom, X } from "lucide-react";
import { useRef } from "react";
import type { Turn } from "@shared/chat";
import { IconButton } from "@/components/IconButton";
import { LeftPanelIcon } from "@/components/PanelIcon";
import { useHidden } from "@/lib/useHidden";
import { ChatHistory } from "./ChatHistory";
import type { OpenSize } from "./chat-size";
import { ChatThread } from "./ChatThread";
import { MessageBox } from "./MessageBox";
import { NewChat } from "./NewChat";
import type { Chats } from "./useChats";
import { useChatKeys } from "./useChatKeys";

type Props = {
  chats: Chats;
  size: OpenSize;
  projectName: string;
  /** Offered in a new chat. */
  questions: string[];
  onSize(size: OpenSize): void;
  onClose(): void;
  /** Plays the flow of an answer on the board. */
  onShow(turn: Turn): void;
};

/** The open chat over the board, with all chats on its left. It lets the board shine through. */
export function ChatPanel(props: Props) {
  const { chats, size, projectName, questions, onSize, onClose, onShow } = props;
  const { store, openId, chat } = chats;
  const [historyHidden, hideHistory] = useHidden("chat-history-hidden");
  const panel = useRef<HTMLElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const full = size === "full";
  // The first Escape stops Claude, the next one closes the chat.
  const onEscape = () => (openId && chat.busy ? store.stop(openId) : onClose());
  useChatKeys({ panel, everywhere: full, onEscape, onFocus: () => input.current?.focus() });

  const title = openId ? (chat.title ?? chat.turns[0]?.question) : "New chat";
  return (
    <section
      ref={panel}
      // A dialog keeps keys such as Space from reaching the board it covers.
      role={full ? "dialog" : "region"}
      aria-label="Chat"
      data-chat
      className="frosted pointer-events-auto flex size-full overflow-hidden rounded-xl border shadow-xl animate-in fade-in duration-150"
    >
      {!historyHidden && (
        <ChatHistory
          chats={chats.all}
          openId={openId}
          onOpen={(id) => void store.open(id)}
          onClose={(id) => void store.close(id).catch(() => {})}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center gap-0.5 px-2">
          <IconButton
            icon={LeftPanelIcon}
            label={historyHidden ? "Show chats" : "Hide chats"}
            onClick={() => hideHistory(!historyHidden)}
          />
          <h2 title={title} className="mr-auto min-w-0 truncate px-2 font-medium">
            {title}
          </h2>
          <IconButton
            icon={full ? PanelBottom : Maximize2}
            label={full ? "Half height" : "Full height"}
            onClick={() => onSize(full ? "half" : "full")}
          />
          <IconButton
            icon={X}
            label="Close chat"
            shortcut={chat.busy ? undefined : "Esc"}
            onClick={onClose}
          />
        </header>
        {openId ? (
          <ChatThread key={openId} chats={chats} onShow={onShow} />
        ) : (
          <NewChat project={projectName} questions={questions} onAsk={(question) => store.ask(question)} />
        )}
        <div className="mx-auto w-full max-w-[720px] px-4 pt-2 pb-4">
          {/* What was typed belongs to the chat it was typed in. */}
          <MessageBox key={openId} chats={chats} inputRef={input} />
        </div>
      </div>
    </section>
  );
}
