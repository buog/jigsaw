import { cn } from "cn";
import { useRef, type ReactNode } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "./ui/dropdown-menu";

type Props = {
  /** The button that opens it. */
  trigger: ReactNode;
  align?: "start" | "end";
  /** Room for long names. */
  wide?: boolean;
  onOpen?(): void;
  children: ReactNode;
};

/**
 * A menu that lets go of its button after a choice, so shortcuts such as Space reach the canvas. Opened with the
 * mouse it always lets go, because a focus ring would then look like a selection.
 */
export function Menu({ trigger, align = "end", wide, onOpen, children }: Props) {
  const chosen = useRef(false);
  const byMouse = useRef(false);
  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (!open) return;
        chosen.current = false;
        onOpen?.();
      }}
    >
      <DropdownMenuTrigger
        asChild
        onPointerDown={() => (byMouse.current = true)}
        onKeyDown={() => (byMouse.current = false)}
      >
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        className={cn("max-h-[360px]", wide ? "w-[320px]" : "max-w-[320px] min-w-[180px]")}
        // Choosing with the keyboard clicks the item too.
        onClick={() => (chosen.current = true)}
        onCloseAutoFocus={(e) => (chosen.current || byMouse.current) && e.preventDefault()}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
