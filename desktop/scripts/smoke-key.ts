/** Checks that a secret can be kept where this computer keeps passwords: bun scripts/smoke-key.ts */
process.env.BOARD_DATA = `jigsaw-smoke-${process.pid}`;
const { keychain } = await import("../helper/storage/keychain");

const secret = "sk-ant-not-a-real-key-0123456789";
const expect = async (wanted: string | null) => {
  const found = await keychain.load();
  if (found !== wanted) throw new Error(`Expected ${wanted}, but ${keychain.name} has ${found}.`);
};
await expect(null);
await keychain.save(secret);
await expect(secret);
await keychain.remove();
await expect(null);
console.log(`Fine: ${keychain.name} keeps a key`);
