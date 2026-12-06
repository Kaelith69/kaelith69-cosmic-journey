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
    const info=await stat(file);
    if(!info.isFile())return res.writeHead(404).end();
    res.writeHead(200,{"content-type":mime[extname(file)]||"application/octet-stream","cache-control":"no-store"});
    res.end(await readFile(file));
  }catch{res.writeHead(404).end();}
});
await new Promise(resolveListen=>server.listen(0,"127.0.0.1",resolveListen));
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage"],...(process.env.PLAYWRIGHT_BROWSER_CHANNEL?{channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL}:{})});
const base="http://127.0.0.1:"+server.address().port;

try{
  const desktop=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"no-preference"});
  const desktopErrors=[];
  desktop.on("pageerror",error=>desktopErrors.push(String(error)));
  await desktop.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await desktop.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36,{timeout:15000});

  assert.equal(await desktop.locator("#repo-grid [data-project-panel]").count(),36,"all curated projects render as individual planes");
  for(const excluded of ["Cheat_Sheet","Coco Scheduler","Widget Templates","PyLoan","Companion"]){
    assert.equal(await desktop.locator("#repo-grid [data-project='"+excluded+"']").count(),0,excluded+" remains excluded");
  }

  const first=desktop.locator("#repo-grid [data-project-panel]").first();
  assert.ok((await first.getAttribute("class")).includes("is-current"),"first project is the foreground plane");
  assert.notEqual(await first.evaluate(el=>getComputedStyle(el).transform),"none","project planes use 3D transforms");
  assert.equal(await first.locator("button.plane-hitarea").count(),1,"each plane has one action button");
  assert.equal(await first.locator("button.plane-hitarea").evaluate(el=>el.childElementCount),0,"the overlay action contains only phrasing content");
  assert.ok((await first.locator("button.plane-hitarea").getAttribute("aria-label")).includes("Swarm 2.0"),"the action has a useful accessible name");
  assert.equal(await first.locator(".plane-screen").getAttribute("aria-hidden"),"true","preview artwork is hidden from assistive technology");
  assert.ok(await first.locator("h2.visually-hidden").count(),"the project remains available as a semantic heading");

  await desktop.locator('[data-view="index"]').click();
  assert.equal(await desktop.locator("#project-index").evaluate(el=>el.open),true,"Index opens as a native modal dialog");
  assert.equal(await desktop.locator(".project-index-row").count(),36,"Index lists every project");
  await desktop.locator("#repo-search").fill("Python");
  await desktop.waitForFunction(()=>document.querySelectorAll(".project-index-row").length>0&&document.querySelectorAll(".project-index-row").length<36);
  assert.ok(await desktop.locator(".project-index-row").count()>0,"search returns matching projects");
  await desktop.locator("#repo-search").fill("");
  await desktop.locator('[data-filter="Developer Tools"]').click();
  await desktop.waitForFunction(()=>[...document.querySelectorAll(".project-index-row")].every(row=>row.querySelector(".project-index-group").textContent==="Developer Tools"));
  assert.ok(await desktop.locator(".project-index-row").count()>0,"category filter returns projects from its selected group");
  await desktop.locator('[data-filter="All work"]').click();

  await desktop.locator("[data-index-close]").click();
  assert.equal(await desktop.locator("#project-index").evaluate(el=>el.open),false,"visible close control closes Index");
  assert.equal(await desktop.locator('[data-view="index"]').evaluate(el=>document.activeElement===el),true,"closing Index restores keyboard focus");

  await desktop.locator('[data-view="index"]').click();
  await desktop.locator('.project-index-row[data-jump="1"]').click();
  await desktop.waitForFunction(()=>document.querySelector("#project-current").textContent.startsWith("02 /"));
  assert.equal(await desktop.locator("#project-index").evaluate(el=>el.open),false,"selecting an Index entry returns to Overview");

  await desktop.locator("#repo-grid [data-project-panel].is-current [data-detail]").click();
  assert.equal(await desktop.locator("#repo-detail-dialog").evaluate(el=>el.open),true,"project details open from the project plane");
  assert.ok((await desktop.locator(".repo-detail-content h2").textContent()).length>0,"project details expose a heading");
  assert.ok(await desktop.locator("#repo-detail-dialog").getAttribute("aria-describedby"),"details dialog references its description");
  await desktop.locator("[data-dialog-close]").click();
  assert.equal(await desktop.locator("#repo-detail-dialog").evaluate(el=>el.open),false,"project detail dialog closes cleanly");
  assert.deepEqual(desktopErrors,[],"desktop gallery has no uncaught JavaScript errors");

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  const mobileErrors=[];
  mobile.on("pageerror",error=>mobileErrors.push(String(error)));
  await mobile.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await mobile.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36,{timeout:15000});
  assert.equal(await mobile.locator("#repo-grid [data-project-panel]").count(),36,"mobile retains the full project collection");
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false,"mobile page has no horizontal document overflow");
  assert.notEqual(await mobile.locator(".project-mobile-controls").evaluate(el=>getComputedStyle(el).display),"none","mobile project controls are visible");
  await mobile.locator('[data-view="index"]').click();
  assert.equal(await mobile.locator(".project-index-row").count(),36,"mobile Index lists every project");
  await mobile.locator("[data-index-close]").click();
  assert.equal(await mobile.locator("#project-index").evaluate(el=>el.open),false,"mobile Index closes through its visible control");
  assert.deepEqual(mobileErrors,[],"mobile gallery has no uncaught JavaScript errors");

  const tablet=await browser.newPage({viewport:{width:820,height:1180},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  await tablet.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await tablet.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36,{timeout:15000});
  assert.notEqual(await tablet.locator(".project-mobile-controls").evaluate(el=>getComputedStyle(el).display),"none","coarse pointer tablet has touch controls");
  assert.equal(await tablet.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false,"tablet page has no horizontal document overflow");

  console.log("PASS: 36 planes, project exclusions, valid semantics, accessible dialogs, search, filters, focus restoration, mobile and tablet layouts.");
  await desktop.close();await mobile.close();await tablet.close();
}finally{
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
