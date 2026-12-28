import type { Placement } from "./types";

const TRIES = 24_000;

type Problem<Plan> = {
  first: Plan;
  /** Changes one thing about a plan. */
  mutate(plan: Plan, random: () => number): Plan;
  place(plan: Plan): Placement;
  /** Lower is better. */
  cost(placement: Placement): number;
};

/** Simulated annealing with a fixed seed, so the same board always gets the same picture. */
export function anneal<Plan>({ first, mutate, place, cost: costOf }: Problem<Plan>): Placement {
  const random = seededRandom(7);
  let plan = first;
  let placement = place(plan);
  let cost = costOf(placement);
  let best = { placement, cost };

  for (let i = 0; i < TRIES; i++) {
    const nextPlan = mutate(plan, random);
    placement = place(nextPlan);
    const nextCost = costOf(placement);
    const heat = 0.12 * (1 - i / TRIES) + 0.0005;
    if (nextCost < cost || random() < Math.exp((cost - nextCost) / heat)) {
      plan = nextPlan;
      cost = nextCost;
      if (cost < best.cost) best = { placement, cost };
    }
  }
  return best.placement;
}

export function swapped<T>(list: T[], random: () => number): T[] {
  const pick = () => Math.floor(random() * list.length);
  const next = [...list];
  const [a, b] = [pick(), pick()];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

function seededRandom(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
