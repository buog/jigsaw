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
  /** Buttons on the right. */
  children?: ReactNode;
};

/** Sits over the content, beside the window's own buttons. Dragging it moves the window. */
export function TitleBar({ navigation, crumbs, showsDrawing, children }: Props) {
  const { canGoBack, canGoForward, goBack, goForward } = navigation;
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
      className="absolute inset-x-0 top-0 z-20 flex h-11 items-center gap-0.5 bg-linear-to-b from-background from-70% to-transparent pr-2 pl-[76px]"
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
