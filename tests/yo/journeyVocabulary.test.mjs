import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
const source=readFileSync(new URL("../../public/voyages/journey.js",import.meta.url),"utf8");
const window={};
vm.runInNewContext(source,{window});
const { vocabularyTasks, vocabularyPairs }=window.yoJourney;
for(const city of ["montevideo","bologne"]) {
  test(city+" guided vocabulary uses authored pairs in both directions",()=>{
    const ctx={window:{}};
    vm.runInNewContext(readFileSync(new URL("../../public/voyages/"+city+"/week.js",import.meta.url),"utf8"),ctx);
    const d=ctx.window.weekData, w=d.weeks[0], pairs=vocabularyPairs(w);
    assert.ok(pairs.length>=6);
    for(let run=0;run<20;run++){
      const tasks=vocabularyTasks(w,d.audio);
      assert.equal(tasks.length,12);
      for(let i=0;i<6;i++){
        const a=tasks[i],b=tasks[i+6];
        assert.equal(a.q,b.keys[0]);assert.equal(b.q,a.keys[0]);
        assert.ok(pairs.some(([t,fr])=>t===a.q&&fr===a.keys[0]));
      }
      for(const t of tasks){
        assert.equal(t.kind,"pick");assert.equal(new Set(t.choices).size,3);
        assert.ok(t.choices.includes(t.keys[0]));assert.equal(t.phrase,undefined);
        if(t.voice)assert.ok(Number.isInteger(d.audio[t.voice]));
      }
    }
  });
}
test("duplicate translations, malformed items and sparse projects are excluded",()=>{
  const w={lessons:[{terms:[["a","un"],["a","deux"],["b","un"],["c","trois"],null,["d",4]]}]};
  assert.equal(vocabularyPairs(w).length,2);
  assert.equal(vocabularyTasks(w).length,0);
  assert.equal(vocabularyTasks({project:true}).length,0);
});
