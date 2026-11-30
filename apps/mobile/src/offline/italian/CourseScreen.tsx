import React,{useEffect,useMemo,useRef,useState} from "react";
import {BackHandler,Pressable,Text,View} from "react-native";
import {WebView} from "react-native-webview";
import {SafeAreaView} from "react-native-safe-area-context";
import {coursePage,readScope,readState,save} from "./storage";
import {courseTitle,type CoursePack} from "./catalog";

export function CourseScreen({pack,onExit}:{pack:CoursePack;onExit:()=>void}){
  const view=useRef<WebView<object>>(null),pending=useRef(Promise.resolve()),[note,setNote]=useState("");
  const uri=coursePage(pack),source=useMemo(()=>({uri}),[uri]);
  function close(){void pending.current.then(onExit);}
  useEffect(()=>{const sub=BackHandler.addEventListener("hardwareBackPress",()=>{void pending.current.then(onExit);return true;});return ()=>sub.remove();},[onExit]);
  return <SafeAreaView style={{flex:1,backgroundColor:"white"}}>
    <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:14,justifyContent:"space-between"}}>
      <Pressable accessibilityRole="button" style={{minHeight:46,justifyContent:"center"}} onPress={close}><Text style={{color:"#12614d",fontWeight:"700"}}>‹  Bibliothèque</Text></Pressable><Text>{courseTitle(pack)} · Hors ligne</Text>
    </View>
    <WebView<object> ref={view} source={source} originWhitelist={["*"]} allowingReadAccessToURL={readScope(pack)}
      allowFileAccess allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false} mixedContentMode="never"
      domStorageEnabled={false} incognito thirdPartyCookiesEnabled={false} sharedCookiesEnabled={false}
      mediaPlaybackRequiresUserAction allowsInlineMediaPlayback javaScriptCanOpenWindowsAutomatically={false}
      onShouldStartLoadWithRequest={r=>r.url===uri} onOpenWindow={()=>{}}
      onMessage={({nativeEvent:e})=>{
        if(e.url!==uri||e.data.length>550000)return;
        try{const m=JSON.parse(e.data);
          if(m.type==="ready"){void pending.current.then(()=>readState(pack)).then(state=>view.current?.injectJavaScript("(window.startOfflineCourse || window.startItalianCourse)("+JSON.stringify(state)+");true;")).catch(()=>setNote("Impossible de lire la progression."));}
          if(m.type==="store"){pending.current=pending.current.then(()=>save(pack,m.key,m.value)).catch(()=>setNote("La progression n’a pas pu être enregistrée."));}
          if(m.type==="outside")setNote(m.mission?"Retrouve « L’Italie en train » dans la bibliothèque.":"Cette destination n’est pas dans le cours téléchargé.");
          if(m.type==="routeError")setNote("Cette étape ne peut pas être ouverte.");
        }catch{setNote("Impossible de lire cette étape.");}
      }}/>
    {note?<Text accessibilityRole="alert" onPress={()=>setNote("")} style={{padding:12,color:"#6a3900"}}>{note}</Text>:null}
  </SafeAreaView>;
}
