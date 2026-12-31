import type { LucideIcon } from "lucide-react";
import { IconButton } from "./IconButton";
import { Menu } from "./Menu";
import { MenuItem } from "./MenuItem";

export type MenuAction = { label: string; onSelect(): void };
type Props = { icon: LucideIcon; label: string; actions: MenuAction[]; className?: string };

/** An icon button that opens a list of actions. */
export function ActionMenu({ icon, label, actions, className }: Props) {
  return (
    <Menu trigger={<IconButton icon={icon} label={label} className={className} />}>
      {actions.map((action) => (
        <MenuItem key={action.label} onSelect={action.onSelect}>
          {action.label}
        </MenuItem>
      ))}
    </Menu>
  );
}
