import type { ThemedToken } from "shiki/core";

export const ColouredLine = ({ tokens }: { tokens: ThemedToken[] }) =>
  tokens.map((token) => (
    <span key={token.offset} style={token.htmlStyle}>
      {token.content}
    </span>
  ));
