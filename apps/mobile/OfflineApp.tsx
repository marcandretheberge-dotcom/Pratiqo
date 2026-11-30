import { SafeAreaProvider } from "react-native-safe-area-context";
import { MissionLibrary } from "./src/offline/MissionLibrary";
import { selectReviewStorage } from "./src/offline/device";
import {useCallback,useEffect,useState} from "react";
import {ActivityIndicator} from "react-native";
import {italian,isReady} from "./src/offline/italian/storage";
import {CourseScreen} from "./src/offline/italian/CourseScreen";
import {lastMission,rememberMission} from "./src/offline/device";

// Dedicated internal binary: no online shell, native auth bridge or backend.
selectReviewStorage();
export default function OfflineApp() {
  const [screen,setScreen]=useState<"loading"|"course"|"library">("loading");
  useEffect(()=>{let alive=true;(async()=>{const open=italian&&await lastMission()==="italian-course"&&await isReady(italian);
    if(alive)setScreen(open?"course":"library");})().catch(()=>{if(alive)setScreen("library");});return()=>{alive=false;};},[]);
  const exit=useCallback(()=>{void rememberMission(null).then(()=>setScreen("library"));},[]);
  return <SafeAreaProvider>{screen==="loading"?<ActivityIndicator/>:screen==="course"&&italian?<CourseScreen pack={italian} onExit={exit}/>:
    <MissionLibrary italianCourse={italian} onOpenItalian={async()=>{await rememberMission("italian-course");setScreen("course");}}/>}</SafeAreaProvider>;
}
