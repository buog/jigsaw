/** The cards logos are on, in light and dark. The same as `--card` in styles.css. */
const CARDS = { light: "FFFFFF", dark: "1C1C1C" };
/** A logo is a shape, not text, so it needs less contrast than words do. Low enough for React's light blue on white. */
const MIN_CONTRAST = 1.5;

/** How bright a colour looks, from 0 to 1, as WCAG measures it. */
function brightness(hex: string) {
  const [r, g, b] = [0, 2, 4].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The colour itself, or the colour of text where it would be hard to see, as with GitHub's black on a dark card. */
export function readable(hex: string, theme: keyof typeof CARDS) {
  const [low, high] = [brightness(hex), brightness(CARDS[theme])].toSorted((a, b) => a - b) as [
    number,
    number,
  ];
  return (high + 0.05) / (low + 0.05) < MIN_CONTRAST ? "var(--foreground)" : `#${hex}`;
}
