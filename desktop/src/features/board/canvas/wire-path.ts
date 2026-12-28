import { clamp, lerp, type Point } from "@/lib/geometry";

const CORNER_RADIUS = 12;
const CORNER_SAMPLES = 6;

/** A wire with rounded corners, as an SVG path and as points a packet can travel along. */
export type WirePath = { d: string; points: Point[]; distances: number[]; length: number };

export function wirePath(corners: Point[]): WirePath {
  const points: Point[] = [corners[0]];
  let d = `M${corners[0]}`;
  for (let i = 1; i < corners.length - 1; i++) {
    const corner = corners[i];
    const start = towards(corner, corners[i - 1]);
    const end = towards(corner, corners[i + 1]);
    d += `L${start}Q${corner} ${end}`;
    for (let k = 0; k <= CORNER_SAMPLES; k++) points.push(quadratic(start, corner, end, k / CORNER_SAMPLES));
  }
  const last = corners[corners.length - 1];
  points.push(last);
  d += `L${last}`;

  const distances = [0];
  for (let i = 1; i < points.length; i++)
    distances.push(distances[i - 1] + distance(points[i - 1], points[i]));
  return { d, points, distances, length: distances[distances.length - 1] };
}

export function pointAlong({ points, distances, length }: WirePath, travelled: number): Point {
  const at = clamp(travelled, 0, length);
  let i = 1;
  while (i < distances.length - 1 && distances[i] < at) i++;
  const k = (at - distances[i - 1]) / (distances[i] - distances[i - 1] || 1);
  return [lerp(points[i - 1][0], points[i][0], k), lerp(points[i - 1][1], points[i][1], k)];
}

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function towards(from: Point, to: Point): Point {
  const length = distance(from, to) || 1;
  const k = Math.min(CORNER_RADIUS, length / 2) / length;
  return [lerp(from[0], to[0], k), lerp(from[1], to[1], k)];
}

const quadratic = (a: Point, b: Point, c: Point, t: number): Point => {
  const axis = (i: 0 | 1) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i];
  return [axis(0), axis(1)];
};
