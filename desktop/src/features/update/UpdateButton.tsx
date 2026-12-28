import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useDrawings } from "../drawing/useDrawings";
import { useUpdate } from "./useUpdate";

/** Only there when a newer Jigsaw is out. One click installs it and opens Jigsaw again. */
export function UpdateButton() {
  const { version, installing, install } = useUpdate();
  const { all } = useDrawings();
  const [confirming, setConfirming] = useState(false);
  if (!version) return null;
  const drawing = all.some(({ state }) => state === "working");
  return (
    <>
      <Button
        size="xs"
        className="mr-1 shrink-0"
        title={`Installs Jigsaw ${version} and opens it again`}
        disabled={installing}
        onClick={() => (drawing ? setConfirming(true) : install())}
      >
        {installing && <LoaderCircle className="size-3.5 animate-spin" />}
        {installing ? "Installing" : "Update Jigsaw"}
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Stop drawing and update?"
        description="Jigsaw closes to update, which stops the drawing Claude is working on. You can start it again after."
        action="Update"
        onOpenChange={setConfirming}
        onConfirm={install}
      />
    </>
  );
}
