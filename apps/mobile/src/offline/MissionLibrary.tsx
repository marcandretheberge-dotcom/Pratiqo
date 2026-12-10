import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { usePalette, type Palette } from "../appearance";
import { packs, readProgressMessage, type Pack } from "./library";
import { downloadMission, installed, lastMission, openMission, rememberMission, saveProgress } from "./device";
import {courseId,courseTitle,type CoursePack} from "./italian/catalog";
import {installCourse,isReady} from "./italian/storage";

const origin="https://offline.invalid/";
const language:Record<string,string>={"it-bologna":"Italiano","es-hotel":"Español","en-counter":"English","fr-work":"Français","de-tandem":"Deutsch","pt-cafe":"Português","zh-teahouse":"中文","ja-workshop":"日本語"};
export function MissionLibrary({onExit,requested,courses,onOpenCourse}:{onExit?:()=>void;requested?:string;courses?:CoursePack[];onOpenCourse?:(p:CoursePack)=>Promise<void>}){
  const palette = usePalette();
  const s = useMemo(() => makeStyles(palette), [palette]);
  const [courseReady,setCourseReady]=useState<string[]>([]);
  useEffect(()=>{let alive=true;void Promise.all((courses??[]).map(async p=>await isReady(p).catch(()=>false)?courseId(p):"")).then(ids=>{if(alive)setCourseReady(ids.filter(Boolean));});return()=>{alive=false;};},[courses]);
  const [saved,setSaved]=useState<string[]>([]),[busy,setBusy]=useState(""),[done,setDone]=useState(0);
  const [current,setCurrent]=useState<{pack:Pack;html:string}|null>(null),[error,setError]=useState("");
  const [confirmed,setConfirmed]=useState(false);
  const source=useMemo(()=>current?{html:current.html,baseUrl:origin}:undefined,[current]);
  const active=useRef(false), mounted=useRef(false), writes=useRef(Promise.resolve());
  const open=useCallback(async(p:Pack)=>{
    const html=await openMission(p);
    await rememberMission(p.id);
    if(mounted.current){setConfirmed(false);setCurrent({pack:p,html});}
  },[]);
  useEffect(()=>{
    mounted.current=true;let cancelled=false;
    (async()=>{
      active.current=true;
      const available=(await Promise.all(packs.map(async p=>await installed(p)?p.id:""))).filter(Boolean);
      const last=requested??await lastMission(),p=packs.find(x=>x.id===last);
      if(cancelled)return;
      setSaved(available);
      if(p&&available.includes(p.id))await open(p);
    })().catch(()=>{if(!cancelled)setError("Impossible de reprendre la mission. Réessaie depuis la liste.")})
      .finally(()=>{if(!cancelled)active.current=false;});
    return()=>{mounted.current=false;cancelled=true;};
  },[requested,open]);
  const close=useCallback(()=>{
    if(active.current)return;
    if(current){
      active.current=true;
      void writes.current.then(()=>rememberMission(null)).then(()=>setCurrent(null))
        .catch(()=>setError("La progression n’a pas pu être enregistrée."))
        .finally(()=>{active.current=false;});
    }else onExit?.();
  },[current,onExit]);
  useEffect(()=>{const sub=BackHandler.addEventListener("hardwareBackPress",()=>{
    if(current||onExit||active.current){close();return true;}return false;
  });return ()=>sub.remove();},[current,onExit,close]);
  async function select(p:Pack){
    if(active.current)return;
    active.current=true;setError("");setBusy(p.id);setDone(0);
    try{
      if(!await installed(p)){
        await downloadMission(p,setDone);
        setSaved(s=>s.includes(p.id)?s:[...s,p.id]);
      }
      await open(p);
    }catch{
      if(!await installed(p).catch(()=>false))setSaved(s=>s.filter(id=>id!==p.id));
      setError("Mission indisponible. Vérifie ta connexion pour reprendre le téléchargement.");
    }finally{active.current=false;setBusy("");}
  }
  const back=<Pressable accessibilityRole="button" onPress={close} style={s.back}><Text style={s.link}>{current?"‹  Mes missions":"‹  Pratiqo"}</Text></Pressable>;
  return <SafeAreaView style={s.root}>
    {current?<><View style={s.bar}>{back}{confirmed?<Text style={s.meta}>Progression enregistrée</Text>:null}</View>
      <WebView key={current.pack.id} source={source} style={s.web}
        originWhitelist={["*"]} onShouldStartLoadWithRequest={req=>req.url==="about:blank"||req.url===origin}
        incognito sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} domStorageEnabled={false}
        allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never" mediaPlaybackRequiresUserAction allowsInlineMediaPlayback
        onOpenWindow={()=>{}} javaScriptCanOpenWindowsAutomatically={false}
        onContentProcessDidTerminate={()=>setCurrent(null)} onRenderProcessGone={()=>setCurrent(null)}
        onMessage={({nativeEvent})=>{
          if(nativeEvent.data==='{"type":"practice.close"}'){close();return;}
          const m=readProgressMessage(nativeEvent.data,current.pack);
          if(m){
            const step=m.key===current.pack.key;
            if(step)setConfirmed(false);
            writes.current=writes.current.then(()=>saveProgress(m.key,m.value)).then(()=>{if(step&&mounted.current)setConfirmed(true);})
              .catch(()=>setError("Progression non enregistrée sur cet appareil."));
          }
        }}/>
    </>:<ScrollView contentContainerStyle={s.list}>
      {onExit?back:null}
      <Text style={s.brand}>YoPratiqo</Text>
      {!!courses?.length&&<Text accessibilityRole="header" style={s.title}>Mes cours hors ligne</Text>}
      {courses?.map(p=>onOpenCourse?<Pressable key={courseId(p)} accessibilityRole="button" disabled={!!busy} style={s.row} onPress={async()=>{
        if(active.current)return;
        active.current=true;setBusy(courseId(p));setDone(0);setError("");
        try{if(!await isReady(p))await installCourse(p,setDone);await onOpenCourse(p);}
        catch{setCourseReady(ids=>ids.filter(id=>id!==courseId(p)));setError("Téléchargement incomplet. Reconnecte-toi et reprends : les fichiers vérifiés sont conservés.");}
        finally{active.current=false;if(mounted.current)setBusy("");}
      }}><View style={s.details}><Text style={s.name}>{courseTitle(p)}</Text><Text style={s.meta}>{p.units} unités{p.lessons?" · "+p.lessons+" leçons":""} · {Math.ceil(p.files.reduce((sum,f)=>sum+f.bytes,0)/1000000)} Mo</Text>
        <Text style={s.link}>{busy===courseId(p)?Math.floor(done/p.files.length*100)+" %":courseReady.includes(courseId(p))?"Reprendre le cours hors ligne":"Télécharger le cours"}</Text></View></Pressable>:null)}
      <Text accessibilityRole="header" style={s.title}>Mes missions hors ligne</Text>
      {packs.map(p=><Pressable key={p.id} accessibilityRole="button" disabled={!!busy}
        accessibilityLabel={p.title+", "+(saved.includes(p.id)?"Reprendre":"Télécharger")}
        onPress={()=>void select(p)} style={s.row}>
        <View style={s.details}><Text style={s.meta}>{language[p.id]} · {p.city}</Text><Text style={s.name}>{p.title}</Text>
          <Text style={s.link}>{busy===p.id?`${done} / ${p.files.length}`:saved.includes(p.id)?"Reprendre hors ligne":"Télécharger"}</Text></View>
        {busy===p.id?<ActivityIndicator/>:<Text accessibilityElementsHidden style={s.symbol}>{saved.includes(p.id)?"›":"↓"}</Text>}
      </Pressable>)}
    </ScrollView>}
    {error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
  </SafeAreaView>;
}
const makeStyles = (palette: Palette) => StyleSheet.create({
  root:{flex:1,backgroundColor:palette.surface},web:{flex:1},list:{padding:20,paddingBottom:40},bar:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingRight:12},
  brand:{color:palette.accent,fontWeight:"700",marginTop:10},title:{fontSize:26,fontWeight:"700",color:palette.text,marginVertical:16},
  row:{flexDirection:"row",alignItems:"center",paddingVertical:14,borderBottomWidth:1,borderColor:palette.border,gap:12},
  details:{flex:1,gap:3},name:{fontSize:18,fontWeight:"600",color:palette.text},meta:{fontSize:13,color:palette.muted},
  back:{minHeight:48,paddingHorizontal:14,justifyContent:"center"},link:{color:palette.accent,fontWeight:"600"},
  symbol:{fontSize:25,color:palette.accent},error:{padding:12,color:palette.errorText,backgroundColor:palette.errorSurface}
});
