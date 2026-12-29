import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import React from 'react';
import { introCourses } from '@/lib/yo/shared/course';
import { freshIntro } from '@/lib/yo/shared/state';
import { adventureWorld } from '@/lib/yo/adventure';
import { introMap, introStageMap, journeyMap, mapChapters, mapProgressRevision, parseMapBookmark } from '@/lib/yo/worldMap';
import { courseSteps } from '@/lib/yo/shared/steps';
import { japaneseJourneyUnits, mandarinJourneyUnits } from '@/lib/yo/foundationJourneyCatalogs';
import { ITALIAN_WORLDS } from '@/lib/yo/italian/worlds';
import { buildCourseJourney } from '@/lib/yo/courseJourney';
import { emptyCourseProgress } from '@/lib/yo/italian/course/courseProgress';
import { germanCatalog } from '@/lib/yo/german/courseData';
import { portugueseCatalog } from '@/lib/yo/portuguese/courseData';
import { WorldJourneyMap } from '@/components/yo/journey/map/WorldJourneyMap';
import { regionalPlate } from '@/components/yo/journey/map/regionalJourneys';
import { worldRoads, roadForChapter } from '@/components/yo/journey/map/worldRoads';
import { atlasPlace } from '@/lib/yo/travelAtlas';
import shapes from '@/lib/yo/atlasShapes.json';
import { spanishRegionalPractice } from '@/lib/yo/spanishRegionalPractice';
import type { AdventureWorld } from '@/lib/yo/adventure';
import { roadPoint, roadRoute } from '@/components/yo/journey/map/roadGeometry';
const require=createRequire(path.join(process.cwd(),'package.json'));
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<!doctype html><body/>',{url:'http://localhost:55730',pretendToBeVisual:true});
for(const key of ['window','document','navigator','HTMLElement','Element','Event','MouseEvent','sessionStorage','localStorage']) Object.defineProperty(globalThis,key,{configurable:true,value:key==='window'?dom.window:dom.window[key]});
Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
const {render,cleanup,fireEvent}=require('@testing-library/react') as typeof import('@testing-library/react');
let checks=0;
function test(name:string,run:()=>void){cleanup();sessionStorage.clear();run();checks++;console.log('PASS '+name);}
test('all eight real introductions preserve their mission IDs, order and eligibility',()=>{
 for(const c of introCourses){
  const state=freshIntro(c), before=JSON.stringify(state), m=introMap(c,state,adventureWorld(c.slug));
  assert.deepEqual(m.destinations.slice(0,3).map(d=>d.id),c.missions.map(m=>m.id));
  assert.deepEqual(m.destinations.slice(0,3).map(d=>d.accessible),[true,false,false]);
  assert.equal(JSON.stringify(state),before);
  assert.equal(m.destinations[3].id,'intro-final');assert.equal(m.destinations[3].accessible,true);
  if(c.slug==='espagnol') assert.equal(m.destinations.length,10);else assert.equal(m.destinations.length,4);
 }
});
test('intro placement and completed practice are not invented mastery',()=>{
 const c=introCourses[0],s=freshIntro(c);s.profile={entry:2,experience:'some',goal:'travel',minutes:30};
 let m=introMap(c,s,'english');assert.ok(m.destinations.every(d=>d.accessible));assert.ok(m.destinations.every(d=>d.state==='available'));
 s.completed=c.missions[0].practice.map(e=>e.id);m=introMap(c,s,'english');assert.equal(m.destinations[0].state,'completed');assert.ok(!m.destinations.some(d=>d.state==='mastered'));
});
test('both assessed course adapters preserve the existing unlock engine',()=>{
 for(const catalog of [germanCatalog,portugueseCatalog]){
  const j=buildCourseJourney(catalog,emptyCourseProgress()),m=journeyMap(j,'german','test-course');
  assert.equal(m.destinations.length,catalog.units.length);
  assert.deepEqual(m.destinations.map(d=>d.accessible),j.steps.map(s=>s.unlocked));
 }
});
test('every shared road has reversible samples on the visible cubic, including fractional retargeting',()=>{
 for(const road of Object.values(worldRoads)){
  for(let i=0;i<3;i++) assert.deepEqual(roadPoint(i,road),road.segments[i][0]);
  assert.deepEqual(roadPoint(3,road),road.segments.at(-1)![3]);
  assert.deepEqual(roadRoute(0,3,road).toReversed(),roadRoute(3,0,road));
  assert.deepEqual(roadRoute(1.42,0,road)[0],roadPoint(1.42,road));
 }
});
const c=introCourses[0],state=freshIntro(c);
state.completed=c.missions[0].practice.map(e=>e.id);
const model=introMap(c,state,'english');
test('three or more real maps on each main course; short introductions do not invent cities or access',()=>{
 assert.deepEqual(ITALIAN_WORLDS.map(w=>w.cities.length),[4,4,4]);
 for(const units of [germanCatalog.units,portugueseCatalog.units,japaneseJourneyUnits,mandarinJourneyUnits]){
  const dests=units.map(u=>({...model.destinations[0],id:u.id}));
  const groups=mapChapters({...model,destinations:dests});
  assert.deepEqual(groups.map(g=>g.length),[4,4,4]);assert.deepEqual(groups.flat(),dests);
  assert.deepEqual(mapChapters({...model,destinations:dests.slice(0,8)}).map(g=>g.length),[3,3,2]);
 }
 for(const c of introCourses){
  const state=freshIntro(c), m=introStageMap(c,state,adventureWorld(c.slug)),groups=mapChapters(m),steps=courseSteps(c);
  assert.deepEqual(groups.map(g=>g.length), c.slug==='espagnol'?[3,3,4,4,2]:[3,3,4]);
  assert.deepEqual(groups.slice(0,3).map(g=>g[0].id),c.missions.map(m=>m.id));
  assert.ok(m.destinations.filter(d=>d.entryStep).every(d=>steps.some(s=>s.id===d.entryStep)&&!d.accessible));
  assert.equal(groups[2].at(-1)?.id,'intro-final');assert.equal(groups[2].at(-1)?.accessible,true);
  state.step=steps.findIndex(s=>s.kind==='scene');state.resume='lesson';
  const resumed=introStageMap(c,state,adventureWorld(c.slug));
  assert.equal(resumed.guideId,steps[state.step].id);assert.ok(resumed.destinations.find(d=>d.id===resumed.guideId)?.accessible);
  assert.equal(resumed.destinations.find(d=>d.entryStep===c.missions[0].practice[0].id)?.accessible,false);
 }
});
test('regrouped legacy bookmark restores the same destination, not the old page number',()=>{
 const full=journeyMap(buildCourseJourney(germanCatalog,emptyCourseProgress()),'german','test');
 const m={...full,destinations:full.destinations.slice(0,8)}; // original eight-unit map being regrouped
 m.destinations.forEach(d=>d.accessible=true);
 const saved={revision:mapProgressRevision(m),destinationId:m.destinations[3].id,chapter:0,position:3};
 const restored=parseMapBookmark(JSON.stringify(saved),m,true);
 assert.equal(restored?.destinationId,saved.destinationId);assert.equal(restored?.chapter,1);assert.equal(restored.position,0);
});
test('city selection moves only the visual destination; one Continue opens the selected mission',()=>{
 const before=JSON.stringify(state);let opened='';
 const view=render(<WorldJourneyMap model={model} locale="en" onContinue={id=>opened=id}/>);
 const map=view.container.querySelector('[data-shared-world-map]')!;
 const traveler=view.container.querySelector('[data-yoppo-traveler]')!;
 fireEvent.click(view.container.querySelectorAll('.yo-shared-destinations button')[0]);
 assert.equal(opened,'');assert.equal(map.getAttribute('data-canonical-guide'),model.guideId);
 assert.equal(map.getAttribute('data-selected-destination'),c.missions[0].id);
 assert.equal(traveler,view.container.querySelector('[data-yoppo-traveler]'),'traveler must not remount');
 assert.equal(traveler.getAttribute('data-destination-index'),'0');
 assert.equal(view.getAllByRole('button',{name:'Continue'}).length,1);
 fireEvent.click(view.getByRole('button',{name:'Continue'}));assert.equal(opened,c.missions[0].id);
 fireEvent.click(view.container.querySelectorAll('.yo-shared-destinations button')[2]);
 assert.equal(map.getAttribute('data-selected-destination'),c.missions[0].id);
 assert.equal(JSON.stringify(state),before);assert.equal(localStorage.length,0);
});
test('fractional bookmark survives a mission return and canonical resume change, but not new completion',()=>{
 const bookmark={revision:mapProgressRevision(model),destinationId:model.destinations[0].id,chapter:0,position:.42};
 const resumed={...model,guideId:model.destinations[0].id};
 assert.deepEqual(parseMapBookmark(JSON.stringify(bookmark),resumed),bookmark);
 sessionStorage.setItem('yo.map-view.v1.'+model.id,JSON.stringify(bookmark));
 const view=render(<WorldJourneyMap model={resumed} locale="en" active={false}/>);
 const traveler=view.container.querySelector<HTMLElement>('[data-yoppo-traveler]')!;
 assert.equal(traveler.style.left,`${roadPoint(.42,worldRoads.english)[0]/480*100}%`);
 const completed={...model,destinations:model.destinations.map((d,i)=>i===1?{...d,state:'completed' as const}:d)};
 assert.equal(parseMapBookmark(JSON.stringify(bookmark),completed),null);
 for(const invalid of [{...bookmark,position:Infinity},{...bookmark,chapter:99},{...bookmark,destinationId:model.destinations[2].id}]) assert.equal(parseMapBookmark(JSON.stringify(invalid),model),null);
});
test('a new earned completion advances the visible traveler; browsing never awards it',()=>{
 const view=render(<WorldJourneyMap model={model} locale="en"/>);
 fireEvent.click(view.container.querySelectorAll('.yo-shared-destinations button')[0]);
 const next={...model,guideId:model.destinations[2].id,destinations:model.destinations.map((d,i)=>({...d,accessible:true,state:i<2?'completed' as const:'available' as const}))};
 view.rerender(<WorldJourneyMap model={next} locale="en"/>);
 assert.equal(view.container.querySelector('[data-yoppo-traveler]')!.getAttribute('data-destination-index'),'2');
});
test('course hydration cannot discard a saved traveler position using an empty progress snapshot',()=>{
 const bookmark={revision:mapProgressRevision(model),destinationId:model.destinations[0].id,chapter:0,position:.42};
 sessionStorage.setItem('yo.map-view.v1.'+model.id,JSON.stringify(bookmark));
 const empty=introMap(c,freshIntro(c),'english');
 const view=render(<WorldJourneyMap model={empty} locale="en" ready={false}/>);
 view.rerender(<WorldJourneyMap model={model} locale="en" ready active={false}/>);
 assert.equal(view.container.querySelector<HTMLElement>('[data-yoppo-traveler]')!.style.left,`${roadPoint(.42,worldRoads.english)[0]/480*100}%`);
 assert.equal(view.container.querySelector('[data-shared-world-map]')!.getAttribute('data-selected-destination'),model.destinations[0].id);
});
test('every course gateway and Italian city projects inside its offline geographical chart',()=>{
 const places=[...introCourses.map(c=>{const p=atlasPlace(adventureWorld(c.slug));assert.equal(p.pin?.name,c.city);return p;}),
   ...ITALIAN_WORLDS.flatMap(w=>w.cities.map(city=>{const p=atlasPlace('italian',undefined,city.name);assert.equal(p.pin?.name,city.name);return p;}))];
 for(const {country,pin} of places){const shape=shapes[country];assert.ok(shape.subject.length>40);assert.ok(pin);
   const x=180+(pin.lon-shape.cx)*shape.sx,y=110-(pin.lat-shape.cy)*shape.sy;assert.ok(x>0&&x<360&&y>0&&y<220,country);}
 assert.deepEqual(spanishRegionalPractice.map(s=>atlasPlace('spanish',s.id).country),['ESP','MEX','DOM','GTM','ECU','ARG']);
 assert.ok(spanishRegionalPractice.every(s=>!atlasPlace('spanish',s.id).pin));
 assert.equal(atlasPlace('portuguese','u01',undefined,false).pin?.name,'Rio de Janeiro');
 assert.equal(atlasPlace('german','u06',undefined,false).pin,undefined,'a river is not a city');
});
test('worlds have distinct routes, shared by traveler and markers, and country browsing awards nothing',()=>{
 for(const world of Object.keys(worldRoads) as AdventureWorld[]){
   const roads=Array.from({length:5},(_,i)=>roadForChapter(world,i));assert.equal(new Set(roads.map(r=>JSON.stringify(r.segments))).size,5);
   for(const r of roads)assert.deepEqual(roadRoute(2.43,.5,r)[0],roadPoint(2.43,r));
 }
 const spanish=introCourses.find(c=>c.slug==='espagnol')!,s=freshIntro(spanish), before=JSON.stringify(s);
 const m=introStageMap(spanish,s,'spanish'),view=render(<WorldJourneyMap model={m} locale="fr" onContinue={()=>assert.fail('unexpected entry')}/>);
 const selector=view.getByRole('combobox',{name:'Choisir un monde'});
 fireEvent.change(selector,{target:{value:'1'}});assert.equal(view.queryByRole('button',{name:'Continuer'}),null);
 fireEvent.change(selector,{target:{value:'3'}});
 assert.equal(view.container.querySelector('details[data-atlas-country]')?.getAttribute('data-atlas-country'),'ESP');
 const scene=view.container.querySelector('.yo-shared-scenery'),traveler=view.container.querySelector('[data-yoppo-traveler]');
 fireEvent.click(view.container.querySelectorAll('.yo-shared-destinations button')[1]);
 assert.equal(view.container.querySelector('details[data-atlas-country]')?.getAttribute('data-atlas-country'),'MEX');
 assert.equal(scene,view.container.querySelector('.yo-shared-scenery'));assert.equal(traveler,view.container.querySelector('[data-yoppo-traveler]'));
 assert.equal(JSON.stringify(s),before);assert.equal(localStorage.length,0);
});
test('Korean introductions show South Korea, Seoul and the train to Busan in every interface language',()=>{
 const course=introCourses.find(c=>c.slug==='coreen')!, world=adventureWorld(course.slug);
 assert.equal(world,'korean');
 assert.equal(adventureWorld('/yo/langues/coreen/demarrer'),world);
 assert.equal(atlasPlace(world).country,'KOR');
 assert.equal(atlasPlace(world).pin?.name,'서울 · Seoul');
 const rail=regionalPlate(world,1,true)!;
 assert.deepEqual([rail.a,rail.b,rail.modes.at(-1)],['seoul','busan','rail']);
 const state=freshIntro(course),m=introStageMap(course,state,world);
 for(const [locale,title,country] of [
   ['fr','De Séoul à Busan','Corée du Sud'],
   ['en','From Seoul to Busan','South Korea'],
   ['es','De Seúl a Busan','Corea del Sur'],
 ] as const){
  sessionStorage.clear();
  const view=render(<WorldJourneyMap model={m} locale={locale} onContinue={()=>assert.fail('unexpected lesson entry')}/>);
  assert.equal(view.container.querySelector('h2')?.textContent,title);
  const atlas=()=>view.container.querySelector('details[data-atlas-country="KOR"]');
  assert.ok(atlas()?.querySelector('summary')?.textContent?.includes(country+' · 서울 · Seoul'));
  assert.ok(view.container.querySelector('[data-city-print="seoul"]'));
  fireEvent.change(view.getByRole('combobox'),{target:{value:'2'}});
  assert.ok(atlas()?.querySelector('summary')?.textContent?.includes(country+' · 부산 · Busan'));
  assert.ok(view.container.querySelector('[data-city-print="busan"]'));
  view.unmount();
 }
});
test('seven regional itineraries keep earned access separate from browsing and match the gateway',()=>{
 for(const course of introCourses.filter(c=>c.slug!=='espagnol')){
  const world=adventureWorld(course.slug), fresh=freshIntro(course), m=introStageMap(course,fresh,world);
  const sheets=mapChapters(m).map((_,i)=>regionalPlate(world,i,true)!);
  assert.equal(sheets.length,3);assert.equal(sheets[0].from.name,course.city);
  assert.equal(sheets[1].b,sheets[2].a);assert.notEqual(sheets[1].a,sheets[1].b);
  const view=render(<WorldJourneyMap model={m} locale="en" onContinue={()=>assert.fail("map browsing is not lesson entry")}/>);
  const before=JSON.stringify(fresh);
  fireEvent.change(view.getByRole("combobox"),{target:{value:"1"}});
  assert.equal(view.container.querySelectorAll('.yo-shared-destinations button:enabled').length,0);
  assert.equal(view.container.querySelector('[data-canonical-guide]')?.getAttribute('data-canonical-guide'),m.guideId);
  assert.equal(view.container.querySelectorAll('[data-city-print]').length,2);
  assert.equal(JSON.stringify(fresh),before);view.unmount();
 }
 assert.equal(regionalPlate('portuguese',0,false)?.from.name,'Rio de Janeiro');
 assert.equal(regionalPlate('portuguese',0,true)?.from.name,'São Paulo');
});
cleanup();dom.window.close();console.log(`${checks} shared map regression groups passed`);
