import { basicsOf, isStore } from "@shared/basics";
import type { Part } from "@shared/board";
import type { Brand } from "./logos";

/** Names that are also plain words count only on their own or with a version: "Go 1.25", not "Go to checkout". */
const alone = (name: string) => `${name}(?= v?\\d| API\\b|,|\\)|$)`;

/** How each brand is written. Where two could match, the longer name comes first. */
const NAMES: Partial<Record<Brand, string>> = {
  claudecode: "Claude Code",
  claude: "Claude|Opus|Sonnet|Haiku",
  anthropic: "Anthropic",
  openai: "OpenAI|ChatGPT|GPT|Codex",
  gemini: "(?:Google )?Gemini",
  googlecloud: "Google Cloud|GCP",
  gmail: "Gmail",
  google: "Google",
  dynamodb: "(?:Amazon |AWS )?DynamoDB",
  // Those that are also plain words need the name of the company before them.
  s3: "(?:Amazon |AWS )?S3",
  lambda: `(?:Amazon |AWS )Lambda|${alone("Lambda")}`,
  sqs: "(?:Amazon |AWS )?SQS",
  sns: "(?:Amazon |AWS )?SNS",
  ses: "(?:Amazon |AWS )?SES",
  rds: "(?:Amazon |AWS )?RDS",
  elasticache: "(?:Amazon |AWS )?ElastiCache",
  kinesis: "(?:Amazon |AWS )?Kinesis",
  apigateway: "(?:Amazon |AWS )API Gateway",
  cloudfront: "(?:Amazon |AWS )?CloudFront",
  cloudwatch: "(?:Amazon |AWS )?CloudWatch",
  cognito: "(?:Amazon |AWS )?Cognito",
  bedrock: "(?:Amazon |AWS )?Bedrock",
  ec2: "(?:Amazon |AWS )?EC2",
  route53: "(?:Amazon |AWS )?Route ?53",
  aws: "AWS|Amazon Web Services",
  azure: "(?:Microsoft )?Azure",
  microsoft: "Microsoft",
  algolia: "Algolia",
  angular: "Angular",
  astro: alone("Astro"),
  auth0: "Auth0",
  bun: alone("Bun"),
  celery: alone("Celery"),
  clerk: alone("Clerk"),
  clickhouse: "ClickHouse",
  cloudflare: "Cloudflare",
  cockroach: "CockroachDB",
  cursor: alone("Cursor"),
  datadog: "Datadog",
  deno: "Deno",
  discord: "Discord",
  django: "Django",
  docker: "Docker",
  dotnet: "\\.NET|ASP\\.NET(?: Core)?",
  duckdb: "DuckDB",
  elasticsearch: "Elasticsearch",
  electron: alone("Electron"),
  expo: alone("Expo"),
  express: alone("Express(?:\\.js)?"),
  fastapi: "FastAPI",
  figma: "Figma",
  firebase: "Firebase|Firestore",
  flask: alone("Flask"),
  flutter: "Flutter",
  github: "GitHub",
  gitlab: "GitLab",
  go: alone("Go"),
  graphql: "GraphQL",
  hono: "Hono",
  huggingface: "Hugging Face",
  jira: "Jira",
  kafka: "(?:Apache )?Kafka",
  kotlin: "Kotlin",
  kubernetes: "Kubernetes",
  langchain: "LangChain|LangGraph",
  laravel: "Laravel",
  linear: alone("Linear"),
  mariadb: "MariaDB",
  mistral: "Mistral",
  mongodb: "MongoDB",
  mysql: "MySQL",
  neo4j: "Neo4j",
  neon: alone("Neon"),
  nestjs: "NestJS",
  nextjs: "Next\\.js",
  nginx: "[Nn]ginx|NGINX",
  nodejs: "Node(?:\\.js)?",
  notion: alone("Notion"),
  okta: "Okta",
  ollama: "Ollama",
  paypal: "PayPal",
  planetscale: "PlanetScale",
  postgres: "Postgres(?:QL)?",
  posthog: "PostHog",
  prisma: "Prisma",
  python: "Python",
  qdrant: "Qdrant",
  rabbitmq: "RabbitMQ",
  rails: "(?:Ruby on )?Rails",
  react: alone("React"),
  redis: "Redis",
  remix: alone("Remix"),
  resend: alone("Resend"),
  rust: alone("Rust"),
  sentry: "Sentry",
  shopify: "Shopify",
  slack: "Slack",
  snowflake: "Snowflake",
  spring: "Spring(?: Boot|(?= \\d|,|$))",
  sqlite: "SQLite",
  stripe: "Stripe",
  supabase: "Supabase",
  svelte: "Svelte(?:Kit)?",
  swift: alone("Swift(?:UI)?"),
  tauri: "Tauri",
  telegram: "Telegram",
  temporal: alone("Temporal"),
  turso: "Turso",
  twilio: "Twilio",
  typescript: "TypeScript",
  upstash: "Upstash",
  vercel: "Vercel",
  vite: "Vite",
  vue: "Vue(?:\\.js)?",
  whatsapp: "WhatsApp",
};

/** Only where a name starts an item, so "not a Postgres dump" and "OpenID" say nothing. */
const MENTION = new RegExp(
  `(?<=^|, |\\(|\\b(?:or|and|on|in|with) )(?:an? )?(?:${Object.entries(NAMES)
    .map(([brand, name]) => `(?<${brand}>${name})`)
    .join("|")})(?![A-Za-z_])`,
  "g",
);

type Mention = { brand: Brand; index: number; text: string };

/** The products a text names, in order. */
export const findBrands = (text: string): Mention[] =>
  [...text.matchAll(MENTION)].map((match) => {
    const [brand, name] = Object.entries(match.groups!).find(([, found]) => found)! as [Brand, string];
    return { brand, index: match.index + match[0].length - name.length, text: name };
  });

/** The brand a text is about: named first, and the only one. */
function onlyBrand(text: string) {
  const found = findBrands(text);
  return found[0]?.index === 0 && new Set(found.map(({ brand }) => brand)).size === 1 ? found[0] : undefined;
}

/**
 * The product a part is, if it is one. "GitHub" is, and so is a database that runs on Postgres.
 * "GitHub events" is code of the repository itself, and an app made with Next.js is not Next.js.
 */
export function brandOf(part: Part): Brand | undefined {
  if (part.kind === "person" || part.kind === "module") return undefined;
  const named = onlyBrand(part.name);
  if (named && (part.kind === "external" || named.text === part.name)) return named.brand;

  const labels = isStore(part) ? ["Type"] : part.kind === "model" ? ["Model", "Models"] : [];
  const says = basicsOf(part).find(({ label }) => labels.includes(label))?.value;
  // "Postgres 17 on Supabase" is Postgres.
  return says ? onlyBrand(says.split(" on ")[0]!)?.brand : undefined;
}
