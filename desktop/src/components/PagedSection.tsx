import { useState, type ReactNode } from "react";
import { pageOf } from "@/lib/pages";
import { Pager } from "./Pager";
import { Section } from "./Section";

type Props<T> = {
  title: string;
  items: readonly T[];
  pageSize: number;
  /** Draws the items of one page. */
  children(items: T[]): ReactNode;
};

/** A titled list that shows one page at a time. Shows nothing when the list is empty. */
export function PagedSection<T>({ title, items, pageSize, children }: Props<T>) {
  const [index, setIndex] = useState(0);
  const page = pageOf(items, index, pageSize);
  if (items.length === 0) return null;
  return (
    <Section
      title={title}
      action={<Pager index={page.index} count={page.count} label={title} onChange={setIndex} />}
    >
      {children(page.items)}
    </Section>
  );
}
