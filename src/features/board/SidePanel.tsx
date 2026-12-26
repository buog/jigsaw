import { ChevronLeft } from "lucide-react";
import { cn } from "cn";
import type { Ref } from "react";
import type { Board, Group, Part } from "@shared/board";
import { IconButton } from "@/components/IconButton";
import { PromptField } from "@/components/PromptField";
import { ResizeHandle } from "@/components/ResizeHandle";
import { usePanelWidth } from "@/lib/usePanelWidth";
import { ChatThread } from "../chat/ChatThread";
import type { Chat } from "../chat/useChat";
import { GroupDetails } from "./GroupDetails";
import { PartDetails } from "./PartDetails";

type Props = {
  boardId: string;
  board: Board;
  /** Shows this part's details in place of the conversation. */
  part: Part | null;
  /** Shows this group's details, unless a part is shown. */
  group: Group | null;
  /** How much of the window the sidebar has. */
  roomTaken: number;
  chat: Chat;
  inputRef: Ref<HTMLTextAreaElement>;
  onAsk(question: string): void;
  onSelect(partId: string): void;
  onOpen(partId: string): void;
  /** Closes the part or group. */
  onBack(): void;
  /** Called after the panel was dragged to a new width. */
  onResized(): void;
};

/** Always there: the conversation about the board, or the part or group in front of it. */
export function SidePanel({
  boardId,
  board,
  part,
  group,
  roomTaken,
  chat,
  inputRef,
  onAsk,
  onSelect,
  onOpen,
  onBack,
  onResized,
}: Props) {
  const subject = part?.name ?? group?.label;
  const { width, setWidth, resetWidth } = usePanelWidth("side-panel-width", roomTaken);
  return (
    <aside style={{ width }} className="relative flex shrink-0 flex-col border-l bg-card">
      <ResizeHandle
        label="Resize panel"
        width={width}
        onResize={setWidth}
        onReset={resetWidth}
        onDone={onResized}
      />
      <div data-tauri-drag-region className="flex h-11 shrink-0 items-center gap-1 px-2">
        {subject && (
          <IconButton
            icon={ChevronLeft}
            label={`Back to ${part && group ? group.label : "chat"}`}
            shortcut="Esc"
            onClick={onBack}
          />
        )}
        <h2 className={cn("truncate text-[16px] font-semibold", !subject && "pl-2")}>{subject ?? "Chat"}</h2>
      </div>
      {part ? (
        <PartDetails
          key={part.id}
          boardId={boardId}
          board={board}
          part={part}
          onSelect={onSelect}
          onOpen={onOpen}
        />
      ) : group ? (
        <GroupDetails key={group.id} board={board} group={group} onSelect={onSelect} />
      ) : (
        <ChatThread board={boardId} turns={chat.turns} suggestions={board.questions} onAsk={onAsk} />
      )}
      <div className="p-3">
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
