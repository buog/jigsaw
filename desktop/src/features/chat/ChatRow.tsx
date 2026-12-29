import { cn } from "cn";
import { LoaderCircle } from "lucide-react";
import type { ChatSummary } from "@shared/chat";
import { ListRow } from "@/components/ListRow";
import { dayOf } from "@/lib/day";
import { SAYS } from "./chat-store";

type Props = { chat: ChatSummary; onOpen(id: string): void };

/** A chat by what came out of it, with how it stands. */
export const ChatRow = ({ chat: { id, title, at, work }, onOpen }: Props) => (
  <ListRow onClick={() => onOpen(id)}>
    <span className="min-w-0 flex-1">
      <span className="line-clamp-2">{title}</span>
      <span
        className={cn(
          "flex items-center gap-1.5 text-[12px] text-muted-foreground",
          // Only what waits for the person stands out.
          (work === "ready" || work === "planned") && "font-medium text-foreground",
        )}
      >
        {work === "making" && <LoaderCircle className="size-3 animate-spin" />}
        {work ? SAYS[work] : "Question"}
        <span className="font-normal text-muted-foreground">· {dayOf(at)}</span>
      </span>
    </span>
  </ListRow>
);
