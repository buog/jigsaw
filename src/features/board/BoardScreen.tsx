import { TitleBar } from "../navigation/TitleBar";
import { pathTo } from "../navigation/path";
import type { Navigation } from "../navigation/useNavigation";
import { BoardView } from "./BoardView";
import { DrawingFailed, DrawingInProgress } from "../drawing/DrawingPage";
import { useDrawings } from "../drawing/useDrawings";
import { HOME } from "../navigation/history";
import { useBoard } from "./useBoard";

/** One board, whether it is ready, still being drawn, or failed. */
export function BoardScreen({ id, navigation }: { id: string; navigation: Navigation }) {
  const { board, outer, drawnInside, drawingInside, job, error } = useBoard(id);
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
