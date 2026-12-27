import { Fragment } from "react";
import { BrandLogo } from "./BrandLogo";
import { findBrands } from "./find-brands";

/** Text with a small logo before each product it names, once per product. */
export function BrandedText({ text }: { text: string }) {
  const found = findBrands(text).filter(
    ({ brand }, i, all) => all.findIndex((other) => other.brand === brand) === i,
  );
  return (
    <>
      {text.slice(0, found[0]?.index)}
      {found.map(({ brand, index, text: name }, i) => (
        <Fragment key={brand}>
          <span className="whitespace-nowrap">
            <BrandLogo
              brand={brand}
              className="mr-1.5 inline size-[13px] align-[-2px] text-muted-foreground"
            />
            {name}
          </span>
          {text.slice(index + name.length, found[i + 1]?.index)}
        </Fragment>
      ))}
    </>
  );
}
