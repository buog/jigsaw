import { Modal } from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { nameOf } from "./drawing";
import { useDrawings } from "./useDrawings";

/** Why a drawing failed. One that is going well needs no window of its own. */
export function FailureDialog() {
  const { shown, dismiss, redraw } = useDrawings();
  if (!shown) return null;
  const close = () => dismiss(shown.place.id);
  return (
    <Modal title={`Could not draw ${nameOf(shown)}`} onClose={close}>
      <p role="alert" className="mt-1 text-muted-foreground select-text [overflow-wrap:anywhere]">
        {shown.error}
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={close}>
          Close
        </Button>
        <Button size="sm" onClick={() => void redraw(shown.place)}>
          Try again
        </Button>
      </div>
    </Modal>
  );
}
