/** Every file that something quotes as its proof. */
export function quotedFiles(from: unknown): Set<string> {
  const files = new Set<string>();
  JSON.stringify(from, (key, value) => {
    if (key === "file" && typeof value === "string") files.add(value);
    return value;
  });
  return files;
}
