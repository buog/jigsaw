import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_QUESTIONS } from "@shared/board";
import { isShared, projectName, rootId } from "@shared/board-id";
import type { Turn } from "@shared/chat";
import { useHidden } from "@/lib/useHidden";
import { usePanelWidth } from "@/lib/usePanelWidth";
import { useWindowHeight } from "@/lib/useWindowHeight";
import { BoardScreen } from "../board/BoardScreen";
import type { PanelTab } from "../board/SidePanel";
import { ChatLayer } from "../chat/ChatLayer";
import { halfHeight, roomFor } from "../chat/chat-size";
import type { OnScreen } from "../chat/chat-store";
import { useChats } from "../chat/useChats";
import { useChatSize } from "../chat/useChatSize";
import { useDrawings } from "../drawing/useDrawings";
import { useNews } from "../news/useNews";
import type { Navigation } from "../navigation/useNavigation";

/** The chat, and the board you are on. What it keeps here stays while you move between boards. */
export function ProjectScreen({ id, navigation }: { id: string; navigation: Navigation }) {
  const [onScreen, setOnScreen] = useState<OnScreen | null>(null);
  /** The last board there was, since there is none for a moment on the way to another. */
  const [last, setLast] = useState<OnScreen | null>(null);
  const [tab, setTab] = useState<PanelTab | null>(null);
  const [panelHidden, hidePanel] = useHidden("panel-hidden");
  const chats = useChats(rootId(id));
  const { store } = chats;
  const chatSizing = useChatSize(chats.chat.work?.state === "making");
  const closeChat = chatSizing.close;
  const panelSizing = usePanelWidth("side-panel-width");
  const windowHeight = useWindowHeight();
  const drawings = useDrawings();
  const arrive = useCallback(
    (now: OnScreen | null) => {
      setOnScreen(now);
      if (now) setLast(now);
      store.setScreen(
        now && {
          ...now,
          // What plays on the board has to be seen, so the chat steps aside.
          showFlow(flow) {
            const fits = now.showFlow(flow);
            if (fits) closeChat();
            return fits;
          },
        },
      );
    },
    [store, closeChat],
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
    if (turn.flow && onScreen.showFlow(turn.flow)) closeChat();
    else store.ask(`Show me the flow "${turn.offer ?? turn.flow?.title}"`);
  }
  useEffect(() => {
    if (waiting.current && waiting.current.place?.id === onScreen?.id) show(waiting.current);
  });

  async function openChat(chat: string | null) {
    await store.open(chat);
    chatSizing.open();
  }
  const news = useNews(rootId(id), id);
  return (
    // The title bar is above all of it.
    <div className="h-full pt-11">
      <div className="relative h-full">
        <BoardScreen
          key={id}
          id={id}
          navigation={navigation}
          onScreen={arrive}
          news={news}
          resume={onScreen?.id === id ? onScreen.part?.id : undefined}
          roomBelow={isShared(id) ? 0 : roomFor(chatSizing.size, windowHeight)}
          covered={chatSizing.size === "full"}
          panel={{
            chats: chats.all,
            onOpenChat: (chat) => void openChat(chat),
            // Without git, what the project is says more than why its changes are missing.
            tab: tab ?? (news.noGit ? "details" : "changes"),
            onTab: setTab,
            hidden: panelHidden,
            onHide: hidePanel,
            sizing: panelSizing,
          }}
        />
        {/* There is nothing to talk about until a project is drawn, and no code to ask about in a shared one. */}
        {last && !isShared(id) && (
          <ChatLayer
            chats={chats}
            sizing={chatSizing}
            projectName={projectName(rootId(id))}
            questions={last.board.questions.slice(0, MAX_QUESTIONS)}
            roomRight={onScreen && !panelHidden ? panelSizing.width : 0}
            halfHeight={halfHeight(windowHeight)}
            onShow={show}
          />
        )}
      </div>
    </div>
  );
}
