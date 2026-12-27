import { BoardScreen } from "@/features/board/BoardScreen";
import { FailureDialog } from "@/features/drawing/FailureDialog";
import { DrawingsProvider } from "@/features/drawing/DrawingsProvider";
import { HomeScreen } from "@/features/home/HomeScreen";
import { useNavigation } from "@/features/navigation/useNavigation";

export function App() {
  const navigation = useNavigation();
  const { id } = navigation.place;
  return (
    <DrawingsProvider navigation={navigation}>
      {id ? <BoardScreen key={id} id={id} navigation={navigation} /> : <HomeScreen navigation={navigation} />}
      <FailureDialog />
    </DrawingsProvider>
  );
}
