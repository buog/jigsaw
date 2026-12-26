import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { IconButton } from "@/components/IconButton";
import { Button } from "@/components/ui/button";
import { DrawingMenu } from "../drawing/DrawingMenu";
import type { Place } from "./history";
import { ProjectMenu } from "../projects/ProjectMenu";
import type { Navigation } from "./useNavigation";

type Props = {
  navigation: Navigation;
  /** Whether the sidebar is beside it, with the window's own buttons and the project. */
  besideSidebar?: boolean;
  /** Buttons on the right. */
  children?: ReactNode;
};

/** Sits over the content, beside the window's own buttons. Dragging it moves the window. */
export function TitleBar({ navigation, besideSidebar, children }: Props) {
  const { canGoBack, canGoForward, goBack, goForward } = navigation;
  return (
    <header
      data-tauri-drag-region
      className={cn(
        "absolute inset-x-0 top-0 z-20 flex h-11 items-center gap-0.5 bg-linear-to-b from-background from-70% to-transparent pr-2",
        besideSidebar ? "pl-2" : "pl-[78px]",
      )}
    >
      <IconButton icon={ChevronLeft} label="Back" shortcut="⌘[" disabled={!canGoBack} onClick={goBack} />
      <IconButton
        icon={ChevronRight}
        label="Forward"
        shortcut="⌘]"
        disabled={!canGoForward}
        onClick={goForward}
      />
      <Breadcrumb
        place={navigation.place}
        switcher={!besideSidebar}
        onSelect={(level) => navigation.goToLevel(level)}
      />
      <div className="ml-auto flex min-w-0 items-center gap-0.5">
        <DrawingMenu boardId={navigation.place.id} />
        {children}
      </div>
    </header>
  );
}

type BreadcrumbProps = {
  place: Place;
  /** Whether the project can be switched from here. */
  switcher: boolean;
  onSelect(level: number): void;
};

/** The project, which can be switched, then the parts gone into. */
function Breadcrumb({ place, switcher, onSelect }: BreadcrumbProps) {
  const { id, names } = place;
  if (!id) return null;
  if (names.length === 1)
    return (
      switcher && (
        <nav aria-label="Where you are" className="ml-1.5 flex min-w-0 items-center">
          <ProjectMenu boardId={id} name={names[0]} />
        </nav>
      )
    );
  return (
    <nav aria-label="Where you are" className="ml-1.5 flex min-w-0 items-center">
      {names.map((name, i) => (
        <Fragment key={i}>
          {i === 0 && switcher && <ProjectMenu boardId={id} />}
          {i > 0 && <span className="px-0.5 text-muted-foreground/60">/</span>}
          {i < names.length - 1 ? (
            <Button
              variant="ghost"
              size="xs"
              className="text-[13px] font-normal text-muted-foreground"
              onClick={() => onSelect(i + 1)}
            >
              {name}
            </Button>
          ) : (
            <span aria-current="page" className="truncate px-2 font-medium">
              {name}
            </span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
