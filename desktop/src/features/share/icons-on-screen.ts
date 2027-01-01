import type { Icons } from "./paint-board";

const SHARP = 4;
/** What decides how a drawing looks. Classes mean nothing outside the page. */
const LOOKS = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "color", "stop-color"];

/** The icons of the parts on screen, as pictures. */
export async function iconsOnScreen(): Promise<Icons> {
  const cards = [...document.querySelectorAll<HTMLElement>("[data-part]")];
  const icons = await Promise.all(
    cards.map(async (card) => {
      const icon = card.querySelector("svg");
      return icon && ([card.dataset.part!, await asPicture(icon)] as const);
    }),
  );
  return Object.fromEntries(icons.filter((icon) => icon !== null));
}

function asPicture(icon: SVGSVGElement) {
  const copy = icon.cloneNode(true) as SVGSVGElement;
  const originals = [icon, ...icon.querySelectorAll("*")];
  [copy, ...copy.querySelectorAll("*")].forEach((element, i) => {
    const css = getComputedStyle(originals[i]);
    const style = LOOKS.map((name) => `${name}:${css.getPropertyValue(name)}`).join(";");
    element.removeAttribute("class");
    element.setAttribute("style", style);
  });
  const { width, height } = icon.getBoundingClientRect();
  const size = 18 * SHARP;
  copy.setAttribute("width", String(size));
  copy.setAttribute("height", String(Math.round((size * height) / (width || 1)) || size));
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const picture = new Image();
  picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  return picture.decode().then(() => picture);
}
