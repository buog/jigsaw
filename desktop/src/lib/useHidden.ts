import { useState } from "react";

/** Whether something is tucked away, remembered under `key` for next time. */
export function useHidden(key: string) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(key) === "yes");
  function hide(to: boolean) {
    setHidden(to);
    localStorage.setItem(key, to ? "yes" : "no");
  }
  return [hidden, hide] as const;
}
