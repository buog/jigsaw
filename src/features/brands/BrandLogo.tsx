import { cn } from "cn";
import { LOGOS, type Brand } from "./logos";

/** A logo in the colour of the text around it, so it stays readable in light and dark. */
export const BrandLogo = ({ brand, className }: { brand: Brand; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={cn("shrink-0", className)}>
    <path d={LOGOS[brand]} />
  </svg>
);
