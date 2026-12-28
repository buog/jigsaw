import { Switch as Primitive } from "radix-ui";

type Props = { label: string; on: boolean; onChange(on: boolean): void };

/** Turns one thing on or off. */
export const Switch = ({ label, on, onChange }: Props) => (
  <Primitive.Root
    aria-label={label}
    checked={on}
    onCheckedChange={onChange}
    className="h-5 w-8.5 shrink-0 cursor-pointer rounded-full bg-input p-0.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:bg-good"
  >
    <Primitive.Thumb className="block size-4 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-3.5" />
  </Primitive.Root>
);
