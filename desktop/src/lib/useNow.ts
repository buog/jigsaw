import { useEffect, useState } from "react";

const MINUTE_MS = 60_000;

/** The time by now, looked at again every minute, so "5 minutes ago" does not stay that way. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const look = () => !document.hidden && setNow(new Date());
    const timer = setInterval(look, MINUTE_MS);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, []);
  return now;
}
