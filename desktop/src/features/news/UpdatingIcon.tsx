import { LoaderCircle } from "lucide-react";

/** Turns while the board is catching up with the code. The word is read aloud, and shown on hover. */
export const UpdatingIcon = () => (
  <span role="img" aria-label="Updating" title="Updating" className="shrink-0 text-muted-foreground">
    <LoaderCircle className="size-3.5 animate-spin" />
  </span>
);
