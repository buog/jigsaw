import { Settings } from "lucide-react";
import { isShared, projectName } from "@shared/board-id";
import { ErrorText } from "@/components/ErrorText";
import { IconButton } from "@/components/IconButton";
import { ListRow } from "@/components/ListRow";
import { PagedSection } from "@/components/PagedSection";
import { useDrawings } from "../drawing/useDrawings";
import { TitleBar } from "../navigation/TitleBar";
import type { Navigation } from "../navigation/useNavigation";
import { projectPlace } from "../navigation/history";
import { AddProject } from "../projects/AddProject";
import { useProjects } from "../projects/useProjects";
import { SetUpClaude } from "../setup/SetUpClaude";
import { useSetup } from "../setup/useSetup";
import { useSettings } from "../settings/useSettings";

const PROJECTS_PER_PAGE = 6;

/** Pick a repository, or open a new one. */
export function HomeScreen({ navigation }: { navigation: Navigation }) {
  const { projects, error } = useProjects();
  const drawings = useDrawings();
  const settings = useSettings();
  const { setup, ready, check } = useSetup();
  return (
    <>
      <TitleBar navigation={navigation}>
        <IconButton icon={Settings} label="Settings" shortcut="⌘," onClick={settings.open} />
      </TitleBar>
      <main className="mx-auto flex h-full w-[380px] max-w-[calc(100%-32px)] flex-col justify-center gap-4 pb-16">
        <h1 className="mb-2 text-center text-[22px] font-semibold tracking-tight">Build something amazing</h1>
        {ready ? <AddProject /> : setup && <SetUpClaude setup={setup} onDone={check} />}
        {error && <ErrorText className="px-1">{error}</ErrorText>}
        <PagedSection title="Projects" items={projects} pageSize={PROJECTS_PER_PAGE}>
          {(page) => (
            <ul>
              {page.map(({ id, repo, summary, folder }) => {
                const name = projectName(id);
                return (
                  <li key={id}>
                    <ListRow
                      className="gap-0 px-3 py-2"
                      title={folder ?? summary}
                      onClick={() => void drawings.open(projectPlace(id))}
                    >
                      {!folder && (
                        <span className="text-muted-foreground">{repo.slice(0, -name.length)}</span>
                      )}
                      <span className="font-medium">{name}</span>
                      {isShared(id) && <span className="ml-2 text-muted-foreground">Shared</span>}
                    </ListRow>
                  </li>
                );
              })}
            </ul>
          )}
        </PagedSection>
      </main>
    </>
  );
}
