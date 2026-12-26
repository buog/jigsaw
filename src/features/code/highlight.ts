import type { HighlighterCore, LanguageRegistration, ThemedToken } from "shiki/core";

type Grammar = () => Promise<{ default: LanguageRegistration[] }>;

// Each one is loaded the first time a file needs it.
const GRAMMARS: Record<string, Grammar> = {
  astro: () => import("@shikijs/langs/astro"),
  c: () => import("@shikijs/langs/c"),
  cpp: () => import("@shikijs/langs/cpp"),
  csharp: () => import("@shikijs/langs/csharp"),
  css: () => import("@shikijs/langs/css"),
  docker: () => import("@shikijs/langs/docker"),
  go: () => import("@shikijs/langs/go"),
  html: () => import("@shikijs/langs/html"),
  java: () => import("@shikijs/langs/java"),
  javascript: () => import("@shikijs/langs/javascript"),
  json: () => import("@shikijs/langs/json"),
  kotlin: () => import("@shikijs/langs/kotlin"),
  markdown: () => import("@shikijs/langs/markdown"),
  php: () => import("@shikijs/langs/php"),
  python: () => import("@shikijs/langs/python"),
  ruby: () => import("@shikijs/langs/ruby"),
  rust: () => import("@shikijs/langs/rust"),
  shellscript: () => import("@shikijs/langs/shellscript"),
  sql: () => import("@shikijs/langs/sql"),
  svelte: () => import("@shikijs/langs/svelte"),
  swift: () => import("@shikijs/langs/swift"),
  terraform: () => import("@shikijs/langs/terraform"),
  toml: () => import("@shikijs/langs/toml"),
  tsx: () => import("@shikijs/langs/tsx"),
  typescript: () => import("@shikijs/langs/typescript"),
  vue: () => import("@shikijs/langs/vue"),
  yaml: () => import("@shikijs/langs/yaml"),
};
const BY_EXTENSION: Record<string, string> = {
  bash: "shellscript",
  cc: "cpp",
  cjs: "javascript",
  cs: "csharp",
  cts: "typescript",
  dockerfile: "docker",
  h: "c",
  hcl: "terraform",
  hpp: "cpp",
  js: "javascript",
  jsx: "tsx",
  kt: "kotlin",
  md: "markdown",
  mdx: "markdown",
  mjs: "javascript",
  mts: "typescript",
  py: "python",
  pyi: "python",
  rb: "ruby",
  rs: "rust",
  sh: "shellscript",
  tf: "terraform",
  tfvars: "terraform",
  ts: "typescript",
  yml: "yaml",
  zsh: "shellscript",
};
/** Colouring anything longer would make the window stutter. */
const MAX_CHARS = 200_000;

/** The language of a file from its name, or null if it is shown as plain text. */
export function languageOf(file: string): string | null {
  const extension = file.split("/").pop()!.toLowerCase().split(".").pop()!;
  const language = BY_EXTENSION[extension] ?? extension;
  return Object.hasOwn(GRAMMARS, language) ? language : null;
}

let highlighter: Promise<HighlighterCore> | undefined;

async function createHighlighter() {
  const [{ createHighlighterCore }, { createJavaScriptRegexEngine }, light, dark] = await Promise.all([
    import("shiki/core"),
    import("shiki/engine/javascript"),
    import("@shikijs/themes/github-light"),
    import("@shikijs/themes/github-dark"),
  ]);
  return createHighlighterCore({
    themes: [light.default, dark.default],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
}

/** The coloured pieces of every line, or null when the file is better left plain. */
export async function highlight(file: string, text: string): Promise<ThemedToken[][] | null> {
  const lang = languageOf(file);
  if (!lang || text.length > MAX_CHARS) return null;
  highlighter ??= createHighlighter();
  const shiki = await highlighter;
  await shiki.loadLanguage(GRAMMARS[lang]);
  return shiki.codeToTokens(text, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: "light-dark()",
  }).tokens;
}
