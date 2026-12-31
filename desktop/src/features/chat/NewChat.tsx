import { Button } from "@/components/ui/button";

type Props = { project: string; questions: string[]; onAsk(question: string): void };

/** What a chat shows before anything is asked in it, in the middle at any height. */
export const NewChat = ({ project, questions, onAsk }: Props) => (
  // The Mac would let it bounce even when all of it fits.
  <div className="min-h-0 flex-1 overflow-y-auto overscroll-none">
    <div className="mx-auto flex min-h-full max-w-[720px] flex-col items-center justify-center gap-5 px-6 py-2">
      <h2 className="text-center text-[20px] font-semibold tracking-tight">
        What should we do in {project}?
      </h2>
      {questions.length > 0 && (
        <div role="group" aria-label="Questions to ask" className="flex flex-wrap justify-center gap-2">
          {questions.map((question) => (
            <Button
              key={question}
              size="sm"
              variant="outline"
              className="h-auto max-w-full rounded-full py-1.5 font-normal whitespace-normal"
              onClick={() => onAsk(question)}
            >
              {question}
            </Button>
          ))}
        </div>
      )}
    </div>
  </div>
);
