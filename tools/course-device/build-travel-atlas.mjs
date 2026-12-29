// Offline source: Natural Earth 1:110m admin_0_countries (public domain).
// node tools/course-device/build-travel-atlas.mjs path/to/ne_110m_admin_0_countries.geojson
import {readFileSync, writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const bytes = readFileSync(process.argv[2]);
if (createHash("sha256").update(bytes).digest("hex") !== "6866c877d39cba9c357620878839b336d569f8c662d3cfab4cb1dbe2d39c977f") throw Error("Unexpected Natural Earth source revision");
const polygons = JSON.parse(bytes).features.flatMap(f => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates)
  .map(rings => ({code:f.properties.ADM0_A3, ring:rings[0]})));
// Bounds are regional windows, not political or course eligibility rules.
const windows = {
  URY:[-63,-37,-49,-28],DEU:[3,46,18,56],BRA:[-76,-36,-32,8],ITA:[5,35,21,48],
  JPN:[126,29,149,47],KOR:[123,32.5,132,39.5],CHN:[69,15,139,55],CAN:[-102,39,-55,60],
  ESP:[-13,34,6,46],MEX:[-120,13,-85,35],DOM:[-76,15,-65,22],GTM:[-94,12,-86,19],
  ECU:[-84,-6,-72,4],ARG:[-78,-57,-50,-20],
};
function clip(ring,axis,edge,sign){
  const out=[];let a=ring.at(-1);
  for(const b of ring){
    const inside=p=>(p[axis]-edge)*sign>=0;
    if(inside(a)!==inside(b)){
      const t=(edge-a[axis])/(b[axis]-a[axis]);
      out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
    }
    if(inside(b))out.push(b);a=b;
  }
  return out;
}
const charts={};
for(const [code,[w,s,e,n]] of Object.entries(windows)){
  const mid=(n+s)/2, ratio=Math.cos(mid*Math.PI/180), scale=Math.min(314/((e-w)*ratio),184/(n-s));
  const sx=scale*ratio,sy=scale,cx=(w+e)/2,cy=mid;
  const data={sx,sy,cx,cy,land:"",subject:""};
  for(const p of polygons){
    let ring=p.ring;
    for(const [axis,edge,sign] of [[0,cx-181/sx,1],[0,cx+181/sx,-1],[1,cy-111/sy,1],[1,cy+111/sy,-1]]) ring=clip(ring,axis,edge,sign);
    const points=ring.map(([x,y])=>[Math.round(180+(x-cx)*sx),Math.round(110-(y-cy)*sy)].join(",")).filter((v,i,a)=>v!==a[i-1]);
    if(new Set(points).size>2)data[p.code===code?"subject":"land"]+="M"+points.join(" ")+"Z";
  }
  if(!data.subject)throw Error("Missing "+code);
  charts[code]=data;
}
writeFileSync(new URL("../../lib/yo/atlasShapes.json",import.meta.url),JSON.stringify(charts,null,2)+"\n");
