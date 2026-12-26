import { cn } from "cn";
import { ChevronLeft, MessageSquare } from "lucide-react";
import type { Ref } from "react";
import type { Board } from "@shared/board";
import { IconButton } from "@/components/IconButton";
import { ListRow } from "@/components/ListRow";
import { PromptField } from "@/components/PromptField";
import { ResizeHandle } from "@/components/ResizeHandle";
import { usePanelWidth } from "@/lib/usePanelWidth";
import { ChatThread } from "../chat/ChatThread";
import type { Chat } from "../chat/useChat";
import { BoardDetails } from "./BoardDetails";
import { GroupDetails } from "./GroupDetails";
import { PartDetails } from "./PartDetails";
import type { BoardControls } from "./useBoardControls";

type Props = {
  boardId: string;
  board: Board;
  controls: BoardControls;
  /** How much of the window the sidebar has. */
  roomTaken: number;
  chat: Chat;
  inputRef: Ref<HTMLTextAreaElement>;
  onAsk(question: string): void;
  onOpen(partId: string): void;
};

/** Always explains what is on screen: the open part or group, or else the whole board. A chat takes its place. */
export function SidePanel({ boardId, board, controls, roomTaken, chat, inputRef, onAsk, onOpen }: Props) {
  const { state, selected: part, group, flows, told } = controls;
  const { width, setWidth, resetWidth } = usePanelWidth("side-panel-width", roomTaken);
  const subject = part?.name ?? group?.label;
  const inChat = !subject && state.chatting;
  const behind = part && group ? group.label : subject && state.chatting ? "chat" : board.name;
  const lastTurn = chat.turns[chat.turns.length - 1];

  return (
    <aside style={{ width }} className="relative flex shrink-0 flex-col border-l bg-card">
      <ResizeHandle
        label="Resize panel"
        width={width}
        onResize={setWidth}
        onReset={resetWidth}
        onDone={controls.lookAtSelected}
      />
      <div data-tauri-drag-region className="flex h-11 shrink-0 items-center gap-1 px-2">
        {(subject || inChat) && (
          <IconButton
            icon={ChevronLeft}
            label={`Back to ${behind}`}
            shortcut="Esc"
            onClick={inChat ? controls.closeChat : controls.goBack}
          />
        )}
        <h2 className={cn("truncate text-[16px] font-semibold", !subject && !inChat && "pl-2")}>
          {subject ?? (inChat ? "Chat" : board.name)}
        </h2>
      </div>
      {part ? (
        <PartDetails
          key={part.id}
          boardId={boardId}
          board={board}
          part={part}
          onSelect={controls.select}
          onOpen={onOpen}
        />
      ) : group ? (
        <GroupDetails
          key={group.id}
          board={board}
          group={group}
          flows={{
            flows,
            told,
            playing: state.playing,
            onStart: (flow) => controls.startFlow(group.id, flow),
            onTogglePlay: controls.togglePlay,
          }}
          onSelect={controls.select}
        />
      ) : inChat ? (
        <ChatThread board={boardId} turns={chat.turns} />
      ) : (
        <BoardDetails
          board={board}
          onSelect={controls.select}
          onSelectGroup={controls.toggleGroup}
          onAsk={onAsk}
        />
      )}
      <div className="space-y-1 p-3">
        {lastTurn && !inChat && (
          <ListRow aria-label="Show chat" onClick={controls.showChat}>
            <MessageSquare className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate text-muted-foreground">{lastTurn.question}</span>
          </ListRow>
        )}
        <PromptField
          multiline
          inputRef={inputRef}
          placeholder={subject ? `Ask about ${subject}` : "Ask or describe a fix"}
          submitLabel="Send"
          busy={chat.busy}
          onSubmit={onAsk}
          onStop={chat.stop}
        />
      </div>
    </aside>
  );
}
