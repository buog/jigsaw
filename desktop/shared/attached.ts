/** The pictures Claude can look at. Others are turned into one of these first. */
export const PICTURES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;
export const PDF = "application/pdf";
export const TEXT = "text/plain";
const TYPES: readonly string[] = [...PICTURES, PDF, TEXT];

/** A picture or file that was sent along with a message. */
export type Attached = { id: string; name: string; type: string };
/** The same with what is in it: the text itself, or base64 for a picture or PDF. */
export type AttachedFile = Attached & { data: string };

export const isPicture = ({ type }: Pick<Attached, "type">) => type.startsWith("image/");
export const dataUrl = ({ type, data }: AttachedFile) => `data:${type};base64,${data}`;

export const MAX_ATTACHED = 10;
/** Claude takes 32 MB in one go, with all that was said before. */
export const MAX_ATTACHED_CHARS = 20_000_000;

/** Why these cannot be sent, or null if they can. */
export function attachedProblem(files: AttachedFile[]) {
  if (files.length > MAX_ATTACHED) return `At most ${MAX_ATTACHED} files fit in one message.`;
  if (files.reduce((sum, { data }) => sum + data.length, 0) > MAX_ATTACHED_CHARS)
    return "These files are too large for one message.";
  const wrong = files.find(({ type }) => !TYPES.includes(type));
  return wrong ? `Claude cannot read ${wrong.name}.` : null;
}
