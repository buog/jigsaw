import { cn } from "cn";
import { useCallback, useEffect, useRef, useState } from "react";
import { rootId } from "@shared/board-id";
import type { Turn } from "@shared/chat";
import { IconButton } from "@/components/IconButton";
import { LeftPanelIcon } from "@/components/PanelIcon";
import { BoardScreen } from "../board/BoardScreen";
import type { PanelTab } from "../board/SidePanel";
import { ChatColumn } from "../chat/ChatColumn";
import type { OnScreen } from "../chat/chat-store";
import { useChats } from "../chat/useChats";
import { useDrawings } from "../drawing/useDrawings";
import { useNews } from "../news/useNews";
import type { Navigation } from "../navigation/useNavigation";

/** Whether a side is tucked away, remembered for next time. */
function useHidden(key: string) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(key) === "yes");
  function hide(to: boolean) {
    setHidden(to);
    localStorage.setItem(key, to ? "yes" : "no");
  }
  return [hidden, hide] as const;
}

/** The chat, and the board you are on. What it keeps here stays while you move between boards. */
export function ProjectScreen({ id, navigation }: { id: string; navigation: Navigation }) {
  const [onScreen, setOnScreen] = useState<OnScreen | null>(null);
  /** The last board there was, since there is none for a moment on the way to another. */
  const [last, setLast] = useState<OnScreen | null>(null);
  const [tab, setTab] = useState<PanelTab | null>(null);
  const [hidden, hide] = useHidden("chat-hidden");
  const [panelHidden, hidePanel] = useHidden("panel-hidden");
  const chats = useChats(rootId(id));
  const { store } = chats;
  const drawings = useDrawings();
  const arrive = useCallback(
    (now: OnScreen | null) => {
      setOnScreen(now);
      if (now) setLast(now);
      store.setScreen(now);
    },
    [store],
  );
  /** What to play once its board is on screen. */
  const waiting = useRef<Turn | null>(null);
  function show(turn: Turn) {
    if (!turn.place || !onScreen) return;
    if (turn.place.id !== onScreen.id) {
      waiting.current = turn;
      void drawings.open(turn.place);
      return;
    }
    waiting.current = null;
    // One that was never made, or that the board has outgrown, is made now.
    if (!turn.flow || !onScreen.showFlow(turn.flow))
      store.ask(`Show me the flow "${turn.offer ?? turn.flow?.title}"`);
  }
  useEffect(() => {
    if (waiting.current && waiting.current.place?.id === onScreen?.id) show(waiting.current);
  });

  async function openChat(chat: string | null) {
    hide(false);
    await store.open(chat);
  }
  const news = useNews(rootId(id), id);
  // There is nothing to talk about until a project is drawn.
  const chatting = !!last && !hidden;
  return (
    <div
      className={cn(
        // The title bar is above all of it.
        "flex h-full pt-11",
        // Room for the button of the chat.
        last && "[--window-buttons:106px]",
      )}
    >
      {last && (
        <div className="fixed top-0 left-[76px] z-30 flex h-11 items-center">
          <IconButton
            icon={LeftPanelIcon}
            label={hidden ? "Show chat" : "Hide chat"}
            onClick={() => hide(!hidden)}
          />
        </div>
      )}
      {chatting && (
        <ChatColumn
          chats={chats}
          subject={onScreen?.part?.name}
          questions={last.board.questions}
          onShow={show}
        />
      )}
      <div className="relative min-w-0 flex-1">
        <BoardScreen
          key={id}
          id={id}
          navigation={navigation}
          onScreen={arrive}
          news={news}
          resume={onScreen?.id === id ? onScreen.part?.id : undefined}
          panel={{
            chats: chats.all,
            onOpenChat: (chat) => void openChat(chat),
            // Without git, what the project is says more than why its changes are missing.
            tab: tab ?? (news.noGit ? "details" : "changes"),
            onTab: setTab,
            hidden: panelHidden,
            onHide: hidePanel,
          }}
        />
      </div>
    </div>
  );
}
