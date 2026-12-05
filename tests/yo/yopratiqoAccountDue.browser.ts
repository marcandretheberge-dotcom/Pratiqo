import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium, type BrowserContext } from "playwright";
import { GET as exercise } from "../../app/api/yo/review/exercise/route";
import { personalizedItalianCatalog as catalog } from "../../lib/yo/personalized/courseData";
import { findCourseReviewId } from "../../lib/yo/review/courseRegistry";

async function main() {
  const owner = "00000000-0000-4000-8000-000000000001";
  const revision = "10000000-0000-4000-8000-000000000001";
  const itemId = "it1-u01-l1-read";
  const reviewId = findCourseReviewId(catalog, itemId)!;
  const origin = "https://review.test";
  const exerciseUrl = origin+"/api/yo/review/exercise?language=it&item="+encodeURIComponent(reviewId);
  const {activity} = await (await exercise(new Request(exerciseUrl))).json();
  const correct = activity.options.find((option:{id:string}) => option.id === activity.correctId);
  const label = correct.it ?? correct.label.en;
  const bundle = await build({
    write:false, bundle:true, jsx:"automatic", platform:"browser", outfile:"review.js",
    define: { "process.env": "{}", "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_YO_SRS_SERVER_ENABLED": '"true"' },
    stdin: {resolveDir:process.cwd(), loader:"tsx", contents:`
      import { createRoot } from "react-dom/client";
      import { AccountReviewPilot } from "./components/yo/daily/AccountReviewPilot";
      createRoot(document.querySelector("main")).render(<AccountReviewPilot locale="en" catalog={window.reviewCatalog}/>);
    `},
    plugins:[{ name:"test-account", setup(builder) {
      builder.onResolve({ filter:/^@\/(components\/AuthProvider|lib\/supabase)$/ }, args=>({path:args.path,namespace:"account-fixture"}));
      builder.onLoad({ filter:/.*/, namespace:"account-fixture" }, () => ({contents:`
        const user={id:"${owner}",is_anonymous:false};
        export const useAuth=()=>({user,loading:false});
        export const getSupabaseClient=()=>({auth:{getSession:async()=>({data:{session:{user,access_token:"fixture"}}})}});
      `}));
    }}],
  });
  const script = bundle.outputFiles.find(file=>file.path.endsWith(".js"))!.text;
  const browser = await chromium.launch(process.env.YO_REVIEW_BROWSER_CHANNEL ? {channel:process.env.YO_REVIEW_BROWSER_CHANNEL} : {});
  let committed = false;
  const receipts:string[]=[];
  async function device(context:BrowserContext, network:{writes:boolean}) {
    await context.route("**/*", async route => {
      const request=route.request(), url=new URL(request.url());
      if(url.origin!==origin) return route.abort();
      if(url.pathname==="/")return route.fulfill({contentType:"text/html",body:"<html><body><main></main><script src='/app.js'></script></body></html>"});
      if(url.pathname==="/app.js")return route.fulfill({contentType:"application/javascript",body:script});
      if(url.pathname==="/api/yo/review/exercise"){
        assert.equal(url.searchParams.get("item"),reviewId);
        return route.fulfill({json:{activity,audioPaths:{}}});
      }
      assert.equal(request.headers().authorization,"Bearer fixture");
      if(url.pathname==="/api/yo/srs/due")return route.fulfill({json:{totalDue:committed?0:1,due:committed?[]:[{revision,itemId,streak:0,dueAt:1}]}});
      assert.equal(url.pathname,"/api/yo/srs/record");
      if(!network.writes)return route.abort("internetdisconnected");
      const answer=request.postDataJSON();
      assert.deepEqual(answer,{attemptId:revision,itemId,language:"it",correct:true,assisted:false,scheduledReview:true});
      receipts.push(answer.attemptId);
      const prior=committed;committed=true;
      return route.fulfill({json:prior?{superseded:true}:{record:{attempts:2}}});
    });
    await context.addInitScript(value=>{Object.assign(window,{reviewCatalog:value});localStorage.setItem("yo.practice.auto-next.v1","off");},catalog);
    const page=await context.newPage();
    page.on("pageerror", error => console.error("Review page:", error.message));
    await page.goto(origin);
    await page.getByRole("button",{name:"Open the next exercise"}).click();
    try { await page.getByRole("button",{name:label,exact:true}).waitFor({timeout:10000}); }
    catch (error) { console.error(await page.locator("body").ariaSnapshot()); throw error; }
    return page;
  }
  try {
    const offline={writes:false};
    const first=await device(await browser.newContext({viewport:{width:390,height:844}}),offline);
    const second=await device(await browser.newContext({viewport:{width:320,height:740}}),{writes:true});
    await first.getByRole("button",{name:label,exact:true}).click();
    await first.getByRole("button",{name:"Check",exact:true}).click();
    await first.getByText("Your first answer is waiting to sync.").waitFor();
    await first.reload();
    await first.getByText("1 awaiting confirmation.").waitFor();
    await second.getByRole("button",{name:label,exact:true}).click();
    await second.getByRole("button",{name:"Check",exact:true}).click();
    await second.getByText("0 due on your account.").waitFor();
    offline.writes=true;
    await first.getByRole("button",{name:"Refresh",exact:true}).click();
    await first.getByText("0 due on your account.").waitFor();
    await first.getByText("1 awaiting confirmation.").waitFor({state:"detached"});
    assert.deepEqual(receipts,[revision,revision]);
    console.log("Two isolated browser contexts opened the same retained Italian exercise, answered, and reconciled an offline replay.");
  } finally {await browser.close();}
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
