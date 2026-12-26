import type { Part } from "@shared/board";
import { ListRow } from "@/components/ListRow";
import { PartIcon } from "./PartIcon";

/** Parts with what each one does. */
export const PartList = ({ parts, onSelect }: { parts: Part[]; onSelect(partId: string): void }) => (
  <div className="-mx-2">
    {parts.map((part) => (
      <ListRow key={part.id} className="items-start" onClick={() => onSelect(part.id)}>
        <PartIcon kind={part.kind} className="mt-0.5" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{part.name}</span>
          <span className="block text-[12px] leading-[18px] text-muted-foreground">{part.what}</span>
        </span>
      </ListRow>
    ))}
  </div>
);
