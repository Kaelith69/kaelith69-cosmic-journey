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
const errors=[];page.on("pageerror",error=>errors.push(String(error)));
const base="http://127.0.0.1:"+server.address().port;
try{
  await page.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36);
  assert.equal(await page.locator("#repo-grid [data-project-panel]").count(),36,"all curated projects render as individual 3D planes");
  assert.equal(await page.locator("#repo-grid [data-project='Cheat_Sheet']").count(),0,"excluded Cheat Sheet project stays out");
  assert.equal(await page.locator("#repo-grid [data-project='Coco Scheduler']").count(),0,"excluded Coco Scheduler stays out");
  assert.equal(await page.locator("#repo-grid [data-project='Widget Templates']").count(),0,"excluded Widget Templates stays out");
  assert.equal(await page.locator("#repo-grid [data-project='PyLoan']").count(),0,"excluded PyLoan stays out");
  assert.equal(await page.locator("#repo-grid [data-project='Companion']").count(),0,"excluded Companion stays out");
  const first=page.locator("#repo-grid [data-project-panel]").first();
  assert.ok((await first.getAttribute("class")).includes("is-current"),"first project is the active foreground panel");
  const transform=await first.evaluate(el=>getComputedStyle(el).transform);
  assert.notEqual(transform,"none","project planes use perspective transforms");
  await page.locator('[data-view="index"]').click();
  assert.equal(await page.locator("#project-index").isVisible(),true,"Index view opens");
  assert.equal(await page.locator(".project-index-row").count(),36,"Index lists every project");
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
  await page.locator("#repo-grid [data-project-panel].is-current [data-detail]").click();
  assert.equal(await page.locator("#repo-detail-dialog").evaluate(el=>el.open),true,"project detail dialog opens");
  assert.ok((await page.locator(".repo-detail-content h2").textContent()).length>0,"project details contain a title");
  await page.locator("[data-dialog-close]").click();
  assert.deepEqual(errors,[],"no uncaught desktop browser errors");

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const mobileErrors=[];mobile.on("pageerror",error=>mobileErrors.push(String(error)));
  await mobile.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
  await mobile.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36);
  assert.equal(await mobile.locator("#repo-grid [data-project-panel]").count(),36,"mobile retains the complete project set");
  const overflow=await mobile.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth);
  assert.equal(overflow,false,"mobile layout has no horizontal page overflow");
  await mobile.locator('[data-view="index"]').click();
  assert.equal(await mobile.locator(".project-index-row").count(),36,"mobile Index remains complete and usable");
  assert.deepEqual(mobileErrors,[],"no uncaught mobile browser errors");
  await mobile.close();
  console.log("PASS: 36 project planes, exclusions, 3D transforms, index, search, filters, details and mobile layout.");
}finally{
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
