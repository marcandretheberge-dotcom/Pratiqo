"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { TextCourseLanguage } from "@/lib/yo/foundations/experience";
import { italianPremiumPath } from "@/lib/yo/audio/italianPremium";
const ItalianAudioContext = createContext<Readonly<Record<string,string>>>({});
const CourseLanguageContext = createContext<TextCourseLanguage>("it");
/** Only paths for the current unit cross the server/client boundary. */
export function ItalianAudioProvider({paths,children,language="it"}:{paths:Readonly<Record<string,string>>;children:ReactNode;language?:TextCourseLanguage}){
  return <CourseLanguageContext.Provider value={language}><ItalianAudioContext.Provider value={paths}>{children}</ItalianAudioContext.Provider></CourseLanguageContext.Provider>;
}
export function useItalianAudioPath(text:string) {
  const paths = useContext(ItalianAudioContext);
  const language = useCourseLanguage();
  const key = text.normalize("NFC").trim();
  return (Object.hasOwn(paths, key) ? paths[key] : undefined)
    ?? (language === "it" ? italianPremiumPath(key) : undefined);
}
export function useCourseLanguage(){return useContext(CourseLanguageContext);}
