/** Puts a text in a PNG, where pictures have room for one, and finds it again. What the picture shows stays the same. */

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const KEY = "jigsaw";
/** Around the contents of a piece: its length, its name and a checksum. */
const AROUND = 12;
/** More than any real project needs. A tiny picture can claim to hold far more than fits in memory. */
const MAX_TEXT_BYTES = 20_000_000;

type Bytes = Uint8Array<ArrayBuffer>;

export async function addNote(png: Bytes, text: string): Promise<Bytes> {
  const end = png.length - AROUND;
  if (!isPng(png) || nameAt(png, end) !== "IEND") throw new Error("This is not a whole PNG.");
  const note = piece("tEXt", latin1(`${KEY}\0${toBase64(await squeeze(text))}`));
  const out = new Uint8Array(png.length + note.length);
  out.set(png.subarray(0, end));
  out.set(note, end);
  out.set(png.subarray(end), end + note.length);
  return out;
}

/** The text, or null if there is none, as in any other picture. */
export async function readNote(png: Bytes): Promise<string | null> {
  if (!isPng(png)) return null;
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let at = SIGNATURE.length; at + AROUND <= png.length;) {
    const length = view.getUint32(at);
    const contents = png.subarray(at + 8, at + 8 + length);
    if (nameAt(png, at) === "tEXt" && fromLatin1(contents.subarray(0, KEY.length + 1)) === `${KEY}\0`)
      return unsqueeze(fromBase64(fromLatin1(contents.subarray(KEY.length + 1)))).catch(() => null);
    at += length + AROUND;
  }
  return null;
}

export const isPng = (bytes: Bytes) => SIGNATURE.every((byte, i) => bytes[i] === byte);

/** The name of the piece that starts here. */
const nameAt = (png: Bytes, at: number) => fromLatin1(png.subarray(at + 4, at + 8));

function piece(name: string, contents: Bytes): Bytes {
  const out = new Uint8Array(contents.length + AROUND);
  const view = new DataView(out.buffer);
  view.setUint32(0, contents.length);
  out.set(latin1(name), 4);
  out.set(contents, 8);
  view.setUint32(8 + contents.length, checksum(out.subarray(4, 8 + contents.length)));
  return out;
}

/** CRC-32, which picture viewers check. */
function checksum(bytes: Bytes) {
  let sum = ~0;
  for (const byte of bytes) {
    sum ^= byte;
    for (let bit = 0; bit < 8; bit++) sum = (sum >>> 1) ^ (sum & 1 ? 0xedb88320 : 0);
  }
  return ~sum >>> 0;
}

const latin1 = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));
/** Not all at once, which is more than one call can take. */
function fromLatin1(bytes: Bytes) {
  let text = "";
  for (let at = 0; at < bytes.length; at += 8192)
    text += String.fromCharCode(...bytes.subarray(at, at + 8192));
  return text;
}
const toBase64 = (bytes: Bytes) => btoa(fromLatin1(bytes));
export const fromBase64 = (text: string) => latin1(atob(text));

async function squeeze(text: string): Promise<Bytes> {
  const small = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(small).arrayBuffer());
}

async function unsqueeze(bytes: Bytes): Promise<string> {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const decoder = new TextDecoder();
  let [text, size] = ["", 0];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.length;
    if (size > MAX_TEXT_BYTES) {
      await reader.cancel();
      throw new Error("There is too much in this picture.");
    }
    text += decoder.decode(value, { stream: true });
  }
}
