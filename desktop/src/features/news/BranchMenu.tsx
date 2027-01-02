import { ChevronDown } from "lucide-react";
import type { Branches } from "@shared/changes";
import { Menu } from "@/components/Menu";
import { MenuChoices } from "@/components/MenuChoices";
import { Button } from "@/components/ui/button";
import { DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

type Props = {
  /** The one the folder is on. */
  branch: string;
  /** Not there while they are being looked up. */
  branches?: Branches;
  switching: boolean;
  onOpen(): void;
  onSwitch(branch: string): void;
};

/** Says which branch the folder is on, and opens into the others to switch to. */
export function BranchMenu({ branch, branches, switching, onOpen, onSwitch }: Props) {
  const go = (to: string) => to !== branch && onSwitch(to);
  return (
    <Menu
      align="start"
      wide
      onOpen={onOpen}
      trigger={
        <Button
          size="xs"
          variant="ghost"
          className="-ml-2 max-w-full min-w-0 text-[13px]"
          title={branch}
          aria-label={`${branch}, switch branch`}
          disabled={switching}
        >
          <span className="truncate">{branch}</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </Button>
      }
    >
      {!branches && <Note>Looking for branches</Note>}
      {branches && (
        <>
          {branches.unfinished && <Note>What you have not committed comes along.</Note>}
          <MenuChoices
            value={branch}
            choices={branches.here.map((name) => ({ id: name, name }))}
            onChange={go}
          />
          {branches.there.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <MenuChoices title="Not on this computer yet" value="" choices={branches.there} onChange={go} />
            </>
          )}
        </>
      )}
    </Menu>
  );
}

const Note = ({ children }: { children: string }) => (
  <DropdownMenuLabel className="text-[12px] font-normal text-muted-foreground">{children}</DropdownMenuLabel>
);
