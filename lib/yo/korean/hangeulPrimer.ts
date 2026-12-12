export type Point = readonly [number, number];
// 문: ㅁ above ㅜ, followed by final ㄴ. Coordinates in a 100 × 100 writing square.
export const munStrokes: readonly (readonly Point[])[] = [
  [[34,15],[34,38]], [[34,15],[66,15],[66,38]], [[34,38],[66,38]],
  [[20,49],[80,49]], [[50,49],[50,63]], [[32,70],[32,85],[70,85]],
];
const distance = (a:Point,b:Point) => Math.hypot(a[0]-b[0],a[1]-b[1]);
function sample(path:readonly Point[]) {
  const lengths=[0];
  for(let i=1;i<path.length;i++) lengths.push(lengths[i-1]+distance(path[i-1],path[i]));
  const total=lengths[lengths.length-1];
  const points=Array.from({length:17},(_,i):Point=>{
    const t=total*i/16;
    const end=lengths.findIndex(n=>n>=t);
    if(end<=0) return path[0];
    const f=(t-lengths[end-1])/(lengths[end]-lengths[end-1]);
    return [0,1].map(k=>path[end-1][k]+(path[end][k]-path[end-1][k])*f) as [number,number];
  });
  return {points,total};
}
export function followsStroke(index:number, ink:readonly Point[]) {
  const path=munStrokes[index];
  if(!path || ink.length<2 || ink.some(p=>!p.every(Number.isFinite))) return false;
  const expected=sample(path), actual=sample(ink);
  return actual.total >= expected.total*.65 && actual.total <= expected.total*1.55
    && actual.points.every((p,i)=>distance(p,expected.points[i])<=7);
}

export const primerKey="yo:ko:hangeul-primer:v1";
export type Primer = {step:0|1|2|3; strokes:number; letters:number};
export const initialPrimer:Primer={step:0,strokes:0,letters:0};
export function restorePrimer(raw:string|null):Primer {
  try {
    const p=JSON.parse(raw??"null");
    if(p && [0,1,2,3].includes(p.step) && Number.isInteger(p.strokes) && p.strokes>=0 && p.strokes<=6 &&
        Number.isInteger(p.letters) && p.letters>=0 && p.letters<=3 &&
        (p.step>=2 || (!p.strokes && !p.letters)) && (p.step!==3 || p.strokes===6 || p.letters===3)) return p;
  } catch { /* Use a fresh lesson when a bookmark cannot be read. */ }
  return {...initialPrimer};
}
