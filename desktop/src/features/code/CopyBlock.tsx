import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { IconButton } from "@/components/IconButton";
import { Preview } from "@/components/Preview";

const PREVIEW_LINES = 8;

/** Text to paste somewhere else, such as a prompt for a coding agent. */
export function CopyBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <div className="relative rounded-md border bg-muted">
      <IconButton
        icon={copied ? Check : Copy}
        label={copied ? "Copied" : "Copy"}
        className="absolute top-1 right-1"
        onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
      />
      <Preview lines={PREVIEW_LINES} className="p-3 pr-9 font-mono text-[11px] leading-[18px]">
        <pre className="font-[inherit] whitespace-pre-wrap">{text}</pre>
      </Preview>
    </div>
  );
}
