import type { Box } from "@/lib/geometry";

export const boxStyle = ({ x, y, w, h }: Box) => ({ left: x, top: y, width: w, height: h });
