import { invoke } from "@tauri-apps/api/core";
import { FolderOpen } from "lucide-react";
import { useRef, useState } from "react";
import { errorMessage } from "@shared/errors";
import { ErrorText } from "@/components/ErrorText";
import { PromptField } from "@/components/PromptField";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { useDroppedFiles } from "@/lib/useDroppedFiles";
import { useDrawings } from "../drawing/useDrawings";
import { projectPlace } from "../navigation/history";
import { openPicture } from "../share/picture";

/** Open a folder on this computer, or a repository from GitHub. If it is new, Claude draws it first. A picture of a board needs no drawing. */
export function AddProject({ onOpened }: { onOpened?(): void }) {
  const drawings = useDrawings();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fromGitHub, setFromGitHub] = useState(false);
  const pictures = useRef<HTMLInputElement>(null);
  const over = useDroppedFiles(([file]) => file && void openProject(() => openPicture(file)));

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
          onSubmit={(repo) => void openProject(() => call("open", { repo }))}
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
      <Button
        variant="ghost"
        className="h-9 w-full text-[13px] font-normal text-muted-foreground"
        disabled={busy}
        onClick={() => pictures.current?.click()}
      >
        {over ? "Drop it to open the board" : "Open a shared picture"}
      </Button>
      <input
        ref={pictures}
        type="file"
        accept="image/png"
        hidden
        onChange={(e) => {
          const [file] = e.target.files ?? [];
          // So that the same one can be picked again.
          e.target.value = "";
          if (file) void openProject(() => openPicture(file));
        }}
      />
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
