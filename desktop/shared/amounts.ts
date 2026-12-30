import type { Flow } from "./board";

/**
 * The parts for which it matters how much is in there: there is a limit, it gets stuck, or several wait and are worked
 * off. That one more is saved somewhere says nothing, so no boxes are shown for it.
 */
export function partsThatFill({ steps }: { steps: Pick<Flow["steps"][number], "fills">[] }) {
  const all = steps.flatMap(({ fills = [] }) => fills);
  const matters = (part: string) => {
    const own = all.filter((fill) => fill.part === part);
    const shrinks = own.some(({ to }, i) => i > 0 && to < own[i - 1].to);
    const several = own.some(({ to }) => to > 1);
    return own.some(({ limit, tone }) => limit || tone === "bad") || (shrinks && several);
  };
  return new Set(all.map(({ part }) => part).filter(matters));
}
