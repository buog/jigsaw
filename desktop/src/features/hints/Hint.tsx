import { keysHere } from "@/lib/platform";
import { HINTS, type HintId } from "./hints";

/** One line at the top of the board. It lets clicks through to what is under it. */
export function Hint({ id }: { id: HintId }) {
  const { keys, text } = HINTS[id];
  return (
    <p
      role="status"
      className="frosted pointer-events-none absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border px-3 py-1 text-[12px] whitespace-nowrap text-muted-foreground shadow-sm animate-in fade-in duration-300"
    >
      {keys.map((key) => (
        <kbd key={key} className="font-sans font-medium text-foreground">
          {keysHere(key)}
        </kbd>
      ))}
      <span>{text}</span>
    </p>
  );
}
