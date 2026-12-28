import { useEffect, useState } from "react";
import type { ChatSummary } from "@shared/chat";
import { errorMessage } from "@shared/errors";
import { ErrorText } from "@/components/ErrorText";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { call } from "@/lib/helper";
import { byDay } from "./by-day";

type Props = { project: string; openId?: string | null; onOpen(id: string): Promise<void> };

/** Every earlier chat about this project, to read again or carry on with. */
export function PastChats({ project, openId, onOpen }: Props) {
  const [chats, setChats] = useState<ChatSummary[]>();
  const [error, setError] = useState<string>();
  const fail = (e: unknown) => setError(errorMessage(e));
  useEffect(() => {
    call("chats", { board: project }).then(setChats, fail);
  }, [project]);

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      {error && <ErrorText>{error}</ErrorText>}
      {chats?.length === 0 && <p className="text-muted-foreground">No chats yet.</p>}
      {byDay(chats ?? []).map(({ day, chats: used }) => (
        <Section key={day} title={day}>
          <div className="-mx-2">
            {used.map(({ id, title, about }) => (
              <ListRow key={id} aria-current={id === openId} onClick={() => void onOpen(id).catch(fail)}>
                <span className="min-w-0">
                  <span className="line-clamp-2">{title}</span>
                  <span className="block truncate text-[12px] text-muted-foreground">
                    {about ?? "Whole project"}
                  </span>
                </span>
              </ListRow>
            ))}
          </div>
        </Section>
      ))}
    </div>
  );
}
