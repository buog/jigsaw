import { useEffect, useRef, useState } from "react";
import { rootId } from "@shared/board-id";
import { BoardScreen } from "../board/BoardScreen";
import type { PanelTab } from "../board/SidePanel";
import type { Turn } from "@shared/chat";
import { useChats, type OnScreen } from "../chat/useChats";
import { useDrawings } from "../drawing/useDrawings";
import { useNews } from "../news/useNews";
import type { Navigation } from "../navigation/useNavigation";

/** The board you are on. What it keeps here, the chat and the open tab, stays while you move between boards. */
export function ProjectScreen({ id, navigation }: { id: string; navigation: Navigation }) {
  const [onScreen, setOnScreen] = useState<OnScreen | null>(null);
  const [tab, setTab] = useState<PanelTab | null>(null);
  const chat = useChats(rootId(id), onScreen);
  const drawings = useDrawings();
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
      void chat.ask(`Show me the flow "${turn.offer ?? turn.flow?.title}"`);
  }
  useEffect(() => {
    if (waiting.current && waiting.current.place?.id === onScreen?.id) show(waiting.current);
  });
  const news = useNews(rootId(id), id);
  return (
    <BoardScreen
      key={id}
      id={id}
      navigation={navigation}
      onScreen={setOnScreen}
      news={news}
      resume={onScreen?.id === id ? onScreen.part?.id : undefined}
      // Without git, what the project is says more than why its changes are missing.
      panel={{ chat, show, tab: tab ?? (news.noGit ? "details" : "changes"), onTab: setTab }}
    />
  );
}
