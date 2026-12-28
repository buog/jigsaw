import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@shared/errors";
import type { Account } from "@shared/settings";
import { call } from "@/lib/helper";

/** Which Claude account Claude Code is signed in to, in words. */
export function useAccount() {
  const [text, setText] = useState("Checking…");
  const [signedOut, setSignedOut] = useState(false);
  const check = useCallback(
    () =>
      call("account", {}).then(
        (account) => {
          setText(inWords(account));
          setSignedOut(account?.signedIn === false);
        },
        (e) => setText(errorMessage(e)),
      ),
    [],
  );
  useEffect(() => void check(), [check]);
  return { text, signedOut, check };
}

function inWords(account: Account | null) {
  if (!account) return "The account Claude Code on this Mac is signed in to";
  return account.signedIn ? account.name : "Not signed in";
}
