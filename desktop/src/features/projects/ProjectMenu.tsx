import { cn } from "cn";
import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { isFolder, isShared, projectName, rootId } from "@shared/board-id";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Menu } from "@/components/Menu";
import { MenuItem } from "@/components/MenuItem";
import { Modal } from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { errorMessage } from "@shared/errors";
import { useDrawings } from "../drawing/useDrawings";
import { newProjects } from "../drawing/drawing";
import { DrawingItem } from "../drawing/DrawingItem";
import { HOME, projectPlace } from "../navigation/history";
import { AddProject } from "./AddProject";
import { useProjects } from "./useProjects";

type Props = {
  /** The board on screen. */
  boardId: string;
  /** Written on the button. Without it, the button is only an arrow, for beside the name. */
  name?: string;
};

/** Switches between projects, adds one, or removes the one on screen. */
export function ProjectMenu({ boardId, name }: Props) {
  const { projects } = useProjects();
  const drawings = useDrawings();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [problem, setProblem] = useState("");
  const current = rootId(boardId);

  async function remove() {
    const next = projects.find((p) => p.id !== current);
    try {
      await drawings.remove(current, next ? projectPlace(next.id) : HOME);
    } catch (e) {
      setProblem(errorMessage(e));
    }
  }
  const label = name ? `${name}, switch project` : "Switch project";
  return (
    <>
      <Menu
        align="start"
        wide
        trigger={
          <Button
            variant="ghost"
            size={name ? "sm" : "icon-xs"}
            className={cn("min-w-0", name ? "gap-1.5 px-2 text-[15px]" : "-ml-1.5 w-5 shrink-0")}
            aria-label={label}
          >
            {/* The room on the left keeps the tail of a "j" from being cut off. */}
            {name && <span className="-ml-1 truncate pl-1 font-semibold">{name}</span>}
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </Button>
        }
      >
        {projects.map(({ id, repo, folder }) => (
          <MenuItem key={id} title={folder ?? repo} onSelect={() => void drawings.open(projectPlace(id))}>
            <span className="truncate">{projectName(id)}</span>
            {id === current && <Check className="ml-auto size-3.5" />}
          </MenuItem>
        ))}
        {newProjects(drawings.all, projects).map((drawing) => (
          <DrawingItem
            key={drawing.place.id}
            drawing={drawing}
            onSelect={() => void drawings.open(drawing.place)}
          />
        ))}
        <DropdownMenuSeparator />
        <MenuItem onSelect={() => setAdding(true)}>
          <Plus className="size-3.5" />
          Add project
        </MenuItem>
        <MenuItem onSelect={() => setRemoving(true)}>
          <Trash2 className="size-3.5" />
          <span className="truncate">Remove {projectName(current)}</span>
        </MenuItem>
      </Menu>
      <ConfirmDialog
        open={removing}
        title={`Remove ${projectName(current)}?`}
        description={
          isShared(current)
            ? "It came in a picture, and can be opened from that again."
            : isFolder(current)
              ? "Its boards and chats are deleted. Your folder stays as it is."
              : "Its boards, its chats and the downloaded copy of its code are deleted. Nothing changes on GitHub."
        }
        action="Remove"
        deletes
        onOpenChange={setRemoving}
        onConfirm={() => void remove()}
      />
      {problem && (
        <Modal title="Could not remove it" onClose={() => setProblem("")}>
          <p className="mt-2 text-muted-foreground">{problem}</p>
        </Modal>
      )}
      {adding && (
        <Modal title="Add project" onClose={() => setAdding(false)}>
          <div className="mt-3">
            <AddProject onOpened={() => setAdding(false)} />
          </div>
        </Modal>
      )}
    </>
  );
}
