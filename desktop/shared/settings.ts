import { z } from "zod";

/** The models a person can pick, the most careful first. */
export const MODELS = [
  { id: "claude-opus-5-6", name: "Claude Opus 5.6" },
  { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6" },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5" },
];
export const DEFAULT_MODEL = MODELS[0].id;

/** One that is not in the list came from BOARD_MODEL, so it is called what it was called there. */
export const modelName = (id: string) => MODELS.find((model) => model.id === id)?.name ?? id;

/** The models to pick from, and the one in use if it is not among them. */
export const modelsWith = (id: string) =>
  MODELS.some((model) => model.id === id) ? MODELS : [...MODELS, { id, name: modelName(id) }];

/** To add a setting: a line here, its default below, and a row in SettingsDialog. */
const Settings = z.object({
  /** The Claude account Claude Code is signed in to, or an API key. */
  runOn: z.enum(["login", "key"]),
  /** Model ids. */
  drawWith: z.string().min(1),
  answerWith: z.string().min(1),
  /** Whether the insides of the board on screen are drawn in the background. */
  drawAhead: z.boolean(),
  /** Whether the board on screen is updated when its code changes. */
  followCode: z.boolean(),
  /** The projects whose tests and other checks Claude may run, by id. */
  runsChecks: z.array(z.string()),
});
export type Settings = z.infer<typeof Settings>;

export const defaults = (model = DEFAULT_MODEL): Settings => ({
  runOn: "login",
  drawWith: model,
  answerWith: model,
  drawAhead: true,
  followCode: true,
  runsChecks: [],
});

/** What can be used of saved or sent settings. A wrong value is left out, so one mistake does not lose the rest. */
export function readSettings(from: unknown): Partial<Settings> {
  if (!from || typeof from !== "object") return {};
  const right = Object.entries(Settings.shape).flatMap(([name, kind]) => {
    const { success, data } = kind.safeParse((from as Record<string, unknown>)[name]);
    return success ? [[name, data]] : [];
  });
  return Object.fromEntries(right) as Partial<Settings>;
}

/** What Claude has on this computer. It can draw once both are true. */
export type Setup = {
  installed: boolean;
  /** Or has an API key, if it runs on that. */
  signedIn: boolean;
  /** Whether Claude Code is being installed right now. */
  installing?: boolean;
};

/** The Claude account that drawings and answers run on. */
export type Account = { signedIn: boolean; /** Such as an email address and a plan. */ name: string };
