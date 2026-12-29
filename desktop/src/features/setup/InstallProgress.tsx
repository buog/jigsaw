import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";

/** `arrived` goes from 0 to 1, or is null if it is not known. */
type InstallProgressProps = { arrived: number | null; problem: string; onStartOver(): void };

/** How far the download of Claude Code is, or why it failed. */
export function InstallProgress({ arrived, problem, onStartOver }: InstallProgressProps) {
  if (problem)
    return (
      <div className="flex items-start justify-between gap-3 text-[12px]">
        <ErrorText>{problem}</ErrorText>
        <Button size="xs" variant="outline" onClick={onStartOver}>
          Try again
        </Button>
      </div>
    );
  const percent = Math.floor((arrived ?? 0) * 100);
  const downloading = percent < 100;
  return (
    <div className="text-[12px] text-muted-foreground">
      <div className="flex h-6 items-center justify-between">
        <span>{downloading ? "Downloading Claude Code" : "Almost ready"}</span>
        {/* In case the download got stuck. */}
        {downloading && (
          <Button size="xs" variant="ghost" className="-mr-2 font-normal" onClick={onStartOver}>
            Start over
          </Button>
        )}
      </div>
      <div
        role="progressbar"
        aria-label="Downloading Claude Code"
        aria-valuenow={arrived === null ? undefined : percent}
        className="mt-1 h-1 overflow-hidden rounded-full bg-border"
      >
        {/* A full bar that stays full looks stuck, so it moves again while the last bit is done. */}
        {arrived === null || !downloading ? (
          <div className="h-full w-1/3 animate-slide rounded-full bg-foreground motion-reduce:w-full motion-reduce:animate-none" />
        ) : (
          <div
            className="h-full rounded-full bg-foreground transition-[width] duration-500 ease-linear"
            style={{ width: `${percent}%` }}
          />
        )}
      </div>
    </div>
  );
}
