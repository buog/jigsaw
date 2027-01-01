/** The projects people can look at on the website. What `record-demo.ts` saved of each is in `public/data/<id>`. */
export type Project = {
  /** Also in links to it, such as getjigsaw.vercel.app/?see=jigsaw. */
  id: string;
  name: string;
  /** Whose it is, if it is not ours. Its license has to come with the files that are shown. */
  from?: { maker: string; code: string; license: string };
};

export const PROJECTS: Project[] = [
  {
    id: "supabase",
    name: "Supabase",
    from: { maker: "Supabase", code: "https://github.com/supabase/supabase", license: "Apache 2.0" },
  },
  {
    id: "nextjs",
    name: "Next.js",
    from: { maker: "Vercel", code: "https://github.com/vercel/next.js", license: "MIT" },
  },
  {
    id: "rattle",
    name: "Rattle",
    from: { maker: "Anthropic", code: "https://github.com/anthropics/rattle", license: "Apache 2.0" },
  },
  { id: "jigsaw", name: "Jigsaw" },
];

/** The project a link asks for, or the first one. */
export const projectIn = (search: string) =>
  PROJECTS.find(({ id }) => id === new URLSearchParams(search).get("see")) ?? PROJECTS[0];
