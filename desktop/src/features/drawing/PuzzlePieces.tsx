import { cn } from "cn";
import { useId } from "react";

/** The pieces of the app's icon, in its own coordinates, and where each comes in from. */
const PIECES = [
  {
    from: "-190px, -150px",
    turn: "-14deg",
    fill: "#2b4fa8",
    shape: "M80 80H530L510 300L590 330L560 430L480 410L470 530L80 500Z",
  },
  {
    from: "200px, -130px",
    turn: "12deg",
    fill: "#e3809a",
    shape: "M556 80H960V470L586 446L616 312L536 284Z",
  },
  {
    from: "-180px, 160px",
    turn: "10deg",
    fill: "#d7452f",
    shape: "M80 530L468 558L456 640L360 630L356 730L452 738L440 960H80Z",
  },
  {
    from: "170px, 180px",
    turn: "-12deg",
    fill: "var(--ink-piece)",
    shape: "M496 560L960 500V960H468L482 712L384 704L388 656L484 668Z",
  },
];

/** The icon being put together, piece by piece, for as long as Claude is at work. */
export function PuzzlePieces({ className = "size-28" }: { className?: string }) {
  const shape = useId();
  return (
    <svg viewBox="100 100 824 824" className={cn("overflow-visible", className)} aria-hidden>
      <clipPath id={shape}>
        <rect x="100" y="100" width="824" height="824" rx="185" />
      </clipPath>
      {PIECES.map(({ from, turn, fill, shape: path }, i) => (
        <g
          key={fill}
          className="animate-piece origin-center"
          style={{ "--from": from, "--turn": turn, animationDelay: `${i * 0.28}s` } as React.CSSProperties}
        >
          <path d={path} fill={fill} clipPath={`url(#${shape})`} />
        </g>
      ))}
    </svg>
  );
}
