import { useMemo } from "react";
import { CodeRef } from "../code/CodeRef";
import { CopyBlock } from "../code/CopyBlock";
import { parseAnswer, type Inline } from "./parse-answer";

export function Answer({ board, text }: { board: string; text: string }) {
  const blocks = useMemo(() => parseAnswer(text), [text]);
  return (
    <div className="space-y-2 select-text [overflow-wrap:anywhere]">
      {blocks.map((block, i) =>
        block.type === "fence" ? (
          <CopyBlock key={i} text={block.text} />
        ) : (
          <div key={i} className="whitespace-pre-wrap">
            {block.content.map((piece, k) => (
              <InlineText key={k} board={board} piece={piece} />
            ))}
          </div>
        ),
      )}
    </div>
  );
}

function InlineText({ board, piece }: { board: string; piece: Inline }) {
  switch (piece.type) {
    case "reference":
      return <CodeRef board={board} file={piece.file} line={piece.line} />;
    case "code":
      return <code className="font-mono text-[12px]">{piece.text}</code>;
    case "strong":
      return <strong className="font-medium">{piece.text}</strong>;
    case "text":
      return piece.text;
  }
}
