import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { isMac } from "@/lib/platform";
import { useDrawings } from "../drawing/useDrawings";
import { useUpdate } from "./useUpdate";

/** Only there when a newer Jigsaw is out. One click installs it and opens Jigsaw again. */
export function UpdateButton() {
  const { version, installing, downloaded, install } = useUpdate();
  const { all } = useDrawings();
  const [confirming, setConfirming] = useState(false);
  if (!version) return null;
  const hint = !installing
    ? `Installs Jigsaw ${version} and opens it again`
    : downloaded < 100
      ? `Downloading Jigsaw ${version}`
      : `Jigsaw opens again by itself.${isMac() ? " Your Mac may ask for your password first." : ""}`;
  const drawing = all.some(({ state }) => state === "working");
  return (
    <>
      <Button
        size="xs"
        className="mr-1 shrink-0 tabular-nums"
        title={hint}
        // Not disabled, which would dim the percentage and hide the hint.
        aria-disabled={installing}
        onClick={() => !installing && (drawing ? setConfirming(true) : install())}
      >
        {installing && <LoaderCircle className="size-3.5 animate-spin" />}
        {!installing ? "Update Jigsaw" : downloaded < 100 ? `Downloading ${downloaded}%` : "Installing"}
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
