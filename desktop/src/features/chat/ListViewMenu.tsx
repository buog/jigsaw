import { ChevronDown } from "lucide-react";
import { Menu } from "@/components/Menu";
import { Button } from "@/components/ui/button";
import {
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { SHOWS, SORTS, type ListView } from "./chat-list";

type Props = { view: ListView; onChange(view: ListView): void };

/** Says which chats are listed, and opens into the other ways to list them. */
export const ListViewMenu = ({ view, onChange }: Props) => (
  <Menu
    align="start"
    trigger={
      <Button size="xs" variant="ghost" className="-ml-2 text-muted-foreground" aria-label="Filter and sort">
        {SHOWS.find(({ id }) => id === view.show)!.name}
        <ChevronDown />
      </Button>
    }
  >
    <DropdownMenuLabel className="text-[12px] text-muted-foreground">Show</DropdownMenuLabel>
    <DropdownMenuRadioGroup
      value={view.show}
      onValueChange={(show) => onChange({ ...view, show: show as ListView["show"] })}
    >
      {SHOWS.map(({ id, name }) => (
        <DropdownMenuRadioItem key={id} value={id}>
          {name}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
    <DropdownMenuSeparator />
    <DropdownMenuLabel className="text-[12px] text-muted-foreground">Sort by</DropdownMenuLabel>
    <DropdownMenuRadioGroup
      value={view.sort}
      onValueChange={(sort) => onChange({ ...view, sort: sort as ListView["sort"] })}
    >
      {SORTS.map(({ id, name }) => (
        <DropdownMenuRadioItem key={id} value={id}>
          {name}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  </Menu>
);
