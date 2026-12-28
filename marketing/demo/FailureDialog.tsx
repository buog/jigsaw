import { Modal } from "@/components/Modal";
import { useDrawings } from "@/features/drawing/useDrawings";
import { DownloadButton } from "./GetApp";

/** Stands in for the window that says why a drawing failed. The demo cannot draw at all. */
export function FailureDialog() {
  const { shown, dismiss } = useDrawings();
  if (!shown) return null;
  return (
    <Modal title="Draw it in the app" onClose={() => dismiss(shown.place.id)}>
      <p className="mt-1 mb-4 text-muted-foreground">
        This is a saved drawing. In the app, Claude reads your code and draws it.
      </p>
      <DownloadButton />
    </Modal>
  );
}
