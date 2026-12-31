import { cn } from "cn";
import { CircleDot, LoaderCircle, MoreHorizontal } from "lucide-react";
import { isOpen, type ChatSummary } from "@shared/chat";
import { ActionMenu } from "@/components/ActionMenu";
import { ListRow } from "@/components/ListRow";
import { dayOf } from "@/lib/day";
import { SAYS } from "./chat-store";

type Props = {
  chat: ChatSummary;
  current?: boolean;
  onOpen(id: string): void;
  /** Takes it off the open ones. Without it, the row has no menu. */
  onClose?(id: string): void;
};

/** A chat by what came out of it, on one line. A sign says that Claude is busy, or that it waits for the person. */
export function ChatRow({ chat, current, onOpen, onClose }: Props) {
  const { id, title, at, work } = chat;
  const waits = work === "ready" || work === "planned";
  const says = work ? SAYS[work] : "Question";
  const closes = onClose && work !== "making" && isOpen(chat);
  const row = (
    <ListRow
      aria-current={current || undefined}
      title={`${title}\n${says}, ${dayOf(at)}`}
      className={cn(
        "gap-2 hover:bg-foreground/5",
        current && "bg-foreground/8 hover:bg-foreground/8",
        // Room for the button, which takes the place of the sign.
        closes && "group-focus-within/chat:pr-8 group-hover/chat:pr-8 group-has-aria-expanded/chat:pr-8",
      )}
      onClick={() => onOpen(id)}
    >
      <span className="min-w-0 flex-1 truncate">{title}</span>
      {work === "making" && (
        <LoaderCircle aria-label={says} className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
      )}
      {waits && (
        <CircleDot
          aria-label={says}
          className={cn(
            "size-3.5 shrink-0 text-signal",
            closes &&
              "group-focus-within/chat:hidden group-hover/chat:hidden group-has-aria-expanded/chat:hidden",
          )}
        />
      )}
    </ListRow>
  );
  if (!closes) return row;
  return (
    <div className="group/chat relative">
      {row}
      <ActionMenu
        icon={MoreHorizontal}
        label="More"
        actions={[{ label: "Close", onSelect: () => onClose(id) }]}
        className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 group-focus-within/chat:opacity-100 group-hover/chat:opacity-100 aria-expanded:opacity-100"
      />
    </div>
  );
}
