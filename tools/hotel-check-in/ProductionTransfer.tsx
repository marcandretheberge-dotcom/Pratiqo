import React,{useState} from "react";
import {productionTransfer} from "../../lib/yo/scenarios/productionTransfer";
import type {Locale,Mode} from "../../lib/yo/scenarios/practice";
/** Optional self-review only: spoken words are not recorded, drafts are not persisted. */
export function ProductionTransfer({language,locale,mode}:{language:string;locale:Locale;mode:Mode}){
 const [draft,setDraft]=useState("");const [revealed,reveal]=useState(false);const [open,setOpen]=useState(false);
 const task=productionTransfer(language,mode);if(!task)return null;
 const t=(fr:string,en:string,es:string)=>({fr,en,es})[locale];
 return <div data-testid="production-transfer" style={{margin:"16px 0",padding:16,border:"1px solid #b7d9ce",borderRadius:16,background:"#f4faf6",color:"#173d2e",textAlign:"left",minWidth:0}}>
  <button type="button" className="secondary" style={{width:"100%",minHeight:44}} aria-expanded={open} onClick={()=>setOpen(!open)}>{t("À toi de parler et d’écrire","Your turn to speak and write","Tu turno de hablar y escribir")}</button>
  {open&&<div><p>{task.prompt[locale]}</p><p style={{fontSize:13}}>{t("Essaie d’abord à voix haute, puis écris si tu le souhaites. Aucun micro ni score. Le texte n’est pas enregistré.","Try aloud first, then write if you wish. No microphone or score. Your text is not saved.","Inténtalo primero en voz alta y luego escribe si quieres. Sin micrófono ni puntuación. Tu texto no se guarda.")}</p>
  <label style={{display:"block"}}>{t("Mon essai (facultatif)","My attempt (optional)","Mi intento (opcional)")}<textarea lang={language} value={draft} onChange={e=>setDraft(e.target.value)} rows={3} maxLength={400} autoComplete="off" style={{display:"block",width:"100%",boxSizing:"border-box",margin:"8px 0",padding:10,font:"inherit",border:"1px solid #84b7a5",borderRadius:8,resize:"vertical"}}/></label>
  <button type="button" className="secondary" style={{minHeight:44}} onClick={()=>reveal(!revealed)} aria-expanded={revealed}>{revealed?t("Masquer l’exemple","Hide example","Ocultar ejemplo"):t("Voir un exemple","Show an example","Ver un ejemplo")}</button>
  {revealed&&<div role="status"><p lang={language} style={{overflowWrap:"anywhere",fontWeight:700}}>{task.model}</p><p style={{fontSize:13}}>{t("Compare le sens et les détails demandés. D’autres formulations peuvent convenir.","Compare the meaning and requested details. Other formulations may be valid.","Compara el significado y los detalles pedidos. Otras formulaciones pueden ser válidas.")}</p></div>}
  </div>}
 </div>;
}
