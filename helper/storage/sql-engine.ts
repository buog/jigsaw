/** Words that only one kind of database understands. */
const SIGNS: [string, RegExp][] = [
  [
    "Postgres",
    /\b(?:jsonb|timestamptz|bigserial|plpgsql|tsvector|create\s+extension|row\s+level\s+security)\b/gi,
  ],
  ["MySQL", /\bauto_increment\b|\bengine\s*=\s*innodb\b/gi],
  ["SQLite", /\bautoincrement\b|\bwithout\s+rowid\b|^\s*pragma\b/gim],
  ["SQL Server", /\bnvarchar\b|\bidentity\s*\(\s*1/gi],
];

/** The kind of database that SQL is written for, if it gives that away. */
export function engineOf(sql: string[]): string | undefined {
  const found = SIGNS.map(([name, sign]) => ({
    name,
    count: sql.reduce((sum, text) => sum + (text.match(sign)?.length ?? 0), 0),
  }));
  const best = found.toSorted((a, b) => b.count - a.count)[0];
  return best.count ? best.name : undefined;
}
