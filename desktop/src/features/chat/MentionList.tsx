import { File } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Option } from "@/components/Option";
import { PartIcon } from "../board/PartIcon";
import { mentionText, type Mention } from "./mention";

const MAX_HEIGHT = 240;
const SPACE = 8;

type Props = { id: string; mentions: Mention[]; at: number; onPick(mention: Mention): void };

/** The parts and files to point at, above the box while an @ is typed. The box keeps the keyboard. */
export function MentionList({ id, mentions, at, onPick }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(MAX_HEIGHT);
  // A low chat has little room above the box, and cuts off what sticks out.
  useLayoutEffect(() => {
    const chat = list.current?.closest("[data-chat]");
    if (!list.current || !chat) return;
    setRoom(list.current.getBoundingClientRect().bottom - chat.getBoundingClientRect().top - SPACE);
  }, []);
  return (
    <div
      ref={list}
      id={id}
      role="listbox"
      aria-label="Parts and files"
      style={{ maxHeight: Math.min(MAX_HEIGHT, room) }}
      className="absolute inset-x-0 bottom-full z-10 mb-1.5 overflow-y-auto rounded-xl border bg-popover p-1.5 shadow-lg"
    >
      {mentions.map((mention, i) => (
        <Row
          key={mentionText(mention)}
          id={`${id}-${i}`}
          mention={mention}
          current={i === at}
          onPick={onPick}
        />
      ))}
    </div>
  );
}

type RowProps = { id: string; mention: Mention; current: boolean; onPick(mention: Mention): void };

function Row({ id, mention, current, onPick }: RowProps) {
  const text = mentionText(mention);
  const name = "file" in mention ? text.slice(text.lastIndexOf("/") + 1) : text;
  return (
    <Option id={id} current={current} title={text} onPick={() => onPick(mention)}>
      {"part" in mention ? (
        <PartIcon part={mention.part} />
      ) : (
        <File className="size-4 shrink-0 text-muted-foreground" />
      )}
      <span className="max-w-[60%] shrink-0 truncate">{name}</span>
      <span className="min-w-0 truncate text-[12px] text-muted-foreground">
        {"part" in mention ? mention.part.what : text.slice(0, -name.length - 1)}
      </span>
    </Option>
  );
}
