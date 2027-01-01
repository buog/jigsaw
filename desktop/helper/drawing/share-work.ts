/** Who asks for something that is being worked out already gets that, so Claude is not asked twice. */
export function shareWork<T>(work: (boardId: string, sha: string) => Promise<T>) {
  const working = new Map<string, Promise<T>>();
  return (boardId: string, sha: string): Promise<T> => {
    const key = `${boardId} ${sha}`;
    const started = working.get(key) ?? work(boardId, sha).finally(() => working.delete(key));
    working.set(key, started);
    return started;
  };
}
