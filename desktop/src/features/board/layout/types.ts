import type { Box, Point } from "@/lib/geometry";

export type Placement = Box & { groups: Record<string, Box>; parts: Record<string, Box> };
export type Layout = Placement & { wires: Record<string, Point[]> };
