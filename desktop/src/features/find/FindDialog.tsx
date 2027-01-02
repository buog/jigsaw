import { Search } from "lucide-react";
import { Dialog } from "radix-ui";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { insideId } from "@shared/board-id";
import type { DrawnParts } from "@shared/drawn-parts";
import { Option } from "@/components/Option";
import { Tabs } from "@/components/Tabs";
import { call } from "@/lib/helper";
import { holdsCommand, keysHere } from "@/lib/platform";
import { PartIcon } from "../board/PartIcon";
import { filtersFor, listParts, pathOf, type Filter, type FoundPart } from "./find-parts";
import { PartPreview } from "./PartPreview";

type Props = {
  /** The board on screen, which can be searched right away. */
  here: DrawnParts;
  onPick(found: FoundPart): void;
  onLookInside(found: FoundPart): void;
  onClose(): void;
};

/** Every part that is drawn, on this board and inside other parts, with a look at the one that is lit. */
export function FindDialog({ here: board, onPick, onLookInside, onClose }: Props) {
  // It is a new object each time the board behind is drawn, and stays the same board.
  const [here] = useState(board);
  const list = useId();
  const box = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [at, setAt] = useState(0);
  const [boards, setBoards] = useState([here]);
  useEffect(() => {
    // Without the others, this board can still be searched.
    call("parts", { board: here.id }).then(
      (all) => setBoards(all.map((one) => (one.id === here.id ? here : one))),
      () => {},
    );
  }, [here]);

  const groups = useMemo(() => listParts(text, boards, here.id, filter), [text, boards, here.id, filter]);
  const found = groups.flatMap((group) => group.found);
  const lit = found[at] ?? found[0];
  const litAt = found.indexOf(lit);
  const canLookInside = !!lit && boards.some(({ id }) => id === insideId(lit.id, lit.part.id));

  function onKeyDown(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (holdsCommand(e) && e.key === "f") box.current?.select();
    else if (e.key === "Enter" && lit) {
      if (!holdsCommand(e)) onPick(lit);
      else if (canLookInside) onLookInside(lit);
    } else if (step && lit) setAt((litAt + step + found.length) % found.length);
    else return;
    e.preventDefault();
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/20 animate-in fade-in dark:bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[10%] left-1/2 z-50 flex h-[min(600px,80%)] w-[880px] max-w-[calc(100%-32px)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border bg-popover shadow-2xl outline-none animate-in fade-in zoom-in-95"
        >
          <Dialog.Title className="sr-only">Find a part</Dialog.Title>
          <div className="flex shrink-0 items-center gap-3 px-4 pt-1">
            <Search className="size-[18px] shrink-0 text-muted-foreground" />
            <input
              ref={box}
              autoFocus
              value={text}
              placeholder={`Find a part in ${here.names[0]}`}
              role="combobox"
              aria-expanded
              aria-label="Find a part"
              aria-controls={list}
              aria-activedescendant={lit && `${list}-${litAt}`}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              className="h-12 min-w-0 flex-1 bg-transparent text-[16px] outline-none select-text placeholder:text-muted-foreground"
              onKeyDown={onKeyDown}
              onChange={(e) => {
                setText(e.target.value);
                setAt(0);
              }}
            />
          </div>
          <div className="shrink-0 overflow-x-auto px-3 pb-2">
            <Tabs
              label="Kind of part"
              tabs={filtersFor(boards)}
              current={filter}
              onSelect={(next) => {
                setFilter(next);
                setAt(0);
                // So typing goes on.
                box.current?.focus();
              }}
            />
          </div>
          <div className="flex min-h-0 flex-1">
            <div
              id={list}
              role="listbox"
              aria-label="Parts"
              className="min-w-0 flex-1 overflow-y-auto px-2 pb-2"
            >
              {groups.map(({ title, found: some }) => (
                <div key={some[0].id} role="group" aria-label={title}>
                  {title && (
                    <p className="truncate px-2 pt-3 pb-1 text-[12px] text-muted-foreground">{title}</p>
                  )}
                  {some.map((one) => {
                    const i = found.indexOf(one);
                    return (
                      <Option
                        key={`${one.id} ${one.part.id}`}
                        id={`${list}-${i}`}
                        current={one === lit}
                        className="h-9 gap-2.5"
                        onPoint={() => i !== litAt && setAt(i)}
                        onPick={() => onPick(one)}
                      >
                        <PartIcon part={one.part} />
                        <span className="max-w-[70%] shrink-0 truncate font-medium">{one.part.name}</span>
                        {/* A heading says it already. */}
                        {!title && one.id !== here.id && (
                          <span className="min-w-0 truncate text-[12px] text-muted-foreground">
                            in {pathOf(one)}
                          </span>
                        )}
                      </Option>
                    );
                  })}
                </div>
              ))}
              {!lit && (
                <p className="px-2 pt-3 text-muted-foreground">Nothing found in what is drawn so far.</p>
              )}
            </div>
            {lit && <PartPreview key={`${lit.id} ${lit.part.id}`} found={lit} />}
          </div>
          <div className="flex h-10 shrink-0 items-center gap-5 border-t px-4 text-[12px] text-muted-foreground">
            <Hint keys="↑↓" does="Move" />
            <Hint keys="↩" does="Show on board" />
            {canLookInside && <Hint keys="⌘↩" does="Look inside" />}
            <Hint keys="esc" does="Close" />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const Hint = ({ keys, does }: { keys: string; does: string }) => (
  <span className="flex items-center gap-1.5">
    <kbd className="font-sans text-foreground/80">{keysHere(keys)}</kbd>
    {does}
  </span>
);
