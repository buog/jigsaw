import { History, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { rootId } from "@shared/board-id";
import { IconButton } from "@/components/IconButton";
import type { Board } from "@shared/board";
import type { OuterBoard } from "@shared/protocol";
import { Tabs } from "@/components/Tabs";
import { ResizeHandle } from "@/components/ResizeHandle";
import { usePanelWidth } from "@/lib/usePanelWidth";
import { useShortcuts } from "@/lib/useShortcuts";
import { ChatTab } from "../chat/ChatTab";
import type { Turn } from "@shared/chat";
import type { Chats } from "../chat/useChats";
import { BoardDetails } from "./BoardDetails";
import { FlowsTab } from "./FlowsTab";
import { PartDetails } from "./PartDetails";
import { MapDetails, TableDetails } from "./tables";
import { ChangesTab } from "../news/ChangesTab";
import type { Comparison } from "../news/useComparison";
import type { ProjectNews } from "../news/useNews";
import type { BoardControls } from "./useBoardControls";

export type PanelTab = "changes" | "details" | "flows" | "chat";
export type PanelState = {
  chat: Chats;
  /** Plays the flow of an answer on the board. */
  show(turn: Turn): void;
  tab: PanelTab;
  onTab(tab: PanelTab): void;
};

type Props = {
  boardId: string;
  board: Board;
  /** The boards around this one, nearest first. */
  outer: OuterBoard[];
  drawnInside: string[];
  drawingInside: string[];
  controls: BoardControls;
  panel: PanelState;
  news: ProjectNews;
  comparison: Comparison;
  onOpen(partId: string): void;
  onStop(partId: string): void;
  onOpenTable(partId: string, tableId: string): void;
  /** Every table of a database on this board, or of the one this is the map of. */
  onOpenAllTables(databaseId?: string): void;
};

/** Explains what is on screen, the open part or else the whole board. Flows and the chat have tabs of their own. */
export function SidePanel(props: Props) {
  const { boardId, board, outer, controls, onOpen, onOpenTable, onOpenAllTables } = props;
  const { drawnInside, drawingInside, onStop } = props;
  const { selected: part } = controls;
  const { chat, onTab } = props.panel;
  /** A table map has neither flows nor changes, and a folder without git has no changes. */
  const has = { changes: props.news.exists && !board.map, flows: board.flows.length > 0 };
  const { tab: wanted } = props.panel;
  const tab = (wanted === "changes" || wanted === "flows") && !has[wanted] ? "details" : wanted;
  const [listing, setListing] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const chatting = tab === "chat";
  const { width, setWidth, resetWidth } = usePanelWidth("side-panel-width");

  function openChat() {
    onTab("chat");
    // The box is only there once the tab is.
    requestAnimationFrame(() => input.current?.focus());
  }
  function startNew() {
    setListing(false);
    chat.startNew();
    input.current?.focus();
  }
  useShortcuts({ "cmd+k": openChat });

  return (
    <aside style={{ width }} className="relative flex shrink-0 flex-col border-l bg-card">
      <ResizeHandle
        label="Resize panel"
        width={width}
        onResize={setWidth}
        onReset={resetWidth}
        onDone={controls.lookAtSelected}
      />
      <div data-tauri-drag-region className="mb-3 flex h-11 shrink-0 items-center gap-0.5 border-b pr-2 pl-4">
        <Tabs
          label="Right side"
          tabs={[
            ...(has.changes ? [{ id: "changes" as const, name: "Changes" }] : []),
            { id: "details", name: "Description" },
            ...(has.flows ? [{ id: "flows" as const, name: "Flows" }] : []),
            { id: "chat", name: "Chat" },
          ]}
          current={tab}
          onSelect={(next) => (next === "chat" ? openChat() : onTab(next))}
        />
        {chatting && (
          <div className="ml-auto flex shrink-0 gap-0.5 pl-2">
            <IconButton
              icon={History}
              label="Past chats"
              aria-pressed={listing}
              variant={listing ? "secondary" : "ghost"}
              onClick={() => setListing(!listing)}
            />
            <IconButton icon={Plus} label="New chat" onClick={startNew} />
          </div>
        )}
      </div>
      {tab === "details" && (
        <h2 className="mb-1 px-4 text-[16px] leading-6 font-semibold">{part?.name ?? board.name}</h2>
      )}
      {chatting ? (
        <ChatTab
          project={rootId(boardId)}
          chat={chat}
          onShow={props.panel.show}
          subject={part?.name}
          questions={board.questions}
          listing={listing}
          onListing={setListing}
          inputRef={input}
        />
      ) : tab === "changes" ? (
        <ChangesTab
          boardId={boardId}
          board={board}
          inside={outer.length > 0}
          news={props.news}
          comparison={props.comparison}
          onCompare={controls.compare}
          onClose={controls.goBack}
        />
      ) : tab === "flows" ? (
        <FlowsTab part={part} controls={controls} />
      ) : part?.columns ? (
        <TableDetails key={part.id} boardId={boardId} table={part} onSelect={controls.select} />
      ) : part ? (
        <PartDetails
          key={part.id}
          boardId={boardId}
          board={board}
          part={part}
          onSelect={controls.select}
          drawn={drawnInside.includes(part.id)}
          drawing={drawingInside.includes(part.id)}
          onOpen={onOpen}
          onStop={onStop}
          onOpenTable={(table) => onOpenTable(part.id, table)}
          onOpenAllTables={() => onOpenAllTables(part.id)}
        />
      ) : board.map ? (
        <MapDetails board={board} onSelect={controls.select} onOpenAll={() => onOpenAllTables()} />
      ) : (
        <BoardDetails board={board} around={outer[0]} />
      )}
    </aside>
  );
}
