"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { YoLocale } from "@/lib/yo/types";
import { getItalianBolognaAudioItem } from "@/lib/yo/audio/italianBolognaAudio";
import { learningLanguageId, learningLanguages } from "@/lib/yo/config/languages";
import { useCourseLanguage, useItalianAudioPath } from "../italian/ItalianAudioProvider";
import { ItalianModuleAudio } from "../italian/ItalianModuleAudio";
import { IntroAudio } from "../shared/IntroAudio";

const AutomaticAudio = createContext(true);
/** Opt-in presentation policy. Existing courses keep their current defaults. */
export function OnDemandLearningAudio({children}:{children:ReactNode}) {
 return <AutomaticAudio.Provider value={false}>{children}</AutomaticAudio.Provider>;
}

/** Keep the existing recorded Italian player; device fallback shares cancellation, delayed voices and slow playback. */
export function LearningAudio({text,locale,onListen,label,autoPlay=false}:{text:string;locale:YoLocale;onListen?:()=>void;label?:string;autoPlay?:boolean}) {
 const automatic=useContext(AutomaticAudio) && autoPlay;
 const language=useCourseLanguage();
 const id=learningLanguageId(language);
 const recorded=useItalianAudioPath(text) ?? (language==="it"?getItalianBolognaAudioItem(text)?.storagePath:undefined);
 if(recorded)return <div className="block"><ItalianModuleAudio text={text} locale={locale} onListen={onListen} label={label} autoPlay={automatic}/></div>;
 if(!id)return null;
 const preview={fr:"Voix de l’appareil",en:"Device voice",es:"Voz del dispositivo"}[locale];
 return <div className="space-y-1" data-audio-source="device" data-speech-locale={learningLanguages[id].speechLocale}><IntroAudio text={text} speechLocale={learningLanguages[id].speechLocale} locale={locale} onListen={onListen} label={label} autoPlay={automatic}/><p className="text-xs text-slate-600">{preview}</p></div>;
}
