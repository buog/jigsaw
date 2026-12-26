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
import type { PartKind } from "@shared/board";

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

export function PartIcon({ kind, className }: { kind: PartKind; className?: string }) {
  const Icon = ICONS[kind];
  return <Icon aria-hidden="true" className={cn("size-4 shrink-0 text-muted-foreground", className)} />;
}
