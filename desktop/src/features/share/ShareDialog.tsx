import { useEffect, useState } from "react";
import type { Board } from "@shared/board";
import { errorMessage } from "@shared/errors";
import { ErrorText } from "@/components/ErrorText";
import { Modal } from "@/components/Modal";
import { Button } from "@/components/ui/button";
import { makePicture, savePicture, type Picture } from "./picture";

type Props = { id: string; board: Board; onClose(): void };

/** Shows the picture of a board, and says what is in it before it leaves the computer. */
export function ShareDialog({ id, board, onClose }: Props) {
  const [picture, setPicture] = useState<Picture>();
  const [error, setError] = useState("");
  useEffect(() => {
    makePicture(id, board).then(setPicture, (e) => setError(errorMessage(e)));
  }, [id, board]);

  async function save() {
    try {
      if (await savePicture(picture!)) onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Modal title="Share as picture" onClose={onClose}>
      <div className="mt-3 flex h-52 items-center justify-center overflow-hidden rounded-lg border bg-background">
        {picture && (
          <img src={picture.url} alt={`The board of ${board.name}`} className="max-h-full max-w-full" />
        )}
      </div>
      <p className="mt-3 text-muted-foreground">
        Anyone can look at it, and open the board from it in Jigsaw. It holds what Claude wrote about this
        board and those inside it. The code, file names, changes and chats stay here.
      </p>
      {error && (
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      <Button className="mt-4 h-9 w-full text-[13px]" disabled={!picture} onClick={() => void save()}>
        Save picture
      </Button>
    </Modal>
  );
}
