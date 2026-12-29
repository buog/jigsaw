import { cn } from "cn";

type Props<T extends string> = {
  label: string;
  tabs: { id: T; name: string }[];
  current: T;
  onSelect(id: T): void;
};

/** Names side by side. The open one stands on a soft background. */
export const Tabs = <T extends string>({ label, tabs, current, onSelect }: Props<T>) => (
  <div role="tablist" aria-label={label} className="flex shrink-0 gap-0.5">
    {tabs.map(({ id, name }) => (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={id === current}
        className={cn(
          "h-7 rounded-md px-2.5 font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          id === current && "bg-foreground/10 text-foreground",
        )}
        onClick={() => onSelect(id)}
      >
        {name}
      </button>
    ))}
  </div>
);
