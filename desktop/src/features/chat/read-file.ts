import { PDF, PICTURES, TEXT, type AttachedFile } from "@shared/attached";
import { newChatId } from "@shared/chat";

/** Claude sees no more than this of a picture, so more would only be slow. */
const MAX_SIDE = 2000;
const MAX_PICTURE_CHARS = 4_000_000;

/** Text this long is easier to work with as a file than in the box. */
const LONG_PASTE = 2000;
export const isLongPaste = (text: string) => text.length > LONG_PASTE;
export const textFile = (name: string, data: string): AttachedFile => ({
  id: newChatId(),
  name,
  type: TEXT,
  data,
});

/** Reads a file that was picked, dropped or pasted. Fails if it is nothing Claude can read. */
export async function readFile(file: File): Promise<AttachedFile> {
  const { name } = file;
  const cannot = () => new Error(`Claude cannot read ${name}.`);
  if (file.type.startsWith("image/")) {
    const url = await smallEnough(await urlOf(file)).catch(() => {
      throw cannot();
    });
    return { id: newChatId(), name, ...partsOf(url) };
  }
  if (file.type === PDF) return { id: newChatId(), name, ...partsOf(await urlOf(file)) };
  const text = textIn(await file.arrayBuffer());
  if (text === null) throw cannot();
  return textFile(name, text);
}

/** The text in these bytes, or null if they are something else. */
export function textIn(bytes: ArrayBuffer) {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return text.includes("\0") ? null : text;
  } catch {
    return null;
  }
}

/** A data URL, taken apart. */
export function partsOf(url: string) {
  const comma = url.indexOf(",");
  return { type: url.slice("data:".length, url.indexOf(";")), data: url.slice(comma + 1) };
}

const urlOf = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/** Draws a picture again if it is too large, or of a kind that Claude does not know. */
async function smallEnough(url: string) {
  const picture = new Image();
  picture.src = url;
  await picture.decode();
  const { naturalWidth: width, naturalHeight: height } = picture;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height, 1));
  const isKnown = PICTURES.some((type) => url.startsWith(`data:${type};`));
  if (isKnown && scale === 1 && url.length < MAX_PICTURE_CHARS) return url;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const sharp = canvas.toDataURL("image/png");
  return sharp.length < MAX_PICTURE_CHARS ? sharp : canvas.toDataURL("image/jpeg", 0.9);
}
