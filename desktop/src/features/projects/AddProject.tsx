import { invoke } from "@tauri-apps/api/core";
import { FolderOpen } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "@shared/errors";
import { ErrorText } from "@/components/ErrorText";
import { PromptField } from "@/components/PromptField";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { useDrawings } from "../drawing/useDrawings";
import { projectPlace } from "../navigation/history";

/** Open a folder on this Mac, or a repository from GitHub. If it is new, Claude draws it first. */
export function AddProject({ onOpened }: { onOpened?(): void }) {
  const drawings = useDrawings();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fromGitHub, setFromGitHub] = useState(false);

  /** `find` gives the project's id, or null if the person changed their mind. */
  async function openProject(find: () => Promise<string | null>) {
    setBusy(true);
    setError("");
    try {
      const id = await find();
      if (!id) return;
      onOpened?.();
      await drawings.open(projectPlace(id));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function chooseFolder() {
    const path = await invoke<string | null>("choose_folder");
    return path && call("openFolder", { path });
  }

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        className="h-9 w-full text-[13px] font-normal shadow-none"
        disabled={busy}
        onClick={() => void openProject(chooseFolder)}
      >
        <FolderOpen className="size-3.5" />
        Choose a folder
      </Button>
      {fromGitHub ? (
        <PromptField
          autoFocus
          placeholder="owner/name or a link"
          label="GitHub repository, as owner/name or a link"
          submitLabel="Open"
          busy={busy}
          onSubmit={(repo): false => {
            void openProject(() => call("open", { repo }));
            return false;
          }}
        />
      ) : (
        <Button
          variant="ghost"
          className="h-9 w-full text-[13px] font-normal text-muted-foreground"
          onClick={() => setFromGitHub(true)}
        >
          Open from GitHub
        </Button>
      )}
      {error ? (
        <ErrorText className="px-1">{error}</ErrorText>
      ) : (
        <p className="px-1 text-[12px] text-muted-foreground">
          Claude reads the code. It skips secrets and files git ignores.
        </p>
      )}
    </div>
  );
}
