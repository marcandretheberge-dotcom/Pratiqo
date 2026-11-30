import { SafeAreaProvider } from "react-native-safe-area-context";
import { MissionLibrary } from "./src/offline/MissionLibrary";
import { selectReviewStorage } from "./src/offline/device";

// Dedicated internal binary: no online shell, native auth bridge or backend.
selectReviewStorage();
export default function OfflineApp() {
  return <SafeAreaProvider><MissionLibrary/></SafeAreaProvider>;
}
