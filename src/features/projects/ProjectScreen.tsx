import { useState } from "react";
import { rootId } from "@shared/board-id";
import { BoardScreen } from "../board/BoardScreen";
import type { PanelTab } from "../board/SidePanel";
import { useChats, type OnScreen } from "../chat/useChats";
import type { Navigation } from "../navigation/useNavigation";

/** The board you are on. What it keeps here, the chat and the open tab, stays while you move between boards. */
export function ProjectScreen({ id, navigation }: { id: string; navigation: Navigation }) {
  const [onScreen, setOnScreen] = useState<OnScreen | null>(null);
  const [tab, setTab] = useState<PanelTab>("details");
  const chat = useChats(rootId(id), onScreen);
  return (
    <BoardScreen
      key={id}
      id={id}
      navigation={navigation}
      onScreen={setOnScreen}
      panel={{ chat, tab, onTab: setTab }}
    />
  );
}
