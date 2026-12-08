import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root=process.cwd(),artifacts=resolve(root,"artifacts");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml"};
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
  const file=resolve(root,pathname==="/work.html"?"work.html":pathname.slice(1));
  if(file!==root&&!file.startsWith(root+sep))return res.writeHead(403).end();
  const info=await stat(file);if(!info.isFile())return res.writeHead(404).end();
  res.writeHead(200,{"content-type":mime[extname(file)]||"application/octet-stream","cache-control":"no-store"});
  res.end(await readFile(file));
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage"],...(process.env.PLAYWRIGHT_BROWSER_CHANNEL?{channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL}:{})});
const errors=[];
async function diagnose(viewport,name,mobile=false){
 const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce"});
 const page=await context.newPage();page.on("pageerror",e=>errors.push(name+": "+String(e)));
 await page.goto("http://127.0.0.1:"+server.address().port+"/work.html",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.querySelectorAll("#world .card").length===36);
 await page.waitForFunction(()=>{
  const c=document.querySelector("#world .card.on")||document.querySelector("#world .card");
  return c&&getComputedStyle(c).visibility==="visible"&&getComputedStyle(c).pointerEvents==="auto";
 },null,{timeout:15000});
 await page.waitForTimeout(3500);
 const overview=await page.evaluate(()=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};
  const active=document.querySelector("#world .card.on")||document.querySelector("#world .card");
  return {viewport:{width:innerWidth,height:innerHeight},body:{width:document.body.scrollWidth,height:document.body.scrollHeight},stage:rect(document.querySelector("#stage")),world:rect(document.querySelector("#world")),activeCard:rect(active),activeStyle:{transform:getComputedStyle(active).transform,pointerEvents:getComputedStyle(active).pointerEvents,opacity:getComputedStyle(active).opacity},cap:rect(document.querySelector("#cap")),footer:rect(document.querySelector("footer")),dots:rect(document.querySelector("#dots")),visibleCards:[...document.querySelectorAll("#world .card")].filter(e=>getComputedStyle(e).visibility==="visible"&&Number(getComputedStyle(e).opacity)>.1).length};
 });
 await page.screenshot({path:resolve(artifacts,name+"-overview.png")});
 const active=page.locator("#world .card.on").first();
 await active.click({timeout:10000});
 await page.waitForFunction(()=>document.querySelector("#detail")?.classList.contains("open"),null,{timeout:10000});
 await page.waitForTimeout(800);
 const detail=await page.evaluate(()=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};
  const detail=document.querySelector("#detail"),frame=document.querySelector("#detail-frame"),meta=document.querySelector("#detail .meta"),reading=document.querySelector("#detail .detail-reading"),nav=document.querySelector("#detail .meta>.detail-controls"),preview=frame.querySelector(".in .preview"),backdrop=frame.querySelector(".detail-backdrop");
  return {viewport:{width:innerWidth,height:innerHeight},detail:rect(detail),frame:rect(frame),meta:rect(meta),reading:rect(reading),nav:rect(nav),preview:preview?rect(preview):null,backdrop:backdrop?rect(backdrop):null,readingPaddingBottom:getComputedStyle(reading).paddingBottom,grid:getComputedStyle(detail).gridTemplateColumns+" / "+getComputedStyle(detail).gridTemplateRows,scroll:{htmlWidth:document.documentElement.scrollWidth,htmlHeight:document.documentElement.scrollHeight,bodyWidth:document.body.scrollWidth,bodyHeight:document.body.scrollHeight},open:detail.classList.contains("open")};
 });
 await page.screenshot({path:resolve(artifacts,name+"-detail.png")});
 console.log(JSON.stringify({name,overview,detail}));
 assert.ok(Math.abs(detail.detail.x)<1&&Math.abs(detail.detail.y)<1,"Detail origin fills viewport");
 assert.ok(Math.abs(detail.detail.width-detail.viewport.width)<1&&Math.abs(detail.detail.height-detail.viewport.height)<1,"Detail overlay is exactly viewport sized");
 assert.ok(detail.frame.width>0&&detail.frame.height>0&&detail.meta.width>0&&detail.meta.height>0,"Both project panels have nonzero dimensions");
 assert.ok(Math.abs(detail.frame.x)<1&&Math.abs(detail.frame.y)<1,"Artwork panel begins at viewport origin");
 assert.ok(Math.abs(detail.meta.right-detail.viewport.width)<1,"Documentation panel reaches viewport right edge");
 assert.ok(detail.reading.height>0&&detail.nav.height>0,"Documentation and navigation both lay out");
 assert.ok(detail.preview&&Math.abs(detail.preview.x-detail.frame.x)<1&&Math.abs(detail.preview.y-detail.frame.y)<1&&Math.abs(detail.preview.width-detail.frame.width)<1&&Math.abs(detail.preview.height-detail.frame.height)<1,"Responsive project artwork fills the complete panel without clipping or letterboxing");
 assert.ok(parseFloat(detail.readingPaddingBottom)<60&&detail.nav.y>=detail.reading.y+detail.reading.height-1,"Navigation occupies its own layout row and does not cover documentation");
 assert.ok(detail.scroll.htmlWidth<=detail.viewport.width+1,"No horizontal page overflow");
 await context.close();
}
try{
 await diagnose({width:967,height:932},"desktop-967x932");
 await diagnose({width:390,height:844},"mobile-390x844",true);
 assert.deepEqual(errors,[],"No uncaught Work page runtime errors");
 console.log("WORK PAGE VIEWPORT TEST PASSED");
}finally{await browser.close();await new Promise(r=>server.close(r))}
