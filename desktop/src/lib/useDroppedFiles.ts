import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Who takes files now. What opened last, such as a dialog over the chat, goes first. */
const takers: object[] = [];

/** Takes files that are dropped anywhere in the window. Says whether some are held over it. */
export function useDroppedFiles(onFiles: (files: File[]) => void) {
  const [over, setOver] = useState(false);
  const latest = useRef(onFiles);
  useLayoutEffect(() => {
    latest.current = onFiles;
  });
  useEffect(() => {
    const taker = {};
    takers.push(taker);
    const hasFiles = (e: DragEvent) => takers.at(-1) === taker && !!e.dataTransfer?.types.includes("Files");
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setOver(true);
    };
    // Going from one thing in the window to the next also counts as leaving.
    const onLeave = (e: DragEvent) => !e.relatedTarget && setOver(false);
    const onDrop = (e: DragEvent) => {
      setOver(false);
      if (!hasFiles(e)) return;
      e.preventDefault();
      latest.current([...e.dataTransfer!.files]);
    };
    addEventListener("dragover", onOver);
    addEventListener("dragleave", onLeave);
    addEventListener("drop", onDrop);
    return () => {
      takers.splice(takers.indexOf(taker), 1);
      removeEventListener("dragover", onOver);
      removeEventListener("dragleave", onLeave);
      removeEventListener("drop", onDrop);
    };
  }, []);
  return over;
}
