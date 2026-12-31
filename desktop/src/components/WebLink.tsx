import { useState, type ReactNode } from "react";
import { errorMessage } from "@shared/errors";
import { call } from "@/lib/helper";

/** A link to a page on the web, which opens in the person's own browser. Pointing at it shows where it goes. */
export function WebLink({ url, children }: { url: string; children: ReactNode }) {
  const [problem, setProblem] = useState("");
  return (
    <>
      <a
        href={url}
        title={url}
        className="rounded-sm underline decoration-muted-foreground underline-offset-2 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"
        onClick={(e) => {
          e.preventDefault();
          setProblem("");
          call("openLink", { url }).catch((error) => setProblem(errorMessage(error)));
        }}
      >
        {children}
      </a>
      {problem && <span className="text-destructive"> {problem}</span>}
    </>
  );
}
