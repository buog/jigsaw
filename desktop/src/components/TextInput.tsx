import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { KeyboardEvent, ReactNode, Ref } from "react";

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
  onKeyDown?(e: KeyboardEvent): void;
} &
  /** Secret hides what is typed. */
  (
    | { multiline?: false; secret?: boolean; inputRef?: Ref<HTMLInputElement> }
    /** Grows with the text, up to a point. */
    | { multiline: true; inputRef?: Ref<HTMLTextAreaElement> }
  );

const FIELD =
  "min-w-0 flex-1 bg-transparent px-3 py-2 text-[13px] leading-5 outline-none select-text placeholder:text-muted-foreground";

/** The one text box of the app. Every place to type is made from it, so they all look and focus alike. */
export function TextInput(props: Props) {
  const {
    value,
    onChange,
    placeholder,
    label = placeholder,
    icon: Icon,
    action,
    autoFocus,
    onKeyDown,
  } = props;
  const field = {
    value,
    placeholder,
    autoFocus,
    onKeyDown,
    "aria-label": label,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };
  return (
    <div className="flex items-end rounded-lg border border-transparent bg-muted focus-within:border-ring focus-within:bg-background">
      {Icon && (
        <Icon className="pointer-events-none my-auto -mr-1 ml-3 size-3.5 shrink-0 text-muted-foreground" />
      )}
      {props.multiline ? (
        <textarea
          ref={props.inputRef}
          rows={1}
          className={cn(FIELD, "field-sizing-content max-h-40 resize-none")}
          {...field}
        />
      ) : (
        <input
          ref={props.inputRef}
          type={props.secret ? "password" : "text"}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className={FIELD}
          {...field}
        />
      )}
      {action && <div className="p-1.5 pl-0">{action}</div>}
    </div>
  );
}
