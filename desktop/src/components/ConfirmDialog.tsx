import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "./ui/alert-dialog";

type Props = {
  open: boolean;
  title: string;
  description: string;
  action: string;
  /** Whether it deletes something that does not come back. */
  deletes?: boolean;
  onOpenChange(open: boolean): void;
  onConfirm(): void;
};

/** Asks before something that cannot be undone. As small and quiet as the rest of the app. */
export function ConfirmDialog(props: Props) {
  const { open, title, description, action, deletes, onOpenChange, onConfirm } = props;
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-[min(380px,calc(100%-32px))] gap-0 rounded-xl bg-popover p-4 data-[size=default]:sm:max-w-[380px]">
        <AlertDialogTitle className="text-[16px] leading-6 font-semibold">{title}</AlertDialogTitle>
        <AlertDialogDescription className="mt-1 text-[13px] leading-5 text-pretty">
          {description}
        </AlertDialogDescription>
        <div className="mt-4 flex justify-end gap-1.5">
          <AlertDialogCancel variant="ghost" size="sm" className="text-[13px]">
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant={deletes ? "destructive" : "default"}
            size="sm"
            className="text-[13px]"
            onClick={onConfirm}
          >
            {action}
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
