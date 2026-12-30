import { ChevronDown } from "lucide-react";
import { Menu } from "@/components/Menu";
import { MenuChoices } from "@/components/MenuChoices";
import { Button } from "@/components/ui/button";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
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
    <MenuChoices
      title="Show"
      value={view.show}
      choices={SHOWS}
      onChange={(show) => onChange({ ...view, show })}
    />
    <DropdownMenuSeparator />
    <MenuChoices
      title="Sort by"
      value={view.sort}
      choices={SORTS}
      onChange={(sort) => onChange({ ...view, sort })}
    />
  </Menu>
);
