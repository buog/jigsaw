import { MessageSquare } from "lucide-react";
import type { Ref } from "react";
import type { Board } from "@shared/board";
import type { OuterBoard } from "@shared/protocol";
import { ListRow } from "@/components/ListRow";
import { PromptField } from "@/components/PromptField";
import { ResizeHandle } from "@/components/ResizeHandle";
import { usePanelWidth } from "@/lib/usePanelWidth";
import { ChatThread } from "../chat/ChatThread";
import type { Chat } from "../chat/useChat";
import { BoardDetails } from "./BoardDetails";
import { PartDetails } from "./PartDetails";
import { MapDetails, TableDetails } from "./tables";
import type { BoardControls } from "./useBoardControls";

type Props = {
  boardId: string;
  board: Board;
  /** The boards around this one, nearest first. */
  outer: OuterBoard[];
  drawnInside: string[];
  drawingInside: string[];
  controls: BoardControls;
  chat: Chat;
  inputRef: Ref<HTMLTextAreaElement>;
  onAsk(question: string): void;
  onOpen(partId: string): void;
  onStop(partId: string): void;
  onOpenTable(partId: string, tableId: string): void;
  /** Every table of a database on this board, or of the one this is the map of. */
  onOpenAllTables(databaseId?: string): void;
};

/** Always explains what is on screen: the open part, or else the whole board. A chat takes its place. */
export function SidePanel(props: Props) {
  const { boardId, board, outer, controls, chat, inputRef, onAsk, onOpen, onOpenTable, onOpenAllTables } =
    props;
  const { drawnInside, drawingInside, onStop } = props;
  const { state, selected: part, told } = controls;
  const { width, setWidth, resetWidth } = usePanelWidth("side-panel-width");
  const subject = part?.name;
  const inChat = !subject && state.chatting;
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
      <div data-tauri-drag-region className="flex h-11 shrink-0 items-center px-4">
        <h2 className="truncate text-[16px] font-semibold">{subject ?? (inChat ? "Chat" : board.name)}</h2>
      </div>
      {part?.columns ? (
        <TableDetails key={part.id} boardId={boardId} table={part} onSelect={controls.select} />
      ) : part ? (
        <PartDetails
          key={part.id}
          boardId={boardId}
          board={board}
          part={part}
          flows={{
            flows: controls.partFlows,
            told: state.within ? told : undefined,
            playing: state.playing,
            onStart: (flow) => controls.startPartFlow(part.id, flow),
            onTogglePlay: controls.togglePlay,
          }}
          onSelect={controls.select}
          drawn={drawnInside.includes(part.id)}
          drawing={drawingInside.includes(part.id)}
          onOpen={onOpen}
          onStop={onStop}
          onOpenTable={(table) => onOpenTable(part.id, table)}
          onOpenAllTables={() => onOpenAllTables(part.id)}
        />
      ) : inChat ? (
        <ChatThread board={boardId} turns={chat.turns} />
      ) : board.map ? (
        <MapDetails board={board} onSelect={controls.select} onOpenAll={() => onOpenAllTables()} />
      ) : (
        <BoardDetails
          board={board}
          around={outer[0]}
          flows={{
            flows: board.flows,
            told,
            playing: state.playing,
            onStart: (flow) => controls.startFlow(flow),
            onTogglePlay: controls.togglePlay,
          }}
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
