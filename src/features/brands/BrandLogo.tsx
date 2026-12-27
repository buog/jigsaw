import { cn } from "cn";
import type { CSSProperties } from "react";
import { LOGOS, type Brand, type Logo } from "./logos";
import { readable } from "./readable";

/** A logo in its own colours, or in the colour of text where those would be hard to see. */
export function BrandLogo({ brand, className }: { brand: Brand; className?: string }) {
  const logo: Logo = LOGOS[brand];
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("shrink-0", className)}>
      {Array.isArray(logo) ? (
        logo.map(({ hex, path }) => <path key={hex} d={path} fill={`#${hex}`} />)
      ) : (
        <path
          d={logo.path}
          className="fill-(--on-light) dark:fill-(--on-dark)"
          style={
            {
              "--on-light": readable(logo.hex, "light"),
              "--on-dark": readable(logo.hex, "dark"),
            } as CSSProperties
          }
        />
      )}
    </svg>
  );
}
