import { useEffect, useState } from "react";
import { DEFAULT_WIDTH, fitWidth, parseWidth } from "./panel-width";

/** A panel width that is remembered under `key` and always fits the window. */
export function usePanelWidth(key: string) {
  const [wanted, setWanted] = useState(() => parseWidth(localStorage.getItem(key)));
  const [windowWidth, setWindowWidth] = useState(innerWidth);

  useEffect(() => {
    const onResize = () => setWindowWidth(innerWidth);
    addEventListener("resize", onResize);
    return () => removeEventListener("resize", onResize);
  }, []);
  useEffect(() => localStorage.setItem(key, String(wanted)), [key, wanted]);

  return {
    width: fitWidth(wanted, windowWidth),
    setWidth: (width: number) => setWanted(fitWidth(width, windowWidth)),
    resetWidth: () => setWanted(DEFAULT_WIDTH),
  };
}
