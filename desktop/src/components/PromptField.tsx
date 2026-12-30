import { ArrowUp } from "lucide-react";
import { useState } from "react";
import { IconButton } from "./IconButton";
import { TextInput } from "./TextInput";

type Props = {
  placeholder: string;
  /** Read aloud, when the placeholder does not say enough. */
  label?: string;
  submitLabel: string;
  autoFocus?: boolean;
  busy?: boolean;
  /** The text stays, in case it has to be corrected. */
  onSubmit(text: string): void;
};

/** One line of text with a button that sends it. */
export function PromptField({ submitLabel, busy, onSubmit, ...field }: Props) {
  const [text, setText] = useState("");
  const ready = !busy && text.trim() !== "";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSubmit(text.trim());
      }}
    >
      <TextInput
        {...field}
        value={text}
        onChange={setText}
        action={
          <IconButton
            type="submit"
            icon={ArrowUp}
            label={submitLabel}
            variant={ready ? "default" : "ghost"}
            disabled={!ready}
          />
        }
      />
    </form>
  );
}
