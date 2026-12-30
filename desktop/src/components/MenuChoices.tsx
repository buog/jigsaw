import { DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "./ui/dropdown-menu";

type Props<Id extends string> = {
  /** Shown above them, where a menu has more than one set. */
  title?: string;
  value: Id;
  choices: readonly { id: Id; name: string }[];
  onChange(id: Id): void;
};

/** Choices in a menu of which one is on, with a check beside it. */
export const MenuChoices = <Id extends string>({ title, value, choices, onChange }: Props<Id>) => (
  <>
    {title && (
      <DropdownMenuLabel className="pb-1 text-[12px] font-normal text-muted-foreground">
        {title}
      </DropdownMenuLabel>
    )}
    <DropdownMenuRadioGroup value={value} onValueChange={(id) => onChange(id as Id)}>
      {choices.map(({ id, name }) => (
        <DropdownMenuRadioItem key={id} value={id} className="text-[13px]">
          {name}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  </>
);
