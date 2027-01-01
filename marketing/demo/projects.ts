import { siAnthropic, siNextdotjs, siOllama, siSupabase } from "simple-icons";
import { OLDER_LOGOS } from "@/features/brands/older-logos";

/** The projects people can look at on the website. What `record-demo.ts` saved of each is in `public/data/<id>`. */
export type Project = {
  /** Also in links to it, such as getjigsaw.vercel.app/?see=jigsaw. */
  id: string;
  name: string;
  /** Where its code is, if everyone can see it. Its license has to come with the files that are shown. */
  code?: string;
  /** One shape on a square of 24 by 24. Without one, it gets the icon of Jigsaw. */
  logo?: string;
};

export const PROJECTS: Project[] = [
  {
    id: "supabase",
    name: "Supabase",
    code: "https://github.com/supabase/supabase",
    logo: siSupabase.path,
  },
  {
    id: "nextjs",
    name: "Next.js",
    code: "https://github.com/vercel/next.js",
    logo: siNextdotjs.path,
  },
  {
    id: "rattle",
    name: "Rattle",
    code: "https://github.com/anthropics/rattle",
    logo: siAnthropic.path,
  },
  {
    id: "codex",
    name: "Codex",
    code: "https://github.com/openai/codex",
    logo: OLDER_LOGOS.openai.path,
  },
  {
    id: "ollama",
    name: "Ollama",
    code: "https://github.com/ollama/ollama",
    logo: siOllama.path,
  },
  { id: "jigsaw", name: "Jigsaw", code: "https://github.com/buog/jigsaw" },
];

/** The project a link asks for, or the first one. */
export const projectIn = (search: string) =>
  PROJECTS.find(({ id }) => id === new URLSearchParams(search).get("see")) ?? PROJECTS[0];
