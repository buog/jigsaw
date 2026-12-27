import { cn } from "cn";
import {
  AppWindow,
  Brain,
  Cpu,
  Database,
  Globe,
  Layers,
  Package,
  Server,
  Terminal,
  User,
  type LucideIcon,
} from "lucide-react";
import type { Part, PartKind } from "@shared/board";
import { BrandLogo } from "@/features/brands/BrandLogo";
import { brandOf } from "@/features/brands/find-brands";

const ICONS: Record<PartKind, LucideIcon> = {
  person: User,
  app: AppWindow,
  cli: Terminal,
  service: Server,
  worker: Cpu,
  store: Database,
  queue: Layers,
  model: Brain,
  external: Globe,
  module: Package,
};

/** The logo of the product a part is, or else an icon for its kind. */
export function PartIcon({ part, className }: { part: Part; className?: string }) {
  const brand = brandOf(part);
  const Icon = ICONS[part.kind];
  const style = cn("size-4 shrink-0 text-muted-foreground", className);
  return brand ? (
    <BrandLogo brand={brand} className={style} />
  ) : (
    <Icon aria-hidden="true" className={style} />
  );
}
