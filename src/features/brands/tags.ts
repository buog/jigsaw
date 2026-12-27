import { findBrands } from "./find-brands";
import type { Brand } from "./logos";

export type Tag = { text: string; brand?: Brand };

/** Between two names: "Docker or Kubernetes", but not "4 vCPUs and 12 GiB". */
const BETWEEN = /,\s+(?:(?:or|and)\s+)?|\s+(?:or|and)\s+(?=(?:an?\s+)?[A-Z])/;
/** An item that only makes sense after the one before it: "Bun, built into one program" or "Medium, low for small jobs". */
const LEANS_ON_LAST =
  /^(?:not|no|when|if|in|on|with|for|from|built|but|which|your|its|per|until|only)\b|^[a-z][^A-Z]* (?:for|when|if|in|on) /;

/** The items of a fact, each to be shown as a tag. One that reads as a sentence stays whole. */
export function toTags(value: string): Tag[] {
  const items = value.split(BETWEEN).map((item) => item.replace(/^an? /, "").trim());
  const whole = items.some((item) => !item || LEANS_ON_LAST.test(item));
  return (whole ? [value] : items).map((text) => ({ text, brand: findBrands(text)[0]?.brand }));
}
