import type { ReactNode } from "react";
import { MODELS, modelName } from "@shared/settings";
import { ErrorText } from "@/components/ErrorText";
import { Modal } from "@/components/Modal";
import { Picker } from "@/components/Picker";
import { Switch } from "@/components/Switch";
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
            <Row title="Follow GitHub" note="Updates a board when something is merged. Uses some Claude.">
              <Switch
                label="Follow GitHub"
                on={settings.followGitHub}
                onChange={(followGitHub) => change({ followGitHub })}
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

/** The models to pick from, and the one in use if it is not among them. */
const modelsWith = (id: string) =>
  MODELS.some((model) => model.id === id) ? MODELS : [...MODELS, { id, name: modelName(id) }];
