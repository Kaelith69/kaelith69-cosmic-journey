import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root=process.cwd();
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    const file=resolve(root,pathname==="/"?"work.html":pathname.slice(1));
    if(file!==root&&!file.startsWith(root+sep))return res.writeHead(403).end();
    const info=await stat(file);if(!info.isFile())return res.writeHead(404).end();
    res.writeHead(200,{"content-type":mime[extname(file)]||"application/octet-stream","cache-control":"no-store"});
    res.end(await readFile(file));
  }catch{res.writeHead(404).end();}
});
await new Promise(resolveListen=>server.listen(0,"127.0.0.1",resolveListen));
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage"],...(process.env.PLAYWRIGHT_BROWSER_CHANNEL?{channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL}:{})});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[];page.on("pageerror",error=>{errors.push(String(error));console.log("WORK PAGE ERROR",String(error));});
const base="http://127.0.0.1:"+server.address().port;
try{
  await page.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await page.waitForTimeout(300);
  const bootstrap=await page.evaluate(()=>({
    panelCount:document.querySelectorAll("#repo-grid [data-project-panel]").length,
    hasSection:Boolean(document.getElementById("project-experience")),
    hasField:Boolean(document.getElementById("repo-grid")),
    hasIndex:Boolean(document.getElementById("project-index")),
    hasFilters:Boolean(document.getElementById("repo-filters")),
    scriptLoaded:[...document.scripts].some(script=>script.src.includes("repo-gallery.js")),
    introState:document.querySelector("#work-intro")?.dataset.workIntroState
  }));
  console.log("GALLERY BOOTSTRAP",JSON.stringify(bootstrap),"errors",JSON.stringify(errors));
  assert.equal(bootstrap.panelCount,36,"all 36 project planes must bootstrap");
  await page.evaluate(()=>window.scrollTo(0,document.querySelector("#project-experience").getBoundingClientRect().top+scrollY));
  await page.waitForFunction(()=>document.querySelector("#work-intro")?.dataset.workIntroState==="expanded");
  assert.ok(await page.locator("#work-intro").evaluate(el=>el.getBoundingClientRect().height>500),"Scrolling into the gallery keeps the intro layout stable");
  assert.equal(await page.locator("#repo-grid [data-project-panel]").count(),36,"all curated projects render as individual 3D planes");
  assert.equal(await page.locator(".project-progress-track").getAttribute("role"),"progressbar","Project position is exposed as a progress bar");
  assert.equal(await page.locator(".project-progress-track").getAttribute("aria-hidden"),null,"Project progress is not hidden from screen readers");
  assert.equal(await page.locator("#repo-grid [data-project='Cheat_Sheet']").count(),0,"excluded Cheat Sheet project stays out");
  assert.equal(await page.locator("#repo-grid [data-project='Coco Scheduler']").count(),0,"excluded Coco Scheduler stays out");
  assert.equal(await page.locator("#repo-grid [data-project='Widget Templates']").count(),0,"excluded Widget Templates stays out");
  assert.equal(await page.locator("#repo-grid [data-project='PyLoan']").count(),0,"excluded PyLoan stays out");
  assert.equal(await page.locator("#repo-grid [data-project='Companion']").count(),0,"excluded Companion stays out");
  const first=page.locator("#repo-grid [data-project-panel]").first();
  assert.ok((await first.getAttribute("class")).includes("is-current"),"first project is the active foreground panel");
  const transform=await first.evaluate(el=>getComputedStyle(el).transform);
  assert.notEqual(transform,"none","project planes use perspective transforms");
  const indexTrigger=page.locator('[data-view="index"]');
  await indexTrigger.click();
  assert.equal(await page.locator("#project-index").isVisible(),true,"Index view opens");
  assert.equal(await page.locator(".project-index-row").count(),36,"Index lists every project");
  await page.locator("[data-index-close]").click();
  assert.equal(await page.locator("#project-index").isVisible(),false,"Visible close button closes the Index");
  assert.equal(await indexTrigger.evaluate(el=>document.activeElement===el),true,"Closing Index restores focus to its trigger");
  await indexTrigger.click();
  await page.locator("#repo-search").fill("Python");
  await page.waitForFunction(()=>document.querySelectorAll(".project-index-row").length>0&&document.querySelectorAll(".project-index-row").length<36);
  const filtered=await page.locator(".project-index-row").count();
  assert.ok(filtered>0&&filtered<36,"search filters the index");
  await page.locator("#repo-search").fill("");
  await page.locator('[data-filter="Developer Tools"]').click();
  await page.waitForFunction(()=>[...document.querySelectorAll(".project-index-row")].every(row=>row.querySelector(".project-index-group").textContent==="Developer Tools"));
  assert.ok(await page.locator(".project-index-row").count()>0,"category filters work");
  await page.locator('[data-filter="All work"]').click();
  await page.locator('.project-index-row[data-jump="1"]').click();
  await page.waitForFunction(()=>document.querySelector("#project-current").textContent.startsWith("02 /"));
  assert.equal(await page.locator("#project-index").isVisible(),false,"choosing an index item returns to Overview");
  assert.equal(await page.locator(".project-progress-track").getAttribute("aria-valuenow"),"2","Index selection updates progress immediately");
  await page.locator("#repo-grid [data-project-panel].is-current [data-detail]").click();
  assert.equal(await page.locator("#repo-detail-dialog").evaluate(el=>el.open),true,"project detail dialog opens");
  assert.ok((await page.locator(".repo-detail-content h2").textContent()).length>0,"project details contain a title");
  await page.locator("[data-dialog-close]").click();
  assert.equal(await page.locator("#project-index").isVisible(),false,"detail dialog is independently dismissible");
  assert.equal(await page.locator(".project-progress-track").getAttribute("aria-valuenow"),"2","Closing project details preserves the selected project position");
  assert.equal(await page.locator("#project-experience").getAttribute("role"),"region","gallery has a named landmark");
  assert.equal(await page.locator(".project-progress-track").getAttribute("role"),"progressbar","project position is exposed as progress");
  assert.equal(await page.locator(".project-progress-track").getAttribute("aria-valuenow"),"2","desktop progress matches the selected project");
  assert.equal(await page.locator(".project-progress-track").getAttribute("aria-valuetext"),"Project 2 of 36","desktop progress includes a readable value");
  assert.equal(await page.locator(".project-index-count").getAttribute("aria-live"),"polite","Index result counts announce updates");
  assert.equal(await page.locator(".train-showcase .scroll").getAttribute("tabindex"),"0","horizontal train showcase is keyboard reachable");
  assert.equal(await page.locator(".plane-art[aria-hidden='true']").count(),36,"decorative mock screen artwork is hidden from assistive technology");
  assert.equal(await page.locator("#repo-grid [data-project-panel].is-current .plane-hitarea").getAttribute("aria-current"),"true","current project is identified in the accessible tree");
  await page.evaluate(()=>{
    const region=document.querySelector("#project-experience");
    window.scrollTo({top:region.getBoundingClientRect().top+window.scrollY,behavior:"instant"});
  });
  await page.waitForFunction(()=>document.querySelector("#project-current").textContent.startsWith("01 /"));
  await page.locator("#project-experience").evaluate(el=>el.focus({preventScroll:true}));
  assert.equal(await page.evaluate(()=>document.activeElement.id),"project-experience","Keyboard focus moves to the project carousel landmark");
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(()=>document.querySelector("#project-current").textContent.startsWith("02 /"),null,{timeout:4000});
  await page.locator('[data-step="1"]').click();
  await page.waitForFunction(()=>document.querySelector("#project-current").textContent.startsWith("03 /"),null,{timeout:4000});
  assert.deepEqual(errors,[],"no uncaught desktop browser errors");

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const mobileErrors=[];mobile.on("pageerror",error=>mobileErrors.push(String(error)));
  await mobile.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await mobile.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36);
  await mobile.waitForFunction(()=>document.querySelector("#work-intro")?.dataset.workIntroState==="collapsed",null,{timeout:7000});
  assert.equal(await mobile.locator("#repo-grid [data-project-panel]").count(),36,"mobile retains the complete project set");
  const overflow=await mobile.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth);
  assert.equal(overflow,false,"mobile layout has no horizontal page overflow");
  assert.equal(await mobile.locator("#project-current").textContent(),"01 / 36","mobile shows the current project position");
  assert.equal(await mobile.locator(".project-progress-track").getAttribute("aria-valuenow"),"1","mobile progress is exposed to assistive technology");
  await mobile.locator('[data-view="index"]').click();
  assert.equal(await mobile.locator(".project-index-row").count(),36,"mobile Index remains complete and usable");
  await mobile.locator("[data-index-close]").click();
  assert.equal(await mobile.locator("#project-index").isVisible(),false,"mobile Index close button works");
  await mobile.locator("#project-stage").evaluate(stage=>{
    const card=stage.querySelector(".project-plane.is-current .plane-hitarea");
    const rect=card.getBoundingClientRect();
    const x=rect.left+rect.width*.5,y=rect.top+rect.height*.5;
    card.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerId:42,pointerType:"touch",clientX:x+110,clientY:y}));
    card.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,pointerId:42,pointerType:"touch",clientX:x-110,clientY:y}));
    card.dispatchEvent(new MouseEvent("click",{bubbles:true,detail:1}));
  });
  assert.equal(await mobile.locator("#project-current").textContent(),"02 / 36","swiping on a project plane advances the gallery");
  assert.equal(await mobile.locator("#repo-detail-dialog").evaluate(el=>el.open),false,"a swipe does not accidentally activate project details");
  await mobile.locator("#repo-grid [data-project-panel].is-current [data-detail]").click();
  assert.equal(await mobile.locator("#repo-detail-dialog").evaluate(el=>el.open),true,"tapping a project still opens its details");
  await mobile.locator("[data-dialog-close]").click();
  const mobileStageHeight=await mobile.locator("#project-stage").evaluate(el=>el.getBoundingClientRect().height);
  assert.ok(mobileStageHeight<=844,"mobile stage fits within the viewport height");
  const landscape=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  await landscape.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await landscape.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36);
  const landscapeState=await landscape.evaluate(()=>({
    stageHeight:document.querySelector("#project-stage").getBoundingClientRect().height,
    viewportHeight:innerHeight,
    overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth
  }));
  assert.ok(landscapeState.stageHeight<=landscapeState.viewportHeight+1,"short landscape stage stays within viewport");
  assert.equal(landscapeState.overflow,false,"short landscape layout has no horizontal page overflow");
  await landscape.close();
  assert.deepEqual(mobileErrors,[],"no uncaught mobile browser errors");
  await mobile.close();

  const reduced=await browser.newPage({viewport:{width:390,height:844}});
  await reduced.emulateMedia({reducedMotion:"reduce"});
  await reduced.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await reduced.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36);
  assert.equal(await reduced.locator("#work-intro").getAttribute("data-work-intro-state"),"expanded","reduced motion leaves the Work introduction expanded");
  const reducedTransition=await reduced.locator("#repo-grid [data-project-panel]").first().evaluate(el=>getComputedStyle(el).transitionDuration);
  assert.ok(reducedTransition.split(",").every(value=>parseFloat(value.trim())===0),"reduced motion disables spatial transitions");
  await reduced.close();

  console.log("PASS: project planes, exclusions, 3D transforms, Index close and focus, search, filters, details, touch swipe, progress, reduced motion and responsive layouts.");
}finally{
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
