import { cn } from "cn";
import { Check, ChevronDown } from "lucide-react";
import { Menu } from "./Menu";
import { MenuItem } from "./MenuItem";
import { Button } from "./ui/button";

type Choice = { id: string; name: string };
type Props = { label: string; value: string; choices: Choice[]; onChange(id: string): void };

/** One choice out of a few. The button says which one it is now. */
export function Picker({ label, value, choices, onChange }: Props) {
  const name = choices.find(({ id }) => id === value)?.name ?? value;
  return (
    <Menu
      trigger={
        <Button
          variant="secondary"
          size="sm"
          className="h-7 min-w-0 px-2.5 font-normal"
          aria-label={`${label}: ${name}`}
        >
          <span className="truncate">{name}</span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      }
    >
      {choices.map((choice) => (
        <MenuItem key={choice.id} onSelect={() => onChange(choice.id)}>
          <Check className={cn("size-3.5", choice.id !== value && "invisible")} />
          {choice.name}
        </MenuItem>
      ))}
    </Menu>
  );
}
