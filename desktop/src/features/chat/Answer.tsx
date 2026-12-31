import { cn } from "cn";
import { useMemo } from "react";
import { WebLink } from "@/components/WebLink";
import { CodeRef } from "../code/CodeRef";
import { CopyBlock } from "../code/CopyBlock";
import { parseAnswer, type Block, type Inline } from "./parse-answer";

export function Answer({ board, text }: { board: string; text: string }) {
  const blocks = useMemo(() => parseAnswer(text), [text]);
  return (
    <div className="space-y-2 leading-[1.55] select-text [overflow-wrap:anywhere]">
      {blocks.map((block, i) => (
        <AnswerBlock key={i} board={board} block={block} />
      ))}
    </div>
  );
}

function AnswerBlock({ board, block }: { board: string; block: Block }) {
  const text = (content: Inline[]) =>
    content.map((piece, i) => <InlineText key={i} board={board} piece={piece} />);
  switch (block.type) {
    case "fence":
      return <CopyBlock text={block.text} language={block.language} />;
    case "heading":
      return <h3 className="pt-1 font-semibold">{text(block.content)}</h3>;
    case "paragraph":
      return <div className="whitespace-pre-wrap">{text(block.content)}</div>;
    case "list": {
      const List = (block.ordered ? "ol" : "ul") as "ol";
      return (
        <List
          start={block.start}
          className={cn("space-y-1 pl-4.5", block.ordered ? "list-decimal" : "list-disc")}
        >
          {block.items.map(({ depth, content, more }, i) => (
            <li
              key={i}
              style={{ marginLeft: `${depth * 16}px` }}
              className={cn("marker:text-muted-foreground", depth > 0 && "list-[circle]")}
            >
              {text(content)}
              {more && (
                <div className="mt-1.5 space-y-1.5">
                  {more.map((inner, k) => (
                    <AnswerBlock key={k} board={board} block={inner} />
                  ))}
                </div>
              )}
            </li>
          ))}
        </List>
      );
    }
    case "table": {
      const [head, ...rows] = block.rows;
      return (
        <div className="overflow-x-auto rounded-md border [overflow-wrap:normal]">
          <table className="w-full text-left text-[12px]">
            <thead className="bg-muted">
              <tr>
                {head.map((cell, i) => (
                  <th key={i} className="px-2 py-1.5 font-medium">
                    {text(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y border-t">
              {rows.map((row, i) => (
                <tr key={i} className="align-top">
                  {row.map((cell, k) => (
                    <td key={k} className="px-2 py-1.5">
                      {text(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }
}

function InlineText({ board, piece }: { board: string; piece: Inline }) {
  switch (piece.type) {
    case "reference":
      return <CodeRef board={board} file={piece.file} line={piece.line} />;
    case "link":
      return <WebLink url={piece.url}>{piece.text}</WebLink>;
    case "code":
      return <code className="font-mono text-[12px]">{piece.text}</code>;
    case "strong":
      return <strong className="font-medium">{piece.text}</strong>;
    case "text":
      return piece.text;
  }
}
