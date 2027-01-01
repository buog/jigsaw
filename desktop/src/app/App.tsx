import { FailureDialog } from "@/features/drawing/FailureDialog";
import { DrawingsProvider } from "@/features/drawing/DrawingsProvider";
import { HomeScreen } from "@/features/home/HomeScreen";
import { useNavigation } from "@/features/navigation/useNavigation";
import { ProjectScreen } from "@/features/projects/ProjectScreen";
import { SettingsProvider } from "@/features/settings/SettingsProvider";
import { UpdateProvider } from "@/features/update/UpdateProvider";
import { rootId } from "@shared/board-id";
import { Recovery } from "./Recovery";

export const App = () => (
  <Recovery>
    <Screens />
  </Recovery>
);

function Screens() {
  const navigation = useNavigation();
  const { id } = navigation.place;
  return (
    <SettingsProvider>
      <UpdateProvider>
        <DrawingsProvider navigation={navigation}>
          {id ? (
            <ProjectScreen key={rootId(id)} id={id} navigation={navigation} />
          ) : (
            <HomeScreen navigation={navigation} />
          )}
          <FailureDialog />
        </DrawingsProvider>
      </UpdateProvider>
    </SettingsProvider>
  );
}
