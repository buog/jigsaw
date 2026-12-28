import { cn } from "cn";
import { RadioGroup } from "radix-ui";

type Props<T extends string> = {
  label: string;
  choices: { id: T; name: string }[];
  value: T;
  onChange(id: T): void;
};

/** One of a few, all in sight side by side. */
export const Choice = <T extends string>({ label, choices, value, onChange }: Props<T>) => (
  <RadioGroup.Root
    aria-label={label}
    value={value}
    onValueChange={(id) => onChange(id as T)}
    className="flex rounded-lg bg-muted p-0.5"
  >
    {choices.map(({ id, name }) => (
      <RadioGroup.Item
        key={id}
        value={id}
        className={cn(
          "h-7 flex-1 cursor-pointer rounded-md font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring",
          id === value && "bg-background text-foreground shadow-sm dark:bg-input",
        )}
      >
        {name}
      </RadioGroup.Item>
    ))}
  </RadioGroup.Root>
);
