import { TitleBar } from "../navigation/TitleBar";
import { pathTo } from "../navigation/path";
import type { OnScreen } from "../chat/chat-store";
import type { Navigation } from "../navigation/useNavigation";
import { BoardView } from "./BoardView";
import { BoardDamaged, DrawingFailed, DrawingInProgress } from "../drawing/DrawingPage";
import { useDrawings } from "../drawing/useDrawings";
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
  /** What the chat covers at the bottom of the board. */
  roomBelow: number;
  /** Whether the chat covers all of the board. */
  covered: boolean;
};

/** One board, whether it is ready, still being drawn, or failed. */
export function BoardScreen(props: Props) {
  const { id, navigation, onScreen, panel, news, resume, roomBelow, covered } = props;
  const { board, damaged, outer, drawnInside, drawingInside, job, error } = useBoard(id, news.updating);
  const drawings = useDrawings();
  const { names } = navigation.place;
  const name = names[names.length - 1];
  const redraw = () => void drawings.redraw({ id, names });
  const path = pathTo(names, (level) => navigation.goToLevel(level));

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
        roomBelow={roomBelow}
        covered={covered}
      />
    );
  return (
    <div className="relative h-full">
      <TitleBar navigation={navigation} crumbs={path} empty={covered} showsDrawing />
      {error ? (
        <DrawingFailed name={name} reason={error} onRetry={redraw} />
      ) : job ? (
        <DrawingInProgress boardId={id} name={name} job={job} />
      ) : (
        damaged && <BoardDamaged name={name} onDraw={redraw} />
      )}
    </div>
  );
}
