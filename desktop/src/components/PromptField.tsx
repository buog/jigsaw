import { ArrowUp, Square } from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent, type Ref } from "react";
import { IconButton } from "./IconButton";
import { TextInput } from "./TextInput";

type Props = {
  placeholder: string;
  /** Read aloud, when the placeholder does not say enough. */
  label?: string;
  submitLabel: string;
  /** Grows as you type. Return sends, Shift-Return starts a new line. */
  multiline?: boolean;
  autoFocus?: boolean;
  /** What to start with, and who hears of each change, to keep unsent text while the field is away. */
  initialText?: string;
  onText?(text: string): void;
  busy?: boolean;
  /** Something sent earlier is still being worked on. More can be sent meanwhile. */
  working?: boolean;
  /** Return false to keep the text. */
  onSubmit(text: string): void | false;
  /** Shows a stop button while working, until something is typed. */
  onStop?(): void;
  inputRef?: Ref<HTMLTextAreaElement>;
};

/** A text box that sends what was typed. */
export function PromptField(props: Props) {
  const {
    placeholder,
    label,
    submitLabel,
    multiline,
    autoFocus,
    initialText = "",
    onText,
    busy,
    working,
    onSubmit,
    onStop,
    inputRef,
  } = props;
  const [text, setShown] = useState(initialText);
  function setText(next: string) {
    onText?.(next);
    setShown(next);
  }
  const ready = !busy && text.trim() !== "";

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (ready && onSubmit(text.trim()) !== false) setText("");
  }
  function sendOnReturn(e: KeyboardEvent) {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    submit();
  }
  // Round, to follow the corners of the box that grows.
  const shape = multiline ? "rounded-full" : undefined;
  const field = {
    value: text,
    onChange: setText,
    placeholder,
    label,
    autoFocus,
    action:
      working && !ready && onStop ? (
        <IconButton filled icon={Square} label="Stop" className={shape} onClick={onStop} />
      ) : (
        <IconButton
          type="submit"
          icon={ArrowUp}
          label={submitLabel}
          variant={ready ? "default" : "ghost"}
          disabled={!ready}
          className={shape}
        />
      ),
  };
  return (
    <form onSubmit={submit}>
      {multiline ? (
        <TextInput multiline inputRef={inputRef} onKeyDown={sendOnReturn} {...field} />
      ) : (
        <TextInput {...field} />
      )}
    </form>
  );
}
