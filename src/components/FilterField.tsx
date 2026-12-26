import { Search } from "lucide-react";
import { TextInput } from "./TextInput";

type Props = { label: string; value: string; onChange(value: string): void };

/** Narrows a long list as you type. */
export function FilterField({ label, value, onChange }: Props) {
  return <TextInput icon={Search} placeholder={label} value={value} onChange={onChange} />;
}
