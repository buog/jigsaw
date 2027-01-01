import type { NextStep as Next } from "@shared/chat";
import { Button } from "@/components/ui/button";

type Props = { next: Next; onReply(reply: string): void; onNotNow(): void };

/** What Claude needs decided after its answer. A click sends the reply, as if it was typed. */
export const NextStep = ({ next, onReply, onNotNow }: Props) => (
  <div className="space-y-2">
    <p>{next.question}</p>
    <div className="flex flex-wrap gap-1.5">
      {next.replies.map((reply, i) => (
        <Button key={reply} size="sm" variant={i ? "outline" : "default"} onClick={() => onReply(reply)}>
          {reply}
        </Button>
      ))}
      <Button size="sm" variant="ghost" onClick={onNotNow}>
        Not now
      </Button>
    </div>
  </div>
);
