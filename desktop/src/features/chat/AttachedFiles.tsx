import { cn } from "cn";
import { FileText, X } from "lucide-react";
import { useEffect, useState } from "react";
import { dataUrl, isPicture, PDF, type Attached, type AttachedFile } from "@shared/attached";
import { Modal } from "@/components/Modal";
import { attachedFile } from "./attached";

type Props = {
  project: string;
  /** The chat they were sent in. Null if they were not sent yet. */
  chat: string | null;
  files: Attached[];
  className?: string;
  onRemove?(id: string): void;
};

/** What was sent along with a message, or is about to be. A click shows it large. */
export const AttachedFiles = ({ files, className, ...rest }: Props) => (
  <div className={cn("flex flex-wrap items-end gap-2", className)}>
    {files.map((file) => (
      <Item key={file.id} file={file} {...rest} />
    ))}
  </div>
);

function Item({ project, chat, file, onRemove }: Omit<Props, "files"> & { file: Attached }) {
  const [full, setFull] = useState<AttachedFile>();
  const [open, setOpen] = useState(false);
  const { id, name } = file;
  const picture = isPicture(file);
  useEffect(() => {
    let here = true;
    // Without it, the name is still there.
    attachedFile(project, chat, id).then(
      (found) => here && setFull(found),
      () => {},
    );
    return () => void (here = false);
  }, [project, chat, id]);
  return (
    <div className="group/file relative max-w-full">
      <button
        type="button"
        title={name}
        disabled={!full || file.type === PDF}
        className={cn(
          "flex max-w-full items-center overflow-hidden rounded-lg border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring",
          picture ? "h-14" : "h-8",
        )}
        onClick={() => setOpen(true)}
      >
        {picture && full ? (
          <img src={dataUrl(full)} alt={name} className="h-full max-w-40 min-w-10 object-cover" />
        ) : (
          <span className="flex min-w-0 items-center gap-1.5 px-2.5 text-[13px]">
            <FileText className="size-4 shrink-0 text-muted-foreground" />
            <span className="max-w-40 truncate">{name}</span>
          </span>
        )}
      </button>
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${name}`}
          title="Remove"
          className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border bg-popover opacity-0 shadow-xs outline-none group-hover/file:opacity-100 focus-visible:opacity-100"
          onClick={() => onRemove(id)}
        >
          <X className="size-3" />
        </button>
      )}
      {open && full && (
        <Modal title={name} size="large" onClose={() => setOpen(false)}>
          {picture ? (
            <img src={dataUrl(full)} alt={name} className="mt-3 min-h-0 flex-1 object-contain" />
          ) : (
            <pre className="mt-3 min-h-0 flex-1 overflow-auto font-mono text-[12px] whitespace-pre-wrap select-text">
              {full.data}
            </pre>
          )}
        </Modal>
      )}
    </div>
  );
}
