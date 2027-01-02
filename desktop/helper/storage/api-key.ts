import { keychain } from "./keychain";

const KEY = /^[\w-]{20,300}$/;

export const loadKey = () => keychain.load();

/** Refuses a key that Anthropic does not accept, so a typo shows at once. */
export async function saveKey(text: string) {
  const key = text.trim();
  if (!KEY.test(key)) throw new Error("That does not look like an API key.");
  await tryKey(key);
  await keychain.save(key);
  if ((await loadKey()) !== key) throw new Error(`The key could not be saved in ${keychain.name}.`);
}

export async function removeKey() {
  await keychain.remove();
  if (await loadKey()) throw new Error(`The key could not be removed from ${keychain.name}.`);
}

/** Listing the models costs nothing. */
async function tryKey(key: string) {
  const reply = await fetch("https://api.anthropic.com/v1/models", {
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw new Error("Anthropic could not be reached to check the key. Try again.");
  });
  if (reply.status === 401 || reply.status === 403) throw new Error("Anthropic does not accept this key.");
  if (!reply.ok) throw new Error("Anthropic could not check the key. Try again.");
}
