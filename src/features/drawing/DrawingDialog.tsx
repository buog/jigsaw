import { Modal } from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { nameOf } from "./drawing";
import { DrawingProgress } from "./DrawingProgress";
import { useDrawings } from "./useDrawings";

/** How a drawing is going, over the board it was started from. */
export function DrawingDialog() {
  const { shown, hide, dismiss, redraw } = useDrawings();
  if (!shown) return null;
  if (shown.state === "failed")
    return (
      <Modal title={`Could not draw ${nameOf(shown)}`} onClose={() => dismiss(shown.place.id)}>
        <p role="alert" className="mt-1 text-muted-foreground select-text [overflow-wrap:anywhere]">
          {shown.error}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => dismiss(shown.place.id)}>
            Close
          </Button>
          <Button size="sm" onClick={() => void redraw(shown.place)}>
            Try again
          </Button>
        </div>
      </Modal>
    );
  return (
    <Modal title={`Drawing ${nameOf(shown)}`} onClose={hide}>
      <DrawingProgress
        boardId={shown.place.id}
        stage={shown.stage}
        filesRead={shown.filesRead}
        startedAt={shown.startedAt}
      />
      <div className="mt-4 flex justify-end">
        <Button size="sm" variant="outline" className="shadow-none" onClick={hide}>
          Keep browsing
        </Button>
      </div>
    </Modal>
  );
}
