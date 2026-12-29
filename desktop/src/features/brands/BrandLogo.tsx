import { cn } from "cn";
import { useId, type CSSProperties } from "react";
import { LOGOS, type Brand, type Logo } from "./logos";
import { readable } from "./readable";

/**
 * A logo in its own colours, or in the colour of text where those would be hard to see. The drawings come with the app,
 * and never from a repository, so they are safe to put in the page as they are.
 */
export function BrandLogo({ brand, className }: { brand: Brand; className?: string }) {
  const id = useId();
  const logo: Logo = LOGOS[brand];
  const shared = { "aria-hidden": true, className: cn("shrink-0", className) };
  // Those with one shape bring an svg of their own, so that does not tell them apart.
  if ("box" in logo)
    return (
      <svg
        {...shared}
        viewBox={logo.box}
        dangerouslySetInnerHTML={{ __html: logo.svg.replaceAll("ID-", `${id}-`) }}
      />
    );
  return (
    <svg {...shared} viewBox="0 0 24 24">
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
    </svg>
  );
}
