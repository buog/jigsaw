import type { Box } from "@/lib/geometry";
import { boxStyle } from "./box-style";

/** The area behind the parts of one group. Only a label: there is nothing to click. */
export const GroupZone = ({ label, box }: { label: string; box: Box }) => (
  <div
    className="absolute rounded-2xl bg-zone px-7 pt-3 text-[13px] whitespace-nowrap text-muted-foreground"
    style={boxStyle(box)}
  >
    {label}
  </div>
);
