import { cn } from "cn";

type Props<T extends string> = {
  label: string;
  tabs: { id: T; name: string }[];
  current: T;
  onSelect(id: T): void;
};

/** Names side by side, one of which is open. */
export const Tabs = <T extends string>({ label, tabs, current, onSelect }: Props<T>) => (
  <div role="tablist" aria-label={label} className="flex h-full shrink-0 gap-4">
    {tabs.map(({ id, name }) => (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={id === current}
        className={cn(
          "border-b-2 border-transparent font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground",
          id === current && "border-foreground text-foreground",
        )}
        onClick={() => onSelect(id)}
      >
        {name}
      </button>
    ))}
  </div>
);
