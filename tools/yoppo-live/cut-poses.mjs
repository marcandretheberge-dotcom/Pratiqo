// Cuts the eight approved Yoppo poses into the moving parts of public/voyages/yoppo-live.js.
//   node --max-old-space-size=3600 tools/yoppo-live/cut-poses.mjs
// Writes public/voyages/postcards/yoppo-live.webp and prints the PIECES table to paste into yoppo-live.js.
// Yoppo is never redrawn: every visible pixel comes from the poses. The only additions are the areas hidden
// under the head and arms (filled with the nearest colour) and the closed-eye line.
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here=name=>fileURLToPath(new URL(name,import.meta.url));
const W=1254,N=W*W,SCALE=.6; // The poses are 1254 px squares, all framed alike.
const F={1:"idle",2:"greeting",3:"listening",4:"encourage",5:"thinking",6:"joy",7:"proud",8:"retry"};
const load=async n=>{const d=await sharp(here(`poses/${F[n]}.webp`)).ensureAlpha().raw().toBuffer();const o=new Float32Array(N*4);
 for(let i=0;i<N;i++){let a=d[i*4+3];a=a<24?0:a;o[i*4+3]=a/255;for(let c=0;c<3;c++)o[i*4+c]=d[i*4+c]/255;}return o;};
const mask=async(d,blur=0.7)=>{const s=sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect width="100%" height="100%" fill="#000"/><path d="${d}" fill="#fff"/></svg>`)).removeAlpha().extractChannel(0);
 const b=await (blur?s.blur(blur):s).raw().toBuffer();const o=new Float32Array(N);for(let i=0;i<N;i++)o[i]=b[i]/255;return o;};
const poly=p=>'M'+p.map(q=>q.join(' ')).join('L')+'Z';
const smooth=p=>{let d=`M${p[0].join(' ')}`;for(let i=0;i<p.length-1;i++){const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],e=p[Math.min(p.length-1,i+2)];d+=`C${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6} ${c[0]} ${c[1]}`;}return d;};
const cut=(src,m,inv=false)=>{const o=new Float32Array(src);for(let i=0;i<N;i++)o[i*4+3]*=inv?1-m[i]:m[i];return o;};
// Fill with the nearest solid colour (two passes), then smooth.
const fill=(src,region,solid,rounds=10)=>{const near=new Int32Array(N).fill(-1);for(let i=0;i<N;i++)if(solid(i))near[i]=i;
 const D=(i,j)=>{if(j<0)return 1e9;const dx=i%W-j%W,dy=(i/W|0)-(j/W|0);return dx*dx+dy*dy;};
 for(let k=0;k<2;k++){for(let y=1;y<W-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(near[i]===i)continue;for(const j of[near[i-1],near[i-W],near[i-W-1],near[i-W+1]])if(D(i,j)<D(i,near[i]))near[i]=j;}
  for(let y=W-2;y>0;y--)for(let x=W-2;x>0;x--){const i=y*W+x;if(near[i]===i)continue;for(const j of[near[i+1],near[i+W],near[i+W+1],near[i+W-1]])if(D(i,j)<D(i,near[i]))near[i]=j;}}
 const o=new Float32Array(src),idx=[];for(let i=0;i<N;i++)if(region(i)&&near[i]>=0&&near[i]!==i){for(let c=0;c<3;c++)o[i*4+c]=src[near[i]*4+c];o[i*4+3]=1;idx.push(i);}
 for(let r=0;r<rounds;r++){const t=new Float32Array(idx.length*3);idx.forEach((i,k)=>{for(let c=0;c<3;c++){let s=0,n=0;for(const j of[i-1,i+1,i-W,i+W])if(o[j*4+3]>0.9){s+=o[j*4+c];n++;}t[k*3+c]=n?s/n:o[i*4+c];}});idx.forEach((i,k)=>{for(let c=0;c<3;c++)o[i*4+c]=t[k*3+c];});}
 return o;};
const save=async(name,o)=>{const b=Buffer.alloc(N*4);let x0=W,y0=W,x1=0,y1=0;for(let i=0;i<N;i++){const a=Math.round(o[i*4+3]*255);b[i*4+3]=a;if(a>6){const x=i%W,y=i/W|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}for(let c=0;c<3;c++)b[i*4+c]=Math.max(0,Math.min(255,Math.round(o[i*4+c]*255)));}
 x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(W-1,x1+3);y1=Math.min(W-1,y1+3);
 const w=x1-x0+1,h=y1-y0+1;const png=await sharp(b,{raw:{width:W,height:W,channels:4}}).extract({left:x0,top:y0,width:w,height:h}).png().toBuffer();return {name,x:x0,y:y0,w,h,png};};
async function build(){
 const [p1,p2,p3,p4,p5,p6,p7,p8]=await Promise.all([1,2,3,4,5,6,7,8].map(load));
 // Head
 const chin=[[905,520],[900,535],[896,552],[891,572],[884,588],[876,604],[867,621],[855.5,637],[842,650],[825,661],[806,671],[784,678],[760,683],[735,687],[705,692],[680,695],[640,698.5],[600,698.5],[560,695.5],[530,691],[500,684.5],[477,678.5],[455,671.5],[433,662.5],[415,653.5],[396,641],[376,622],[360,602],[349,582],[342,562]];
 const headPath=smooth(chin)+'L325 580L0 580L0 0L1254 0L1254 520Z';
 const mHead=await mask(headPath,0.8);
 // Clear the face, then cut its small moving parts.
 const mouthZone=poly([[488,542],[528,542],[545,553],[592,553],[606,542],[664,542],[664,606],[610,648],[545,648],[488,606]]);
 const browL='M452 380C452 350 480 343 500 345C520 349 520 372 512 378C495 366 474 378 452 382Z';
 const browR='M699 388C699 368 718 364 738 368C760 374 768 396 764 410C748 408 738 390 699 392Z';
 const zones=[];for(const d of [mouthZone,browL,browR])zones.push(await mask(d,0));const grow=(cx,cy,rx,ry)=>`M${cx-rx} ${cy}A${rx} ${ry} 0 1 0 ${cx+rx} ${cy}A${rx} ${ry} 0 1 0 ${cx-rx} ${cy}Z`;for(const d of [grow(463,469,62,73),grow(721,494,68,74)])zones.push(await mask(d,0));
 const hole=new Uint8Array(N);const mouthIn=zones[0];const nose=await mask('M536 505L602 505L602 540L570 549L536 540Z',0);for(const z of zones)for(let i=0;i<N;i++)if(z[i]>0.5&&nose[i]<0.5)hole[i]=1;
 const skinned=new Float32Array(p1),closed=new Uint8Array(N);{const z=new Float32Array(N);for(const q of zones.slice(3))for(let i=0;i<N;i++)z[i]=Math.max(z[i],q[i]);const g=Buffer.alloc(N);for(let i=0;i<N;i++)g[i]=z[i]>.5?255:0;const wide=await sharp(g,{raw:{width:W,height:W,channels:1}}).blur(5).extractChannel(0).raw().toBuffer();
  const dark=(p,i)=>{for(const j of [0,-4,4,-4*W,4*W,-3*W-3,3*W+3,-3*W+3,3*W-3])if(p[(i+j)*4]<.9)return true;return false;};
  for(let y=390;y<585;y++)for(let x=390;x<800;x++){const i=y*W+x;const t=Math.min(1,wide[i]/255*2);if(t<=0||nose[i]>.5||mouthIn[i]>.5)continue;const from=!dark(p7,i)?p7:(y<500&&!dark(p6,i))?p6:null;if(!from)continue;for(let c=0;c<3;c++)skinned[i*4+c]=p1[i*4+c]*(1-t)+from[i*4+c]*t;if(hole[i])closed[i]=1;}
  for(let i=0;i<N;i++)if(closed[i])hole[i]=0;}
 const blank=fill(skinned,i=>hole[i]===1,i=>hole[i]===0&&p1[i*4+3]>0.98,260);
 const headBlank=cut(blank,mHead);
 const soft=async(src,d,b=1.6)=>cut(src,await mask(d,b));
 const smile=await soft(p1,poly([[494,546],[518,546],[540,572],[580,584],[620,574],[634,552],[656,556],[652,578],[616,604],[540,604],[498,580]]),2);
 const open=await soft(p2,'M505 548C530 558 612 560 640 552C642 590 612 638 573 638C534 638 508 590 505 548Z',1);
 const eL=await soft(p1,'M464 405C500 405 518 440 517 473C515 511 492 533 463 532C430 530 408 503 408 469C408 434 432 405 464 405Z',1.2);
 const eR=await soft(p1,'M722 428C760 428 781 460 781 495C781 531 755 560 718 559C686 558 661 530 661 494C661 458 688 428 722 428Z',1.2);
 const bL=await soft(p1,browL,1.6),bR=await soft(p1,browR,1.6);
 const armR3=[[757,696],[742,708],[731,724],[724,745],[721.5,765],[723,783],[729,796],[757,798.5],[780,796],[802,792.5],[831,783.5],[857,769.5],[877,752],[892,735],[902,711],[910,690],[920,665],[927,640],[941,632],[957,623],[977,606],[991,586],[1000,563],[1000,545],[994,539],[990,520],[985,511],[972,508],[966,500],[950,494],[932,499],[920,515],[910,535],[898,545],[886,541],[872,541],[860,549],[857,565],[859,585],[856,602],[849,617],[840,634],[826,655],[812,673],[790,681],[772,688],[757,696]];
 const upArm=[[948,550.5],[940.5,560.5],[924,573.8],[911,585.5],[891,600.3],[865,617.3],[835.5,635.3],[806,652.8],[775.5,672.8],[756,686.5],[742.5,704],[733.5,725],[728.5,746],[727,764],[728.5,782],[733,800],[740.5,818],[749.5,833],[754.5,841],[758.5,828],[772,811],[798.5,787.3],[825,768.3],[863,737.5],[901,703.8],[924.5,684.7],[954,659.8],[974,641]];
 const heartArm=[[770.8,706],[778.5,708],[788.5,717],[798.3,729.7],[808,745.2],[815.5,761.6],[820.5,778],[822,795.7],[820.6,815],[815.7,832.6],[808,847.4],[796.4,860],[780.8,871.6],[765.2,878.5],[745.7,882.2],[730,881.4],[712.6,878.4],[693.2,873.5],[675.8,866.8],[656.5,857.1],[642.7,848.4],[629.3,838.7],[615.6,831],[600.2,817.4],[586.6,801.8],[578,788.2],[574.5,775.4],[577,764.5],[584.5,757],[583.7,749.3],[587.5,739.4],[596.4,732.3],[609.8,731],[615.6,722.8],[625.5,719.4],[637.4,720.7],[651.2,727.5],[662.9,739.2],[672.4,751.9],[676.3,757.5],[695.5,766.2],[721,772.6],[721.5,766.5],[724.3,755],[730,741.3],[737.7,727.7],[747.4,716],[759,709],[770.8,706]];
 // Right arm at rest, in front of the backpack
 const armR=[[781,707.5],[791,713],[801,722.5],[813,736.5],[825,752],[837,770],[848.5,790],[858.5,810],[867,830],[873.5,850],[878.5,870],[881,890],[882,912],[881,936],[877,956],[869,973],[857,986],[843,993],[825,996],[808,996],[797,989],[791,977.5],[784,977],[774,970.5],[768.5,959],[767.5,945],[770.5,930],[771.5,915],[767.5,900],[761.5,885],[754.5,870],[746,853],[739,836],[734,818],[732,800],[733,780],[736,760],[742,742],[751,727],[763,715],[774,709],[781,707.5]];
 const mR=await mask(smooth(armR)+'Z',0.7);const armR1=cut(p1,mR);
 // Body: pose 2 without head or raised paw. The area under the right arm comes from pose 3.
 const strap2=[[436,656],[428,659.5],[417,665],[406,674.5],[395.5,689.5],[385.5,708],[378,728],[373.5,748],[371,768],[372,785],[375.5,802],[381,815],[387,824],[388,832]];
 const mUp=await mask(smooth(strap2)+'L300 832L0 832L0 400L436 400Z',0.7);
 const wide=await mask(smooth(armR)+'Z',0);const feather=new Float32Array(N);{const g=Buffer.alloc(N);for(let y=690;y<1020;y++)for(let x=700;x<915;x++){let v=0;for(let dy=-12;dy<=12&&!v;dy+=3)for(let dx=-12;dx<=12;dx+=3)if(dx*dx+dy*dy<=150&&wide[(y+dy)*W+x+dx]>0.5){v=1;break;}g[y*W+x]=v*255;}const b=await sharp(g,{raw:{width:W,height:W,channels:1}}).blur(4).extractChannel(0).raw().toBuffer();for(let i=0;i<N;i++)feather[i]=b[i]/255;}const near=new Uint8Array(N);for(let y=690;y<1010;y++)for(let x=715;x<900;x++){let v=0;for(let dy=-4;dy<=4&&!v;dy++)for(let dx=-4;dx<=4;dx++)if(wide[(y+dy)*W+x+dx]>0.5){v=1;break;}near[y*W+x]=v;}
 let body=new Float32Array(p2);
 {const box=async d=>{const m=await mask(d,0);const g=Buffer.alloc(N);for(let i=0;i<N;i++)g[i]=m[i]>.3?255:0;const b=await sharp(g,{raw:{width:W,height:W,channels:1}}).blur(4).extractChannel(0).raw().toBuffer();return b.map(v=>Math.min(255,Math.max(0,v-26)*8));};
  const sources=[[p2,await box(smooth(armR)+'Z')],[p7,await box(smooth(heartArm)+'Z')],[p3,await box(smooth(armR3)+'Z')],[p6,await box(smooth(upArm)+'L1000 640L1100 600L1100 455L985 455L945 495L943 530Z')]];
  const lost=new Uint8Array(N);
  for(let y=690;y<1030;y++)for(let x=690;x<925;x++){const i=y*W+x;const t=near[i]?1:feather[i]*Math.max(0,Math.min(1,(y-770)/30));if(t<=0)continue;
   let left=1;const o=[0,0,0,0];for(let q=sources.length-1;q>=0;q--){const [p,m]=sources[q],k=(1-m[i]/255)*left;for(let c=0;c<4;c++)o[c]+=p[i*4+c]*k;left-=k;}
   if(left>.5){lost[i]=1;continue;}for(let c=0;c<4;c++)body[i*4+c]=body[i*4+c]*(1-t)+o[c]/(1-left)*t;}
  // What no pose shows is always covered by an arm: continue the nearest colour.
  body=fill(body,i=>lost[i]===1,i=>!lost[i]&&body[i*4+3]>.98,8);}
 body=cut(body,mUp,true);
 // Under the head: extend what is just below it.
 const inner=smooth(chin.map(([x,y])=>[x+(x>620?3:-3)*(y<640?1:0),y+(y>640?4:0)]))+'L325 586L0 586L0 0L1254 0L1254 520Z';
 const mIn=await mask(inner,0);const mDeep=await mask(smooth(chin.map(([x,y])=>[x-(x>620?1:-1)*(y<650?52:20),y-(y>640?58:10)]))+'L380 520L380 0L860 0L860 480Z',0);
 for(let y=500;y<563;y++)for(let x=860;x<960;x++)if(y<551||x<893)body[(y*W+x)*4+3]=0;
 const cutTop=cut(body,mIn,true);
 body=fill(cutTop,i=>mIn[i]>0.02&&mDeep[i]<0.5&&(i/W|0)>552&&(i%W)>428&&((i%W)>520||(i/W|0)>660-((i%W)-428)*.5)&&(i%W)<900,i=>mIn[i]<0.02&&cutTop[i*4+3]>0.98,14);
 for(let x=426;x<500;x++){const e=660-(x-428)*.5;for(let y=Math.floor(e)-1;y<e+5;y++){const i=y*W+x;if(mIn[i]>0.02){const k=Math.max(0,Math.min(1,(e+4.5-y)/1.5));for(let c=0;c<3;c++)body[i*4+c]=body[i*4+c]*(1-k)+[.13,.06,.03][c]*k;body[i*4+3]=Math.max(body[i*4+3]*(y>=e?1:0),Math.min(1,Math.max(0,y+1-e)));}}}
 // Left arm, three drawings, extended under the strap
 const under=async(src,edge,box)=>{const m=await mask(smooth(edge)+box,0.7);const c=cut(src,m);const lim=await mask(smooth(edge.map(([x,y])=>[x+34,y]))+box,0);
  return fill(c,i=>(i%W)>366&&m[i]<0.9&&lim[i]>0.5&&(()=>{const y=i/W|0;return y>edge.y0&&y<edge.y1;})(),i=>m[i]>0.99&&c[i*4+3]>0.98&&(src[i*4]+src[i*4+1]+src[i*4+2])>1.6,6);};
 const e1=[[391,712],[389,716],[383,733],[378.5,755],[377,775],[379,795],[384,815],[391,829],[392,836],[389,846],[385,860],[378,877],[371.5,895],[372,915],[374,940],[372,985]];e1.y0=728;e1.y1=842;
 const e2=[[412,668.5],...strap2.slice(3,8),[371,757]];e2.y0=674;e2.y1=741;const e4=[[413,669],[411,671],[398,689],[387,712],[381,736],[377,762],[376.5,782],[377.5,803]];e4.y0=676;e4.y1=794;
 const armL1=await under(p1,e1,'L200 1000L200 695L385 705Z');
 const armL2=await under(p2,e2,'L340 756L290 735L200 690L100 640L100 480L296 480L296 526L304 535L309.5 548L311 575L330 600L380 640Z');
 const armL4=await under(p4,e4,'L340 812L280 808L180 740L180 540L325 540L345 590L390 640Z');
 // Raised right arm, in front of the head
 const armR3p=cut(p3,await mask(smooth(armR3)+'Z',0.7));
 // The four later poses: two left arms, two right arms, the eyes looking up, the laughing eyes and mouth.
 const chinArm=[[396,658.5],[402.5,663.5],[403.5,658],[406.5,651],[410.5,643.5],[416,635],[423,626.5],[431,618.5],[440,611.5],[450,605],[460,599.8],[470,596.3],[480,594.6],[490,595],[499,598],[505,603],[508.7,609],[509.5,616],[507,624],[502,630],[493.5,634.5],[497.5,641],[500.5,648.5],[501.5,656],[500.5,664],[498.5,669],[500.5,676],[500,684],[496,692],[490,699],[482,703.8],[477,704.6],[472,703.5],[469,707],[465,711],[458,716.5],[452,720],[449,724.5],[442,735],[434.5,746],[428.5,754],[428.5,760],[427,769],[424,777],[418,788],[411,798.5],[402,809],[393,817],[384,822.5]];
 const armL5=cut(p5,await mask(smooth(chinArm)+'L378 830L300 822L300 690L390 655Z',0.7));
 const armR6=cut(p6,await mask(smooth(upArm)+'L1000 640L1100 600L1100 455L985 455L945 495L943 530Z',0.7));
 const armR7=cut(p7,await mask(smooth(heartArm)+'Z',0.7));
 const e8=[[425,664.5],[419,671.5],[408,685.5],[398.5,700.5],[390,720],[383.5,741],[380,763],[379,782],[380,797]];e8.y0=676;e8.y1=788;
 const armL8=await under(p8,e8,'L345 824L230 828L150 800L150 670L240 670L330 695L400 655Z');
 const e6=[[430,664],[421,673],[408.5,686],[398.7,701.5],[390.3,717],[384,734],[379.7,751],[378.5,758]];e6.y0=676;e6.y1=742;
 const armL6=await under(p6,e6,'L365 768L300 712L240 645L225 615L150 600L150 450L303 450L302.5 530L298.5 545L309 559L331 580L353 599.5L375.5 617L388 629L403 640L420 652.5L434 661Z');
 const strap5=cut(p5,await mask('M478 702L462 729L446 756L429 784L413 812L402 830L399 850L383 850L383 816L420 760L446 716L462 702Z',0.7));
 const oval=p=>smooth([...p,p[0]])+'Z';
 const lookL=cut(p5,await mask(oval([[408.5,475],[412.5,450],[425,425.3],[444.4,408.8],[469.3,401.5],[491.3,406],[510.4,421.3],[521.5,444.6],[523.9,464],[520.3,491.2],[508,513.4],[488.6,527.3],[463.8,532.2],[438.7,524.5],[419.6,508],[411.5,491.2]]),0.8));
 const lookR=cut(p5,await mask(oval([[656,499.4],[658.7,477.4],[671,451.2],[693,432],[722,423.8],[748.3,432],[769,452.7],[780.7,477.4],[782.5,496.7],[777.2,516.2],[764.8,538.1],[742.7,554.5],[715.2,560.5],[687.6,553.2],[665.5,532.6],[657.3,516.2]]),0.8));
 // Laughing eyes: only the dark line, without the skin around it.
 const ink=async(src,d)=>{const m=await mask(d,1);const o=new Float32Array(N*4);for(let i=0;i<N;i++){const a=m[i]*Math.max(0,Math.min(1,(.93-src[i*4])/.79));if(a<.03)continue;const skin=[.985,.94,.90];for(let c=0;c<3;c++)o[i*4+c]=Math.max(0,Math.min(1,(src[i*4+c]-(1-a)*skin[c])/a));o[i*4+3]=a;}return o;};
 const joyL=await ink(p6,'M398 424H534V494H398Z'),joyR=await ink(p6,'M640 440H788V516H640Z');
 const laugh=cut(p6,await mask(oval([[493,541],[495,536.5],[500,535],[503,540],[513,550],[532,558.2],[554,562.3],[581.3,563.6],[608.6,561.6],[633.2,555.6],[648.3,548.6],[654,545],[655,541.5],[659,540.6],[663,547],[659.5,550],[657,561.4],[650.1,588.9],[639.2,613.6],[622.7,635.4],[600.6,653.5],[575.8,660.3],[550.9,654.7],[531.6,636.8],[513.8,610.8],[502.9,580.6],[498.3,556],[496,546]]),0.7));
 const L=[];for(const [n,o] of [['left-chin',armL5],['left-up',armL6],['left-strap',strap5],['right-up',armR6],['right-heart',armR7],['left-open',armL8],['look-l',lookL],['look-r',lookR],['joy-l',joyL],['joy-r',joyR],['laugh',laugh],['left-idle',armL1],['left-wave',armL2],['left-thumb',armL4],['body',body],['right-idle',armR1],['head',headBlank],['eye-l',eL],['eye-r',eR],['brow-l',bL],['brow-r',bR],['smile',smile],['mouth',open],['right-ear',armR3p]])L.push(await save(n,o));
 for(const [n,d] of [['shut-l','M417 480Q464 519 511 487'],['shut-r','M671 503Q722 545 773 512']]){const b=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><path d="${d}" fill="none" stroke="#0d1f26" stroke-width="7.5" stroke-linecap="round"/></svg>`)).ensureAlpha().raw().toBuffer();const o=new Float32Array(N*4);for(let i=0;i<N*4;i++)o[i]=b[i]/255;L.push(await save(n,o));}
 // Checks: the rest layers at full size, for a comparison with the poses (not part of the page).
 if(process.env.QA){await sharp({create:{width:W,height:W,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(['body','head','eye-l','eye-r','brow-l','brow-r','smile'].map(n=>{const p=L.find(q=>q.name===n);return {input:p.png,left:p.x,top:p.y};})).png().toFile(process.env.QA+'/armless.png');for(const p of L)await sharp({create:{width:W,height:W,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:p.png,left:p.x,top:p.y}]).png({compressionLevel:1}).toFile(process.env.QA+'/p-'+p.name+'.png');}
 // One sheet
 const items=await Promise.all(L.map(async p=>{const w=Math.ceil(p.w*SCALE),h=Math.ceil(p.h*SCALE);return {...p,sw:w,sh:h,img:await sharp(p.png).resize(w,h,{fit:'fill',kernel:'lanczos3'}).png().toBuffer()};}));
 items.sort((a,b)=>b.sh-a.sh);const AW=Math.ceil(Math.max(...items.map(i=>i.sw))*1.95);let H=0;
 // Simple shelf packing, tallest first.
 const free=[];let cy=2;for(const it of items){let ok=false;for(const s of free){if(it.sw<=s.w&&it.sh<=s.h){it.ax=s.x;it.ay=s.y;const rest={x:s.x,y:s.y+it.sh+3,w:it.sw,h:s.h-it.sh-3};s.x+=it.sw+3;s.w-=it.sw+3;if(rest.h>12)free.push(rest);ok=true;break;}}
  if(!ok){it.ax=2;it.ay=cy;free.push({x:2+it.sw+3,y:cy,w:AW-it.sw-7,h:it.sh});cy+=it.sh+3;}}
 H=cy;const atlas=await sharp({create:{width:AW,height:H,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(items.map(i=>({input:i.img,left:i.ax,top:i.ay}))).png().toBuffer();
 const webp=await sharp(atlas).webp({quality:86,alphaQuality:90,effort:6}).toBuffer();
 await writeFile(here("../../public/voyages/postcards/yoppo-live.webp"),webp);
 const meta={aw:AW,ah:H,pieces:Object.fromEntries(items.map(i=>[i.name,{x:i.x,y:i.y,w:i.w,h:i.h,ax:i.ax,ay:i.ay,sw:i.sw,sh:i.sh}]))};
 console.log(JSON.stringify(meta));console.error("sheet",AW+"x"+H,(webp.length/1024).toFixed(1)+" KB");
}
await build();
