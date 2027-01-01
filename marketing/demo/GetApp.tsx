import type { ReactNode } from "react";
import { siApple } from "simple-icons";

export const GetApp = ({ children }: { children: ReactNode }) => (
  <div role="status" className="space-y-3 rounded-lg border bg-secondary/50 p-3">
    <p>{children}</p>
    <DownloadButton />
  </div>
);

/** Looks like the buttons of the website around the demo. */
export const DownloadButton = () => (
  <a className="download" href="/Jigsaw.dmg" download>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={siApple.path} />
    </svg>
    Download Jigsaw for Mac
  </a>
);
