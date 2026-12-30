import type { LucideIcon } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";

type Props = {
  value: string;
  onChange(value: string): void;
  placeholder: string;
  /** Read aloud, when the placeholder does not say enough. */
  label?: string;
  /** Shown before the text. */
  icon?: LucideIcon;
  /** A small button after the text. */
  action?: ReactNode;
  autoFocus?: boolean;
  /** Hides what is typed. */
  secret?: boolean;
  onKeyDown?(e: KeyboardEvent): void;
};

/** One line of text to type. */
export const TextInput = ({
  value,
  onChange,
  placeholder,
  label = placeholder,
  icon: Icon,
  action,
  autoFocus,
  secret,
  onKeyDown,
}: Props) => (
  <div className="flex items-end rounded-lg border border-transparent bg-muted focus-within:border-ring focus-within:bg-background">
    {Icon && (
      <Icon className="pointer-events-none my-auto -mr-1 ml-3 size-3.5 shrink-0 text-muted-foreground" />
    )}
    <input
      type={secret ? "password" : "text"}
      value={value}
      placeholder={placeholder}
      aria-label={label}
      autoFocus={autoFocus}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[13px] leading-5 outline-none select-text placeholder:text-muted-foreground"
      onKeyDown={onKeyDown}
      onChange={(e) => onChange(e.target.value)}
    />
    {action && <div className="p-1.5 pl-0">{action}</div>}
  </div>
);
