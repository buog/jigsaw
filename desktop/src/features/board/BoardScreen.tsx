import { TitleBar } from "../navigation/TitleBar";
import { pathTo } from "../navigation/path";
import type { OnScreen } from "../chat/useChats";
import type { Navigation } from "../navigation/useNavigation";
import { BoardView } from "./BoardView";
import { DrawingFailed, DrawingInProgress } from "../drawing/DrawingPage";
import { useDrawings } from "../drawing/useDrawings";
import { HOME } from "../navigation/history";
import type { ProjectNews } from "../news/useNews";
import type { PanelState } from "./SidePanel";
import { useBoard } from "./useBoard";

type Props = {
  id: string;
  navigation: Navigation;
  /** Hears which board and part there is to ask about, or null when there is none. */
  onScreen(now: OnScreen | null): void;
  panel: PanelState;
  news: ProjectNews;
  /** The part that was open, to open again when an update replaces the board. */
  resume?: string;
};

/** One board, whether it is ready, still being drawn, or failed. */
export function BoardScreen({ id, navigation, onScreen, panel, news, resume }: Props) {
  const { board, outer, drawnInside, drawingInside, job, error } = useBoard(id, news.updating);
  const drawings = useDrawings();
  const { names } = navigation.place;
  const name = names[names.length - 1];
  const path = pathTo(names, (level) => navigation.goToLevel(level));

  function stop() {
    // Leave first, since this page would have nothing to show.
    if (names.length > 1) navigation.goToLevel(names.length - 1);
    else if (navigation.canGoBack) navigation.goBack();
    else navigation.goTo(HOME);
    void drawings.stop(id);
  }

  if (board)
    return (
      <BoardView
        key={board.madeAt}
        id={id}
        board={board}
        outer={outer}
        path={path}
        drawnInside={drawnInside}
        drawingInside={drawingInside}
        navigation={navigation}
        onScreen={onScreen}
        panel={panel}
        news={news}
        resume={resume}
      />
    );
  return (
    <div className="relative h-full">
      <TitleBar navigation={navigation} crumbs={path} showsDrawing />
      {error ? (
        <DrawingFailed name={name} reason={error} onRetry={() => void drawings.redraw({ id, names })} />
      ) : (
        job && <DrawingInProgress boardId={id} name={name} job={job} onStop={stop} />
      )}
    </div>
  );
}
