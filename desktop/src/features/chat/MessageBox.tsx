import { cn } from "cn";
import { ArrowUp, AtSign, Paperclip, Square } from "lucide-react";
import {
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { attachedProblem } from "@shared/attached";
import { errorMessage } from "@shared/errors";
import { modelsWith } from "@shared/settings";
import { ErrorText } from "@/components/ErrorText";
import { GrowingText } from "@/components/GrowingText";
import { IconButton } from "@/components/IconButton";
import { Picker } from "@/components/Picker";
import { useSettings } from "../settings/useSettings";
import { hintFor } from "./ask-bar";
import { keepAttached } from "./attached";
import { AttachedFiles } from "./AttachedFiles";
import { MentionList } from "./MentionList";
import { isLongPaste, readFile, textFile } from "./read-file";
import { SubjectTag } from "./SubjectTag";
import type { Chats } from "./useChats";
import { useDroppedFiles } from "@/lib/useDroppedFiles";
import { useMention } from "./useMention";

type Props = { chats: Chats; inputRef: RefObject<HTMLTextAreaElement | null> };

/** Leaves room for what the message is about. */
const shortName = ({ id, name }: { id: string; name: string }) => ({
  id,
  name: name.replace(/^Claude /, ""),
});

/** Where messages are written, with pictures and files, an @ for parts and files, and the model that answers. */
export function MessageBox({ chats, inputRef }: Props) {
  const { store, project, openId, chat, subject, whole } = chats;
  const hint = hintFor(openId ? chat : null, whole ? undefined : subject);
  const { settings, change: changeSettings } = useSettings();
  const [{ text, files }, show] = useState(store.draft);
  const [caret, setCaret] = useState(text.length);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  /** Where the caret has to go once the text is there. */
  const caretTo = useRef<number>(undefined);
  const ready = !reading && text.trim() !== "";

  // The store has the last word, as files can take a moment to read while the person types on.
  function change(to: Parameters<typeof store.keepDraft>[0]) {
    store.keepDraft(to);
    show(store.draft());
  }
  function put(next: { text: string; caret: number }) {
    caretTo.current = next.caret;
    setCaret(next.caret);
    change({ text: next.text });
  }
  useLayoutEffect(() => {
    if (caretTo.current === undefined) return;
    inputRef.current?.focus();
    inputRef.current?.setSelectionRange(caretTo.current, caretTo.current);
    caretTo.current = undefined;
  }, [text, inputRef]);

  const mention = useMention({ project, parts: store.parts(), text, caret }, put);

  function add(more: typeof files) {
    const all = [...store.draft().files, ...more];
    const wrong = attachedProblem(all);
    if (wrong) return setProblem(wrong);
    more.forEach(keepAttached);
    change({ files: all });
  }
  async function attach(picked: File[]) {
    if (!picked.length) return;
    setProblem("");
    setReading(true);
    const read = await Promise.allSettled(picked.map(readFile));
    // Another chat was opened meanwhile.
    if (!inputRef.current || store.get().openId !== openId) return;
    setReading(false);
    add(read.flatMap((one) => (one.status === "fulfilled" ? one.value : [])));
    const failed = read.find((one) => one.status === "rejected");
    if (failed) setProblem(errorMessage(failed.reason));
    inputRef.current.focus();
  }
  const over = useDroppedFiles((dropped) => void attach(dropped));

  function paste(e: ClipboardEvent) {
    const { files: pasted, types } = e.clipboardData;
    // Text from some apps comes with a picture of itself.
    if (pasted.length && !types.includes("text/html")) {
      e.preventDefault();
      return void attach([...pasted]);
    }
    const long = e.clipboardData.getData("text/plain");
    if (!isLongPaste(long)) return;
    e.preventDefault();
    setProblem("");
    add([textFile("Pasted text", long)]);
  }
  function send() {
    if (!ready || !store.canAsk()) return;
    setProblem("");
    store.ask(text.trim(), { files });
    show(store.draft());
    setCaret(0);
  }
  function onKeyDown(e: KeyboardEvent) {
    if (mention.onKey(e) || e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    send();
  }
  /** Types an @, for who does not know that it does something. */
  function startMention() {
    const at = inputRef.current?.selectionStart ?? text.length;
    const before = text.slice(0, at);
    const start = `${before}${!before || /\s$/.test(before) ? "" : " "}@`;
    put({ text: start + text.slice(at), caret: start.length });
  }

  const placeholder = files.length ? "Say what to do with this" : over ? "Drop to add it" : hint;
  const listed = mention.mentions.length > 0;
  return (
    <div>
      {problem && <ErrorText className="px-1 pb-1.5">{problem}</ErrorText>}
      <div
        className={cn(
          "relative rounded-xl border bg-card shadow-xs transition-shadow focus-within:border-input focus-within:shadow-sm",
          over && "border-ring ring-2 ring-ring/50",
        )}
      >
        {listed && (
          <MentionList id={mention.id} mentions={mention.mentions} at={mention.at} onPick={mention.pick} />
        )}
        {files.length > 0 && (
          <AttachedFiles
            project={project}
            chat={null}
            files={files}
            className="px-3 pt-3"
            onRemove={(id) => change({ files: files.filter((file) => file.id !== id) })}
          />
        )}
        <GrowingText
          ref={inputRef}
          autoFocus
          value={text}
          placeholder={placeholder}
          aria-label={placeholder}
          aria-controls={listed ? mention.id : undefined}
          aria-activedescendant={listed ? `${mention.id}-${mention.at}` : undefined}
          onChange={(e) => {
            setCaret(e.target.selectionStart);
            change({ text: e.target.value });
          }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
          onKeyDown={onKeyDown}
          onPaste={paste}
        />
        <div className="flex items-center gap-1 p-1.5 pl-2">
          <IconButton
            icon={Paperclip}
            label="Add pictures or files"
            onClick={() => picker.current?.click()}
          />
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              void attach([...(e.target.files ?? [])]);
              // So the same file can be picked again.
              e.target.value = "";
            }}
          />
          <IconButton icon={AtSign} label="Point at a part or file" onClick={startMention} />
          {subject && (
            <SubjectTag
              name={subject}
              on={!whole}
              onChange={(on) => {
                store.askAboutAll(!on);
                inputRef.current?.focus();
              }}
            />
          )}
          <span className="flex-1" />
          {settings && (
            <Picker
              quiet
              label="Model"
              value={settings.answerWith}
              choices={modelsWith(settings.answerWith).map(shortName)}
              onChange={(answerWith) => {
                void changeSettings({ answerWith });
                // Back to typing, once the menu has let go.
                requestAnimationFrame(() => inputRef.current?.focus());
              }}
            />
          )}
          {chat.busy && !ready ? (
            <IconButton
              filled
              icon={Square}
              label="Stop"
              shortcut="Esc"
              className="rounded-full"
              onClick={() => openId && store.stop(openId)}
            />
          ) : (
            <IconButton
              icon={ArrowUp}
              label="Send"
              variant={ready ? "default" : "ghost"}
              disabled={!ready}
              className="rounded-full"
              onClick={send}
            />
          )}
        </div>
      </div>
    </div>
  );
}
