import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,stat} from "node:fs/promises";
import {extname,resolve,sep} from "node:path";
import {chromium} from "playwright";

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
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage"],...(process.env.PLAYWRIGHT_BROWSER_CHANNEL?{channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL}:{})});
const errors=[],base="http://127.0.0.1:"+server.address().port;
try{
  const desktop=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
  desktop.on("pageerror",e=>errors.push("desktop: "+String(e)));
  await desktop.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await desktop.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36);
  assert.equal(await desktop.locator("#repo-grid [data-project-panel]").count(),36,"all curated projects become separate spatial planes");
  for(const name of ["Cheat_Sheet","Coco Scheduler","Widget Templates","PyLoan","Companion"])
    assert.equal(await desktop.locator("#repo-grid [data-project='"+name+"']").count(),0,name+" remains excluded");
  assert.equal(await desktop.locator("#work-intro").getAttribute("data-work-intro-state"),"expanded","Work intro is restored as the route hero");
  assert.equal(await desktop.locator("#project-experience").count(),0,"gallery uses the existing stable repositories route target");
  assert.equal(await desktop.locator("#repositories").count(),1,"gallery retains the stable repositories section id");
  assert.equal(await desktop.locator('link[rel="expect"][href="#work-intro"]').count(),1,"Work hero keeps browser render coordination");
  assert.equal(await desktop.locator(".skip-link").count(),1,"skip navigation is available");

  const current=desktop.locator("#repo-grid [data-project-panel].is-current");
  assert.equal(await current.count(),1,"one active project is identified");
  const foregroundName=(await current.locator(".plane-copy h2").textContent()).trim();
  assert.equal(await current.locator("button").getAttribute("aria-label"),"Open "+foregroundName+" project details","active project has a useful accessible name");
  const visible=await desktop.locator("#repo-grid [data-project-panel]:not([hidden])").count();
  assert.ok(visible>=9&&visible<=13,"the initial 3D field contains a layered group rather than a single card");
  const transforms=await desktop.locator("#repo-grid [data-project-panel]:not([hidden])").evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).transform));
  assert.ok(new Set(transforms).size>5,"separate project planes receive distinct perspective transforms");

  await desktop.locator('[data-view="index"]').click();
  assert.equal(await desktop.locator("#project-index").evaluate(el=>el.open),true,"native modal Index opens");
  assert.equal(await desktop.locator(".project-index-row").count(),36,"Index exposes every curated project");
  const modalState=await desktop.locator("#project-index").evaluate(el=>({label:el.getAttribute("aria-labelledby"),focusedInside:el.contains(document.activeElement)}));
  assert.equal(modalState.label,"project-index-title","Index has an accessible dialog title");
  assert.equal(modalState.focusedInside,true,"focus moves into the modal");
  await desktop.locator("#repo-search").fill("Python");
  await desktop.waitForFunction(()=>document.querySelectorAll(".project-index-row").length>0&&document.querySelectorAll(".project-index-row").length<36);
  await desktop.locator("#repo-search").fill("");
  await desktop.locator('[data-filter="Developer Tools"]').click();
  await desktop.waitForFunction(()=>[...document.querySelectorAll(".project-index-row")].every(row=>row.querySelector(".project-index-group").textContent==="Developer Tools"));
  assert.ok(await desktop.locator(".project-index-row").count()>0,"category filtering works");
  await desktop.locator('[data-filter="All work"]').click();
  await desktop.locator('.project-index-row[data-jump="1"]').click();
  await desktop.waitForFunction(()=>document.querySelector("#project-current").textContent.startsWith("02 /"));
  assert.equal(await desktop.locator("#project-index").evaluate(el=>el.open),false,"selecting an Index entry returns to Overview");
  await desktop.locator("#repo-grid [data-project-panel].is-current [data-detail]").evaluate(button=>button.click());
  assert.equal(await desktop.locator("#repo-detail-dialog").evaluate(el=>el.open),true,"project details open in a native modal dialog");
  assert.ok((await desktop.locator("#repo-detail-title").textContent()).trim().length>0,"detail dialog has a title");
  assert.equal(await desktop.locator("#repo-detail-dialog").evaluate(el=>el.contains(document.activeElement)),true,"focus moves into the detail dialog");
  await desktop.keyboard.press("Escape");
  assert.equal(await desktop.locator("#repo-detail-dialog").evaluate(el=>el.open),false,"Escape closes the detail dialog");
  await desktop.keyboard.press("ArrowRight");
  await desktop.waitForFunction(()=>document.querySelector("#project-current").textContent.startsWith("03 /"));
  await desktop.locator(".skip-link").focus();
  assert.equal(await desktop.locator(".skip-link").evaluate(el=>document.activeElement===el),true,"skip navigation is keyboard reachable");
  assert.deepEqual(errors,[],"desktop page has no uncaught JavaScript errors");
  await desktop.close();

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  mobile.on("pageerror",e=>errors.push("mobile: "+String(e)));
  await mobile.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await mobile.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36);
  const overflow=await mobile.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth);
  assert.equal(overflow,false,"mobile layout has no horizontal document overflow");
  const touchTargets=await mobile.locator(".project-stage-controls button,.project-mobile-controls button").evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length).map(n=>({name:n.innerText||n.getAttribute("aria-label"),height:n.getBoundingClientRect().height})));
  assert.ok(touchTargets.length>=4&&touchTargets.every(x=>x.height>=44), "visible gallery controls meet the 44px touch target baseline: "+JSON.stringify(touchTargets));
  await mobile.locator('[data-view="index"]').click();
  const filterTargets=await mobile.locator(".project-filter").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height));
  assert.ok(filterTargets.length>0&&filterTargets.every(height=>height>=44), "visible project filters meet the 44px touch target baseline: "+JSON.stringify(filterTargets));
  await mobile.locator("[data-index-close]").click();
  const mobileCurrent=mobile.locator("#repo-grid [data-project-panel].is-current");
  await mobileCurrent.locator("[data-detail]").evaluate(el=>{
    const r=el.getBoundingClientRect(),pointer=(type,x)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:9,pointerType:"touch",clientX:x,clientY:r.top+r.height/2}));
    pointer("pointerdown",r.left+r.width*.7);
    pointer("pointerup",r.left+r.width*.2);
  });
  await mobile.waitForFunction(()=>document.querySelector("#project-current").textContent.startsWith("02 /"));
  assert.equal(await mobile.locator("#repo-detail-dialog").evaluate(el=>el.open),false,"swiping a plane advances it without accidentally opening its details");
  assert.equal(await mobile.locator(".project-index-row").count(),36,"mobile Index remains complete");
  await mobile.locator('[data-view="index"]').click();
  assert.equal(await mobile.locator("#project-index").evaluate(el=>el.open),true,"mobile Index can be reopened after swipe navigation");
  await mobile.locator("[data-index-close]").click();
  await mobile.locator('[data-step="1"]').click();
  await mobile.waitForFunction(()=>document.querySelector("#project-current").textContent.startsWith("03 /"));
  await mobile.setViewportSize({width:844,height:390});
  await mobile.waitForTimeout(60);
  const landscape=await mobile.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,stageHeight:document.querySelector(".project-stage").getBoundingClientRect().height,viewportHeight:innerHeight}));
  assert.ok(landscape.scrollWidth<=landscape.width,"landscape tablet layout has no horizontal overflow");
  assert.ok(landscape.stageHeight<=landscape.viewportHeight+1,"landscape stage fits the viewport height");
  assert.deepEqual(errors,[],"mobile page has no uncaught JavaScript errors");
  await mobile.close();

  const reduced=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  await reduced.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  const motionState=await reduced.evaluate(()=>({
    reduced:matchMedia("(prefers-reduced-motion: reduce)").matches,
    introState:document.querySelector("#work-intro").dataset.workIntroState,
    introHeight:document.querySelector("#work-intro").getBoundingClientRect().height
  }));
  assert.equal(motionState.reduced,true,"reduced motion preference is detected");
  assert.equal(motionState.introState,"expanded","reduced motion does not collapse the Work hero");
  assert.ok(motionState.introHeight>500,"the Work hero remains usable when motion is reduced");
  await reduced.close();
  console.log("PASS: spatial planes, exclusions, native dialogs, index search and filters, keyboard navigation, skip link, touch gestures, tablet layout and reduced motion.");
}finally{
  await browser.close();
  await new Promise(ok=>server.close(ok));
}
