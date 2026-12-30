import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { Menu } from "./Menu";
import { MenuChoices } from "./MenuChoices";
import { Button } from "./ui/button";

type Choice = { id: string; name: string };
type Props = {
  label: string;
  value: string;
  choices: Choice[];
  /** Without a surface of its own, among other small buttons. */
  quiet?: boolean;
  onChange(id: string): void;
};

/** One choice out of a few. The button says which one it is now. */
export function Picker({ label, value, choices, quiet, onChange }: Props) {
  const name = choices.find(({ id }) => id === value)?.name ?? value;
  return (
    <Menu
      trigger={
        <Button
          variant={quiet ? "ghost" : "secondary"}
          size="sm"
          className={cn("h-7 min-w-0 px-2.5 font-normal", quiet && "text-muted-foreground")}
          aria-label={`${label}: ${name}`}
        >
          <span className="truncate">{name}</span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      }
    >
      <MenuChoices value={value} choices={choices} onChange={onChange} />
    </Menu>
  );
}
