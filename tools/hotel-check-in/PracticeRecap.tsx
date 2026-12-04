import {useState} from "react";
import {tr,type Locale} from "../../lib/yo/scenarios/practice";
import type {practiceRecap} from "../../lib/yo/scenarios/recap";

type Props={locale:Locale;targetLang:string;recap:ReturnType<typeof practiceRecap>;onRetry:(index:number,typed:string)=>void};

/** One optional model-recall round. Every card comes from a recorded
 * first choice and the authored correction, never a fabricated score. */
export function PracticeRecap({locale,targetLang,recap,onRetry}:Props){
 const t=(fr:string,en:string,es:string)=>tr(fr,en,es)[locale];
 const [active,setActive]=useState<number|null>(null),[typed,setTyped]=useState("");
 const item=recap.round.find(row=>row.index===active);
 function next(){setTyped("");setActive(recap.pending[0]?.index??null);}
 return <section className="recap" data-testid="practice-recap" aria-label={t("Points à revoir","Points to revisit","Puntos para repasar")}>
  <h3>{t("Points à revoir","Points to revisit","Puntos para repasar")}</h3>
  {recap.known!==recap.total&&<p role="status">{t("Seules les réponses enregistrées sont affichées.","Only recorded responses are shown.","Solo se muestran las respuestas registradas.")}</p>}
  {recap.items.length===0&&recap.known===recap.total?<p>{t("Toutes les premières réponses étaient correctes, sans aide.","All first choices were correct, without help.","Todas las primeras elecciones fueron correctas, sin ayuda.")}</p>:null}
  {item?<div className="recap-retry" data-testid="practice-retry">
   <p>{item.beat.task[locale]}</p>
   {item.retryMatch===undefined?<form onSubmit={event=>{event.preventDefault();onRetry(item.index,typed);}}>
    <label htmlFor="practice-model">{t("Écris la réponse modèle de mémoire.","Recall the model answer.","Escribe de memoria la respuesta modelo.")}</label>
    <input id="practice-model" lang={targetLang} value={typed} onChange={event=>setTyped(event.target.value)} maxLength={240} autoComplete="off" autoCorrect="off" spellCheck={false} required/>
    <button type="submit" className="main-action" disabled={!typed.trim()}>{t("Vérifier","Check","Comprobar")}</button>
   </form>:<div role="status"><p>{item.retryMatch?t("La forme correspond au modèle.","Matches the model.","Coincide con el modelo."):t("Compare avec la forme modèle.","Compare with the model form.","Compara con la forma modelo.")}</p>
    <p lang={targetLang}><strong>{item.beat.answer}</strong></p>
    <button className="main-action" type="button" onClick={next}>{t("Continuer","Continue","Continuar")}</button></div>}
   <button type="button" className="link" onClick={()=>{setActive(null);setTyped("");}}>{t("Passer pour l’instant","Skip for now","Saltar por ahora")}</button>
  </div>:<>
   {recap.items.map(row=><article className="recap-item" key={row.index}>
    <h4>{row.beat.task[locale]}</h4>
    <p>{row.assisted?t("Avec aide","With help","Con ayuda"):t("Première réponse","First choice","Primera elección")}: <span lang={targetLang}>{row.selected}</span></p>
    <p>{t("Forme attendue","Model answer","Respuesta modelo")}: <strong lang={targetLang}>{row.beat.answer}</strong></p>
    <p>{row.beat.hint[locale]}</p>
    {row.retryMatch!==undefined&&<small>{row.retryMatch?t("Modèle retrouvé","Model recalled","Modelo recordado"):t("À reprendre","Revisit","Repasar")}</small>}
   </article>)}
   {recap.pending.length>0?<button type="button" className="main-action" onClick={next}>{t("Repratiquer","Practise again","Practicar de nuevo")} · {recap.pending.length}</button>:recap.round.length>0?<p role="status">{t("Ronde terminée.","Practice round finished.","Ronda terminada.")}</p>:null}
   {recap.overflow>0&&<p>{t("D’autres points restent à revoir.","Other points remain to revisit.","Quedan otros puntos por repasar.")} {recap.overflow}</p>}
  </>}
  <small>{t("Pratique sur cet appareil, sans note de niveau ni révision programmée.","Practice on this device, without a proficiency grade or scheduled review.","Práctica en este dispositivo, sin nota de nivel ni repaso programado.")}</small>
 </section>;
}
