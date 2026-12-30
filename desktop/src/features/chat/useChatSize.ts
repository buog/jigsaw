import { useCallback, useState } from "react";
import { parseSize, sizeToOpen, type ChatSize, type OpenSize } from "./chat-size";

const KEY = "chat-size";

/** How large the chat is. `making` is whether Claude is changing code in the open chat. */
export function useChatSize(making: boolean) {
  const [picked, setPicked] = useState(() => parseSize(localStorage.getItem(KEY)));
  const [size, setSize] = useState<ChatSize>("closed");
  const [wasMaking, setWasMaking] = useState(making);
  // Steps aside once Claude starts, so the parts it changes can be seen.
  if (making !== wasMaking) {
    setWasMaking(making);
    if (making && !picked && size === "full") setSize("half");
  }
  const close = useCallback(() => setSize("closed"), []);
  return {
    size,
    open: () => setSize((now) => (now === "closed" ? sizeToOpen(picked, making) : now)),
    close,
    pick(to: OpenSize) {
      setPicked(to);
      setSize(to);
      localStorage.setItem(KEY, to);
    },
  };
}
