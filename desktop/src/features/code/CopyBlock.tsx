import { CopyButton } from "@/components/CopyButton";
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
  return (
    <div className="relative rounded-md border bg-muted">
      <CopyButton text={text} className="absolute top-1 right-1" />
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
