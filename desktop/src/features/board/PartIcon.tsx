import { cn } from "cn";
import {
  AppWindow,
  Bot,
  Brain,
  CodeXml,
  Cpu,
  Database,
  Globe,
  Layers,
  Server,
  Terminal,
  User,
  type LucideIcon,
} from "lucide-react";
import { kindOf } from "@shared/basics";
import type { Part, PartKind } from "@shared/board";
import { BrandLogo } from "@/features/brands/BrandLogo";
import { brandOf } from "@/features/brands/find-brands";

const KINDS: Record<PartKind, { icon: LucideIcon; meaning: string }> = {
  person: { icon: User, meaning: "Person" },
  app: { icon: AppWindow, meaning: "App people use" },
  cli: { icon: Terminal, meaning: "Command-line tool" },
  agent: { icon: Bot, meaning: "AI agent" },
  service: { icon: Server, meaning: "Answers requests" },
  worker: { icon: Cpu, meaning: "Works in the background" },
  store: { icon: Database, meaning: "Keeps data" },
  queue: { icon: Layers, meaning: "Queue of waiting work" },
  model: { icon: Brain, meaning: "AI model" },
  external: { icon: Globe, meaning: "Outside product" },
  module: { icon: CodeXml, meaning: "Code inside a program" },
};

/** The logo of the product a part is, or else an icon for its kind. */
export function PartIcon({ part, className }: { part: Part; className?: string }) {
  const brand = brandOf(part);
  const { icon: Icon } = KINDS[kindOf(part)];
  const style = cn("size-4 shrink-0", className);
  if (brand) return <BrandLogo brand={brand} className={style} />;
  return <Icon aria-hidden="true" className={cn(style, "text-muted-foreground")} />;
}

/** What kind of thing a part is, in words. It always has the icon, so people learn what that means. */
export function PartKindLabel({ part }: { part: Part }) {
  const { icon: Icon, meaning } = KINDS[kindOf(part)];
  return (
    <p className="flex items-center gap-1.5 text-muted-foreground">
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {meaning}
    </p>
  );
}
