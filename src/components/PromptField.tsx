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
  busy?: boolean;
  /** Return false to keep the text. */
  onSubmit(text: string): void | false;
  /** Shows a stop button while busy. */
  onStop?(): void;
  inputRef?: Ref<HTMLTextAreaElement>;
};

/** A text box that sends what was typed. */
export function PromptField(props: Props) {
  const { placeholder, label, submitLabel, multiline, autoFocus, busy, onSubmit, onStop, inputRef } = props;
  const [text, setText] = useState("");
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
  const field = {
    value: text,
    onChange: setText,
    placeholder,
    label,
    autoFocus,
    action:
      busy && onStop ? (
        <IconButton filled icon={Square} label="Stop" onClick={onStop} />
      ) : (
        <IconButton
          type="submit"
          icon={ArrowUp}
          label={submitLabel}
          variant={ready ? "default" : "ghost"}
          disabled={!ready}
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
