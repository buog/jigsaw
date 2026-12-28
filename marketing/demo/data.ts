import type { Board } from "@shared/board";
import type { Turn } from "@shared/chat";

/** What `record-demo.ts` saves for the demo. Files are beside it, one each, as text. */
export type DemoData = {
  /** The project's own board first, then the insides of its parts. */
  boards: { id: string; board: Board }[];
  answers: { question: string; highlight: string[]; turn: Turn }[];
};
