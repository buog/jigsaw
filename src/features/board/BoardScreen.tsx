import { Sidebar } from "../navigation/Sidebar";
import { TitleBar } from "../navigation/TitleBar";
import type { Navigation } from "../navigation/useNavigation";
import { BoardView } from "./BoardView";
import { DrawingFailed, DrawingInProgress } from "../drawing/DrawingPage";
import { useBoard } from "./useBoard";

/** One board, whether it is ready, still being drawn, or failed. */
export function BoardScreen({ id, navigation }: { id: string; navigation: Navigation }) {
  const { board, outer, drawnInside, drawingInside, job, error, retry } = useBoard(id);
  const name = navigation.place.names[navigation.place.names.length - 1];

  if (board)
    return (
      <BoardView
        key={board.madeAt}
        id={id}
        board={board}
        outer={outer}
        drawnInside={drawnInside}
        drawingInside={drawingInside}
        navigation={navigation}
      />
    );
  return (
    <div className="flex h-full">
      <Sidebar boardId={id} project={navigation.place.names[0]!} />
      <div className="relative min-w-0 flex-1">
        <TitleBar navigation={navigation} besideSidebar />
        {error ? (
          <DrawingFailed name={name} reason={error} onRetry={retry} />
        ) : (
          job && <DrawingInProgress boardId={id} name={name} job={job} />
        )}
      </div>
    </div>
  );
}
