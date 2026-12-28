import { Play } from "lucide-react";
import type { Turn } from "@shared/chat";
import { Button } from "@/components/ui/button";

/** Asks whether to show an answer on the board. Once it was shown, this plays it again. */
export const ShowFlow = ({ turn, onShow }: { turn: Turn; onShow(): void }) => (
  <div className="space-y-2">
    {turn.offer && <p>Do you want to see “{turn.offer}” on the board?</p>}
    <Button size="sm" variant="outline" className="max-w-full" onClick={onShow}>
      <Play className="size-3 shrink-0 fill-current" />
      <span className="min-w-0 truncate">{turn.offer ? "Yes, show me" : turn.flow?.title}</span>
    </Button>
  </div>
);
