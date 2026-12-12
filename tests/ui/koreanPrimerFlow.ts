import { expect } from "playwright/test";
import type { Page } from "playwright";
import { munStrokes } from "../../lib/yo/korean/hangeulPrimer";

export async function playPrimer(page:Page,trace:boolean){
  const step=(i:number)=>page.locator('[data-hangeul-step="'+i+'"]');
  await step(0).getByRole("button").click();
  await page.getByRole("button",{name:"ma",exact:true}).click();
  await expect(step(1).getByRole("status")).not.toBeEmpty();
  await page.getByRole("button",{name:"mu",exact:true}).click();
  if(trace){
    for(const [index,stroke] of munStrokes.entries()){
      const square=page.locator("[data-writing-square]");
      const b=await square.boundingBox();
      if(!b)throw Error("Writing square missing");
      const move=(x:number,y:number)=>page.mouse.move(b.x+x*b.width/100,b.y+y*b.height/100,{steps:3});
      if(!index){
        await move(80,90);await page.mouse.down();await page.mouse.up();
        await expect(step(2).getByRole("status")).not.toBeEmpty();
        const after=await square.boundingBox();
        expect(after?.y).toBeCloseTo(b.y,0);
      }
      await move(...stroke[0]);await page.mouse.down();
      for(const point of stroke.slice(1))await move(...point);
      await page.mouse.up();
      if(index<munStrokes.length-1)await expect(step(2)).toContainText((index+2)+"/6");
      if(index===2){await page.reload();await expect(step(2)).toContainText("4/6");}
    }
  }else{
    await page.getByRole("button",{name:/Compose with letters|Composer avec les lettres/}).click();
    await page.getByRole("button",{name:"ㅏ",exact:true}).click();await expect(step(2).getByRole("status")).not.toBeEmpty();
    for(const j of ["ㅁ","ㅜ","ㄴ"])await page.getByRole("button",{name:j,exact:true}).click();
  }
  await step(3).getByRole("button").click();
}
