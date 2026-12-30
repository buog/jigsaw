import { cn } from "cn";
import { CircleDot, LoaderCircle } from "lucide-react";
import type { ChatSummary } from "@shared/chat";
import { ListRow } from "@/components/ListRow";
import { dayOf } from "@/lib/day";
import { SAYS } from "./chat-store";

type Props = { chat: ChatSummary; current?: boolean; onOpen(id: string): void };

/** A chat by what came out of it, on one line. A sign says that Claude is busy, or that it waits for the person. */
export function ChatRow({ chat: { id, title, at, work }, current, onOpen }: Props) {
  const waits = work === "ready" || work === "planned";
  const says = work ? SAYS[work] : "Question";
  return (
    <ListRow
      aria-current={current || undefined}
      title={`${title}\n${says}, ${dayOf(at)}`}
      className={cn("gap-2 hover:bg-foreground/5", current && "bg-foreground/8 hover:bg-foreground/8")}
      onClick={() => onOpen(id)}
    >
      <span className="min-w-0 flex-1 truncate">{title}</span>
      {work === "making" && (
        <LoaderCircle aria-label={says} className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
      )}
      {waits && <CircleDot aria-label={says} className="size-3.5 shrink-0 text-signal" />}
    </ListRow>
  );
}
