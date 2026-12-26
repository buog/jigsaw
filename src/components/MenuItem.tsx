import { cn } from "cn";
import type { ComponentProps } from "react";
import { DropdownMenuItem } from "./ui/dropdown-menu";

/** One choice in a menu. */
export const MenuItem = ({ className, ...props }: ComponentProps<typeof DropdownMenuItem>) => (
  <DropdownMenuItem className={cn("text-[13px]", className)} {...props} />
);
