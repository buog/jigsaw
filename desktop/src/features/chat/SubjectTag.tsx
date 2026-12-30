import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  name: string;
  /** Whether messages are about it, or were made about the whole project instead. */
  on: boolean;
  onChange(on: boolean): void;
};

/** Says what the next message is about. A click takes that away, and another brings it back. */
export function SubjectTag({ name, on, onChange }: Props) {
  const Icon = on ? X : Plus;
  const does = on ? `Ask about the whole project instead of ${name}` : `Ask about ${name}`;
  return (
    <Button
      variant={on ? "secondary" : "ghost"}
      size="sm"
      title={does}
      aria-label={does}
      className="ml-1 h-7 min-w-0 shrink gap-1 px-2.5 font-normal has-[>svg]:px-2.5"
      onClick={() => onChange(!on)}
    >
      <span className={on ? "truncate" : "truncate text-muted-foreground"}>{name}</span>
      <Icon className="size-3.5 text-muted-foreground" />
    </Button>
  );
}
