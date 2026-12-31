import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "@/components/IconButton";
import { DrawingMenu } from "../drawing/DrawingMenu";
import { UpdateButton } from "../update/UpdateButton";
import { Breadcrumb } from "./Breadcrumb";
import type { Crumb } from "./path";
import type { Navigation } from "./useNavigation";

type Props = {
  navigation: Navigation;
  /** The way to what is on screen. */
  crumbs?: Crumb[];
  /** Whether the page itself already shows how the drawing goes. */
  showsDrawing?: boolean;
  /** Leaves only the place to drag the window by, since what the buttons are about is covered. */
  empty?: boolean;
  /** Buttons on the right. */
  children?: ReactNode;
};

/** One bar across the whole window, beside the window's own buttons. Dragging it moves the window. */
export function TitleBar({ navigation, crumbs, showsDrawing, empty, children }: Props) {
  const { canGoBack, canGoForward, goBack, goForward } = navigation;
  if (empty) return <header data-tauri-drag-region className="fixed inset-x-0 top-0 z-20 h-11" />;
  const arrows = (
    <div className="flex shrink-0 items-center gap-0.5 px-1">
      <IconButton icon={ChevronLeft} label="Back" shortcut="⌘[" disabled={!canGoBack} onClick={goBack} />
      <IconButton
        icon={ChevronRight}
        label="Forward"
        shortcut="⌘]"
        disabled={!canGoForward}
        onClick={goForward}
      />
    </div>
  );
  return (
    <header
      data-tauri-drag-region
      className={cn(
        "fixed inset-x-0 top-0 z-20 flex h-11 items-center gap-0.5 pr-2 pl-(--window-buttons)",
        crumbs && "border-b bg-card",
      )}
    >
      {navigation.place.id && crumbs ? (
        <Breadcrumb boardId={navigation.place.id} crumbs={crumbs}>
          {arrows}
        </Breadcrumb>
      ) : (
        arrows
      )}
      <div className="ml-auto flex min-w-0 items-center gap-0.5">
        <UpdateButton />
        {!showsDrawing && <DrawingMenu boardId={navigation.place.id} />}
        {children}
      </div>
    </header>
  );
}
