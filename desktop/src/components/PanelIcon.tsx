import type { SVGProps } from "react";

/** A window with a panel on one side. */
const panelIcon = (line: number) =>
  function PanelIcon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden {...props}>
        <rect x="2.5" y="4" width="19" height="16" rx="4.5" />
        <path d={`M${line} 4v16`} />
      </svg>
    );
  };
export const LeftPanelIcon = panelIcon(9);
export const RightPanelIcon = panelIcon(15);
