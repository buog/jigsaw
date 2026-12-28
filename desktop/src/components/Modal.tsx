import { cn } from "cn";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";

type Props = {
  title: string;
  icon?: ReactNode;
  /** Small print beside the title. */
  detail?: ReactNode;
  /** Buttons at the top right. */
  actions?: ReactNode;
  /** Large fills most of the window. */
  size?: "small" | "large";
  children: ReactNode;
  onClose(): void;
};

/** A small window over the app. Click outside it or press Escape to close it. */
export function Modal({ title, icon, detail, actions, size = "small", children, onClose }: Props) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/20 animate-in fade-in dark:bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-w-[calc(100%-32px)] -translate-1/2 flex-col rounded-xl border bg-popover p-4 shadow-lg outline-none animate-in fade-in zoom-in-95",
            size === "large" ? "h-[calc(100%-96px)] w-[1000px]" : "w-[380px]",
          )}
        >
          <div className="flex min-h-6 items-baseline gap-2">
            {icon && <div className="shrink-0 self-center">{icon}</div>}
            <Dialog.Title className="shrink-0 text-[16px] font-semibold">{title}</Dialog.Title>
            <div className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">
              {detail}
            </div>
            {actions && <div className="flex shrink-0 gap-0.5 self-center">{actions}</div>}
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
