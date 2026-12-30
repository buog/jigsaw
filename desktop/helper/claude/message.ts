import type { SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import { PDF, TEXT, type AttachedFile } from "../../shared/attached";

type Content = Exclude<SDKUserMessage["message"]["content"], string>;
type Picture = "image/png" | "image/jpeg" | "image/gif" | "image/webp";

/** A message for Claude, with the files that were sent along before its text. */
export function messageWith(
  text: string,
  files: AttachedFile[] = [],
): string | AsyncIterable<SDKUserMessage> {
  if (!files.length) return text;
  const content: Content = [...files.flatMap(blocksOf), { type: "text", text }];
  return (async function* () {
    yield { type: "user" as const, message: { role: "user" as const, content }, parent_tool_use_id: null };
  })();
}

/** Each comes after its name, so that the person can call it by that. */
function blocksOf({ name, type, data }: AttachedFile): Content {
  if (type === TEXT) return [{ type: "text", text: `Attached file "${name}":\n\n${data}` }];
  const label = { type: "text" as const, text: `Attached "${name}":` };
  if (type === PDF) return [label, { type: "document", source: { type: "base64", media_type: PDF, data } }];
  return [label, { type: "image", source: { type: "base64", media_type: type as Picture, data } }];
}
