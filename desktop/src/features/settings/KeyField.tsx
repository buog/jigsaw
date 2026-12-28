import { useState } from "react";
import { TextInput } from "@/components/TextInput";
import { Button } from "@/components/ui/button";

/** Where a person gives their API key. */
export function KeyField({ saving, onSave }: { saving: boolean; onSave(text: string): void }) {
  const [text, setText] = useState("");
  const save = () => text.trim() && !saving && onSave(text);
  return (
    <>
      <TextInput
        secret
        autoFocus
        value={text}
        onChange={setText}
        placeholder="Paste your Anthropic API key"
        onKeyDown={(e) => e.key === "Enter" && save()}
        action={
          <Button size="xs" disabled={!text.trim() || saving} onClick={save}>
            {saving ? "Checking" : "Save"}
          </Button>
        }
      />
      <p className="mt-1.5 text-[12px] text-muted-foreground">
        Kept in your Mac&apos;s Keychain. Anthropic bills you for what you use.
      </p>
    </>
  );
}
