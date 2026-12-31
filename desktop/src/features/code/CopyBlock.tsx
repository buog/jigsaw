import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { IconButton } from "@/components/IconButton";
import { Preview } from "@/components/Preview";
import { ColouredLine } from "./ColouredLine";
import { useColours } from "./useColours";

/** Enough for a whole function. */
const PREVIEW_LINES = 40;

type Props = {
  text: string;
  /** Colours it. Without one, or with one that is not known, it stays plain. */
  language?: string;
};

/** Code or other text in an answer, to read or to paste somewhere else. */
export function CopyBlock({ text, language = "" }: Props) {
  const colours = useColours(language, text);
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
        <pre className="font-[inherit] whitespace-pre-wrap">
          {text.split("\n").map((line, i) => {
            const tokens = colours?.[i];
            // While more is being written, only lines that are still the same have their colours.
            const same = tokens?.map(({ content }) => content).join("") === line;
            return (
              <span key={i}>
                {i > 0 && "\n"}
                {tokens && same ? <ColouredLine tokens={tokens} /> : line}
              </span>
            );
          })}
        </pre>
      </Preview>
    </div>
  );
}
