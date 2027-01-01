import { invoke } from "@tauri-apps/api/core";
import type { Board } from "@shared/board";
import { slugOf } from "@shared/board-id";
import { addNote, fromBase64, isPng, readNote } from "@shared/png-note";
import { call } from "@/lib/helper";
import { iconsOnScreen } from "./icons-on-screen";
import { coloursNow, paintBoard } from "./paint-board";

const MAX_FILE_BYTES = 60_000_000;

/** A picture of the board on screen, to look at and to save. */
export type Picture = { url: string; file: Uint8Array<ArrayBuffer>; name: string };

/** Paints the board on screen and puts it in the picture, with the boards inside it. */
export async function makePicture(id: string, board: Board): Promise<Picture> {
  const [shared, icons] = await Promise.all([call("share", { board: id }), iconsOnScreen()]);
  const url = paintBoard(board, icons, coloursNow()).toDataURL("image/png");
  const file = await addNote(fromBase64(url.slice(url.indexOf(",") + 1)), JSON.stringify(shared));
  return { url, file, name: `${slugOf(board.name) || "board"}.png` };
}

/** Asks where to save it. False if the person changed their mind. */
export const savePicture = ({ file, name }: Picture) =>
  invoke<boolean>("save_picture", file, { headers: { name } });

/** Opens the boards in a picture as a project, and returns its id. */
export async function openPicture(file: File): Promise<string> {
  const bytes = file.size <= MAX_FILE_BYTES && new Uint8Array(await file.arrayBuffer());
  if (!bytes || !isPng(bytes)) throw new Error("This is not a picture from Jigsaw.");
  const note = await readNote(bytes);
  if (!note)
    throw new Error(
      "There is no board in this picture. Some apps make a new picture when they send one, so ask for the file itself.",
    );
  let shared: unknown;
  try {
    shared = JSON.parse(note);
  } catch {
    throw new Error("The board in this picture is damaged.");
  }
  return call("openShared", { shared });
}
