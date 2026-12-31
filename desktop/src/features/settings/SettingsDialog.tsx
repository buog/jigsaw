import type { ReactNode } from "react";
import { projectName } from "@shared/board-id";
import { modelsWith } from "@shared/settings";
import { ErrorText } from "@/components/ErrorText";
import { Modal } from "@/components/Modal";
import { Picker } from "@/components/Picker";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import { RunsOn } from "./RunsOn";
import { useSettings } from "./useSettings";

/** Everything a person can set. Changes are kept at once. */
export function SettingsDialog({ onClose }: { onClose(): void }) {
  const { settings, problem, change } = useSettings();
  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="mt-2 divide-y">
        {settings && (
          <>
            <RunsOn now={settings.runOn} />
            <Row title="Drawing" note="Draws the boards">
              <Picker
                label="Drawing"
                value={settings.drawWith}
                choices={modelsWith(settings.drawWith)}
                onChange={(drawWith) => change({ drawWith })}
              />
            </Row>
            <Row title="Chat" note="Answers your questions">
              <Picker
                label="Chat"
                value={settings.answerWith}
                choices={modelsWith(settings.answerWith)}
                onChange={(answerWith) => change({ answerWith })}
              />
            </Row>
            <Row title="Keep up to date" note="Updates a board when its code changes. Uses some Claude.">
              <Switch
                label="Keep up to date"
                on={settings.followCode}
                onChange={(followCode) => change({ followCode })}
              />
            </Row>
            <Row
              title="Draw ahead"
              note="Draws the insides of parts before you open them. Uses up your plan or credit faster."
            >
              <Switch
                label="Draw ahead"
                on={settings.drawAhead}
                onChange={(drawAhead) => change({ drawAhead })}
              />
            </Row>
            {settings.runsChecks.length > 0 && (
              <Row
                title="Running tests"
                note={`Claude may run the tests of ${settings.runsChecks.map(projectName).join(", ")}, in a copy and without internet.`}
              >
                <Button size="sm" variant="outline" onClick={() => void change({ runsChecks: [] })}>
                  Stop allowing
                </Button>
              </Row>
            )}
          </>
        )}
      </div>
      {problem && <ErrorText className="mt-2">{problem}</ErrorText>}
    </Modal>
  );
}

const Row = ({ title, note, children }: { title: string; note: string; children?: ReactNode }) => (
  <div className="flex items-center justify-between gap-4 py-3 last:pb-1">
    <div className="min-w-0">
      <div className="font-medium">{title}</div>
      <p className="text-[12px] wrap-break-word text-muted-foreground">{note}</p>
    </div>
    {children}
  </div>
);
