import { SquareArrowOutUpRight } from "lucide-react";
import { errorMessage } from "@shared/errors";
import { IconButton } from "@/components/IconButton";
import { call } from "@/lib/helper";

type Props = { board: string; file: string; line: number; onProblem(problem: string): void };

/** Opens a file in the person's own editor. */
export function EditorButton({ board, file, line, onProblem }: Props) {
  function open() {
    onProblem("");
    call("edit", { board, path: file, line }).catch((e) => onProblem(errorMessage(e)));
  }
  return <IconButton icon={SquareArrowOutUpRight} label="Open in your editor" onClick={open} />;
}
