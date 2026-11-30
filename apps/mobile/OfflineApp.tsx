import { SafeAreaProvider } from "react-native-safe-area-context";
import { MissionLibrary } from "./src/offline/MissionLibrary";
import { selectReviewStorage } from "./src/offline/device";
import {useCallback,useEffect,useState} from "react";
import {ActivityIndicator} from "react-native";
import {courses,isReady} from "./src/offline/italian/storage";
import {courseId,type CoursePack} from "./src/offline/italian/catalog";
import {CourseScreen} from "./src/offline/italian/CourseScreen";
import {lastMission,rememberMission} from "./src/offline/device";

// Dedicated internal binary: no online shell, native auth bridge or backend.
selectReviewStorage();
export default function OfflineApp() {
  const [screen,setScreen]=useState<"loading"|"course"|"library">("loading");
  const [selected,setSelected]=useState<CoursePack|null>(null);
  useEffect(()=>{let alive=true;(async()=>{const last=await lastMission(),p=courses.find(x=>courseId(x)===last);
    const open=p&&await isReady(p);
    if(alive){setSelected(open?p:null);setScreen(open?"course":"library");}})().catch(()=>{if(alive)setScreen("library");});return()=>{alive=false;};},[]);
  const exit=useCallback(()=>{void rememberMission(null).then(()=>setScreen("library"));},[]);
  return <SafeAreaProvider>{screen==="loading"?<ActivityIndicator/>:screen==="course"&&selected?<CourseScreen key={courseId(selected)} pack={selected} onExit={exit}/>:
    <MissionLibrary courses={courses} onOpenCourse={async p=>{await rememberMission(courseId(p));setSelected(p);setScreen("course");}}/>}</SafeAreaProvider>;
}
