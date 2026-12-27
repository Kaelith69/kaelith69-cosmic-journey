import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root=process.cwd();
const routes=["index.html","work.html","about.html","contact.html"];
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml"};
for(const route of routes){
 const html=await readFile(resolve(root,route),"utf8");
 assert.match(html,/cosmic-interactions\.css\?v=20261227-cosmic-interactions/,"Shared interaction stylesheet on "+route);
 assert.match(html,/cosmic-interactions\.js\?v=20261227-cosmic-interactions/,"Shared interaction controller on "+route);
 assert.equal((html.match(/class="nav"/g)||[]).length,1,"Single native nav on "+route);
}
const server=createServer(async(req,res)=>{
 try{const path=decodeURIComponent(new URL(req.url,"http://localhost").pathname);const file=resolve(root,path==="/"?"index.html":path.slice(1));if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}const info=await stat(file);if(!info.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{"content-type":mime[extname(file)]||"application/octet-stream","cache-control":"no-store"});res.end(await readFile(file));}
 catch{res.writeHead(404).end();}
});
await new Promise(resolveListen=>server.listen(0,"127.0.0.1",resolveListen));
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage"],...(process.env.PLAYWRIGHT_BROWSER_CHANNEL?{channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL}:{})});
try{
 const page=await browser.newPage({viewport:{width:1365,height:900}});
 const errors=[];page.on("pageerror",error=>errors.push(String(error)));
 for(const route of routes){
  await page.goto("http://127.0.0.1:"+server.address().port+"/"+route,{waitUntil:"domcontentloaded"});
  await page.waitForSelector(".cj-nav-tools");
  const state=await page.evaluate(()=>({
   tools:!!document.querySelector(".cj-nav-tools"),
   search:!!document.querySelector(".cj-search input"),
   menu:!!document.querySelector(".cj-origin-menu"),
   heart:!!document.querySelector(".cj-heart"),
   progress:!!document.querySelector(".cj-progress-button"),
   aria:document.querySelector(".cj-icon-button")?.getAttribute("aria-expanded")
  }));
  assert.deepEqual(state,{tools:true,search:true,menu:true,heart:true,progress:true,aria:"false"},route+" initializes all controls");
  await page.locator(".cj-icon-button").click();
  assert.equal(await page.locator(".cj-origin-menu").getAttribute("data-open"),"true",route+" opens radial menu");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".cj-origin-menu").getAttribute("data-open"),"false",route+" closes radial menu with Escape");
  const heart=page.locator(".cj-heart");await heart.click();assert.equal(await heart.getAttribute("aria-pressed"),"true",route+" toggles the liquid heart");await heart.click();assert.equal(await heart.getAttribute("aria-pressed"),"false",route+" toggles heart off");
  assert.equal(await page.locator(".cj-progress-button").count(),1,route+" exposes progress control");
  assert.equal(await page.locator(".home-focus-card.cj-tilt").count(),0,route+" has no competing card tilt controller");
  await page.locator(".cj-search button").click();assert.equal(await page.locator(".cj-search").evaluate(el=>el.classList.contains("is-open")),true,route+" expands search");
  await page.locator(".cj-search input").fill("about");await page.locator(".cj-search input").press("Enter");await page.waitForURL("**/about.html");
 }
 assert.deepEqual(errors,[],"No uncaught interaction errors");
 console.log(JSON.stringify({result:"passed",browser:await browser.version(),routes,errors},null,2));
}finally{await browser.close();await new Promise(resolveClose=>server.close(resolveClose));}
