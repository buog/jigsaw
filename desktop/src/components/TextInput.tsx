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
  "bg-transparent px-3 text-[13px] leading-5 outline-none select-text placeholder:text-muted-foreground";

/** A hint stays on one line, so the box does not change its height at the first letter. */
const ONE_LINE_HINT = "placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap";

/** The one text box of the app. Every place to type is made from it. One that grows is rounder and softer. */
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
    <div
      className={cn(
        "flex items-end border",
        props.multiline
          ? // Half the height of one line, so it starts as a pill and keeps its corners as it grows.
            "rounded-[19px] bg-card shadow-xs transition-shadow focus-within:border-input focus-within:shadow-sm"
          : "rounded-lg border-transparent bg-muted focus-within:border-ring focus-within:bg-background",
      )}
    >
      {Icon && (
        <Icon className="pointer-events-none my-auto -mr-1 ml-3 size-3.5 shrink-0 text-muted-foreground" />
      )}
      {props.multiline ? (
        // The space above and below stays put while the text scrolls. As a label, it can be clicked too.
        <label className="min-w-0 flex-1 cursor-text py-2">
          <span className="relative block">
            {/* The same text, unseen, gives the box its height. Older Macs cannot size a text box by its text. */}
            <span
              aria-hidden
              className={cn(
                FIELD,
                "invisible block max-h-35 pr-2 pl-3.5 overflow-hidden wrap-break-word whitespace-pre-wrap",
              )}
            >
              {/* Without something after it, a new line at the end would not count. */}
              {value}{" "}
            </span>
            <textarea
              ref={props.inputRef}
              rows={1}
              className={cn(FIELD, ONE_LINE_HINT, "absolute inset-0 size-full resize-none pr-2 pl-3.5")}
              {...field}
            />
          </span>
        </label>
      ) : (
        <input
          ref={props.inputRef}
          type={props.secret ? "password" : "text"}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className={cn(FIELD, "min-w-0 flex-1 py-2")}
          {...field}
        />
      )}
      {action && <div className="p-1.5 pl-0">{action}</div>}
    </div>
  );
}
