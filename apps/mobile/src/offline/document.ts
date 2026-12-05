import player from "./generated/player.json";
import type { Pack } from "./library";

const json = (value: unknown) => JSON.stringify(value).replace(/</g,"\\u003c");
export function missionDocument(pack:Pack, media:Record<string,string>, progress:Record<string,string>) {
  const runtime=pack.id==="it-bologna"?player.train:player.practice;
  for(const f of pack.files) {
    if(!media[f.name]?.startsWith("data:"))throw Error("Incomplete offline document");
  }
  const css=runtime.css.replace(/url\((["']?)\.\/((?:inter|newsreader)\.woff2)\1\)/g,
    (_, _quote, name:string)=>`url("${media[name]}")`);
  const setup=`window.__yoMedia=${json(media)};window.__yoMissionKey=${json(pack.key)};
    const saved=${json(progress)};window.__yoStorage={
      getItem:k=>saved[k]??null,
      setItem:(k,v)=>{if(saved[k]===v)return;window.ReactNativeWebView.postMessage(JSON.stringify({type:"practice.save",key:k,value:v}));saved[k]=v}
    };
    document.addEventListener("click",e=>{if(e.target.closest?.("a")){e.preventDefault();window.ReactNativeWebView.postMessage('{"type":"practice.close"}')}});
  `;
  // No file access, external frames, navigation, cookies or network requests.
  // Only this signed player executes; downloaded data is never used as code.
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-localPractice'; style-src 'unsafe-inline'; img-src data:; media-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
    <style>${css}</style></head><body><div id="root"></div><script nonce="localPractice">${setup}</script><script nonce="localPractice">${runtime.js.replace(/<\/script/gi,"<\\/script")}</script></body></html>`;
}
