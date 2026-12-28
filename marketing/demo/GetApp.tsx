import { Download } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export const GetApp = ({ children }: { children: ReactNode }) => (
  <div role="status" className="space-y-3 rounded-lg border bg-secondary/50 p-3">
    <p>{children}</p>
    <DownloadButton />
  </div>
);

export const DownloadButton = () => (
  <Button asChild size="sm">
    <a href="/Jigsaw.dmg" download>
      <Download />
      Download for Mac
    </a>
  </Button>
);
