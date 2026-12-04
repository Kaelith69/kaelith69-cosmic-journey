import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const artifacts = resolve(root, "artifacts");
await mkdir(artifacts, { recursive: true });
const html = await readFile(resolve(root, "work.html"), "utf8");

assert.match(html, /<svg id="s" viewBox="-100 -230 2000 264"/, "Reference train SVG uses a tighter, centered canvas");
assert.match(html, /<g id="train"><\/g>/, "Train drawing target exists");
assert.match(html, /const cd=\[\[/, "Three reference passenger coaches are configured");
assert.match(html, /const ACCELERATION_SECONDS=72,TOP_SPEED_KMH=250/, "72 second acceleration to 250 km/h is retained");
assert.match(html, /window\.addEventListener\('scroll',startWhenVisible/, "Viewport based startup listener is registered");
assert.match(html, /window\.addEventListener\('pageshow',startWhenVisible/, "Restored page positions are checked");
assert.doesNotMatch(html, /prefers-reduced-motion|reducedMotion|motionPreference/, "Train animation has no motion preference branches or preference detection");
assert.match(html, /const initialMastBase=/, "Overhead masts are positioned before the first animation frame");
assert.doesNotMatch(html, /id="repo-wagons"|id="locomotive-svg"/, "Obsolete 85 repository coach implementation is not mixed into the reference train");
const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).filter(s=>s.trim());
for (const script of inlineScripts) new Function(script);

const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".svg":"image/svg+xml" };
const server = createServer(async (req,res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const relative = path === "/" ? "work.html" : path.slice(1);
    const file = resolve(root, relative);
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const info = await stat(file);
    if (!info.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, {"content-type":mime[extname(file)]||"application/octet-stream","cache-control":"no-store"});
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolveListen=>server.listen(0,"127.0.0.1",resolveListen));
const browser = await chromium.launch({headless:true,args:["--disable-dev-shm-usage"],...(process.env.PLAYWRIGHT_BROWSER_CHANNEL?{channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL}:{})});
const page = await browser.newPage({viewport:{width:1440,height:900}});
const pageErrors=[];
const baseUrl="http://127.0.0.1:"+server.address().port+"/work.html";
page.on("pageerror",e=>pageErrors.push(String(e)));
try {
  await page.goto(baseUrl,{waitUntil:"domcontentloaded",timeout:45000});
  await page.waitForFunction(()=>document.querySelectorAll("#train > .v").length===4,{timeout:15000});
  const initial=await page.evaluate(()=>{
    const svg=document.getElementById("s"),train=document.getElementById("train"),section=document.getElementById("work");
    const rect=svg.getBoundingClientRect(),box=train.getBBox(),mastTransforms=[...document.querySelectorAll("#masts > g")].map(g=>g.getAttribute("transform"));
    return {
      svg:{width:rect.width,height:rect.height,display:getComputedStyle(svg).display,visibility:getComputedStyle(svg).visibility,opacity:getComputedStyle(svg).opacity},
      train:{vehicles:train.querySelectorAll(":scope > .v").length,coachBodies:train.querySelectorAll(":scope > .v > .bd").length,wheels:train.querySelectorAll(".w").length,bbox:{x:box.x,y:box.y,width:box.width,height:box.height}},
      section:{top:section.getBoundingClientRect().top,bottom:section.getBoundingClientRect().bottom,height:section.getBoundingClientRect().height},
      initialWheelTransform:train.querySelector(".w")?.getAttribute("transform"),
      initialPatternTransform:document.getElementById("hills")?.getAttribute("patternTransform"),
      mastTransforms
    };
  });
  assert.ok(initial.svg.width>=1440&&initial.svg.height>0,"Desktop train SVG fills the viewport: "+JSON.stringify(initial));
  assert.notEqual(initial.svg.display,"none","Train SVG is not display:none");
  assert.notEqual(initial.svg.visibility,"hidden","Train SVG is not visibility:hidden");
  assert.equal(initial.train.vehicles,4,"Locomotive and all three coaches are generated");
  assert.equal(initial.train.coachBodies,4,"All four vehicle bodies exist");
  assert.equal(initial.train.wheels,18,"All locomotive and coach wheel groups exist");
  assert.ok(initial.train.bbox.width>1800&&initial.train.bbox.height>80,"Train artwork has a substantial nonempty SVG bounding box");
  assert.ok(initial.train.bbox.x>=-100&&initial.train.bbox.x+initial.train.bbox.width<=1900,"The complete train fits within the tightened SVG viewBox");
  assert.equal(new Set(initial.mastTransforms).size,4,"Overhead mast groups have distinct initial positions");
  assert.ok(initial.mastTransforms.every(value=>value&&value.startsWith("translate(")),"Overhead masts are positioned before the first animation frame");
  assert.ok(initial.section.height>=120,"Train section occupies visible layout space");
  assert.equal(initial.initialWheelTransform,null,"Train waits until its scene enters the active viewport");

  await page.evaluate(()=>{
    document.documentElement.style.scrollBehavior="auto";
    const section=document.getElementById("work");
    window.scrollTo(0,Math.round(window.scrollY+section.getBoundingClientRect().top+12));
  });
  await page.waitForTimeout(2200);
  const after=await page.evaluate(()=>{
    const train=document.getElementById("train"),wheel=train.querySelector(".w");
    return {
      scrollY:window.scrollY,
      wheelTransform:wheel?.getAttribute("transform"),
      hillsTransform:document.getElementById("hills")?.getAttribute("patternTransform"),
      ltsTransform:document.getElementById("lts")?.getAttribute("patternTransform"),
      trainRect:(()=>{const r=train.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}})(),
      pageHeight:document.documentElement.scrollHeight,
      maxScroll:document.documentElement.scrollHeight-innerHeight
    };
  });
  assert.ok(after.scrollY>0,"Test scrolled downward into the train section");
  assert.ok(after.maxScroll>0,"Work page provides a real scroll range without an artificial long runway");
  assert.ok(after.trainRect.width>1000&&after.trainRect.height>80,"Train artwork remains geometrically present after scrolling");
  assert.ok(after.trainRect.top<900&&after.trainRect.bottom>0&&after.trainRect.left>=0&&after.trainRect.right<=1440,"The complete train fits inside the desktop viewport after scrolling: "+JSON.stringify(after.trainRect));
  assert.ok(after.wheelTransform&&after.wheelTransform!==initial.initialWheelTransform,"Train wheel animation starts after downward scroll: "+JSON.stringify(after));
  assert.ok(after.hillsTransform&&after.hillsTransform!==initial.initialPatternTransform,"Railway scenery begins moving after downward scroll: "+JSON.stringify(after));
  const wheelDegrees=Number(after.wheelTransform.split("rotate(")[1].replace(")",""));
  const sceneryOffset=Number(after.hillsTransform.slice(10,-1));
  assert.ok(Math.abs(wheelDegrees)>90,"Train gains visible wheel rotation immediately after scroll: "+JSON.stringify({wheelDegrees,after}));
  assert.ok(sceneryOffset>0.5,"Scenery displacement is visibly nonzero during initial acceleration: "+JSON.stringify({sceneryOffset,after}));
  assert.match(html,/const speedKmh=TOP_SPEED_KMH\*progress;/,"Train uses a constant linear acceleration ramp");
  assert.deepEqual(pageErrors,[],"No uncaught browser JavaScript errors");
  await page.screenshot({path:resolve(artifacts,"train-visible-desktop.png"),fullPage:false});
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(300);
  const mobile=await page.evaluate(()=>{
    const r=document.getElementById("s").getBoundingClientRect(),b=document.getElementById("train").getBBox(),scroll=document.querySelector(".train-showcase .scroll");
    return {svgWidth:r.width,svgHeight:r.height,vehicles:document.querySelectorAll("#train > .v").length,trainWidth:b.width,trainHeight:b.height,scrollWidth:scroll.scrollWidth,clientWidth:scroll.clientWidth};
  });
  assert.ok(mobile.svgWidth>=1100&&mobile.svgHeight>0,"Mobile SVG retains a readable horizontal canvas");
  assert.ok(mobile.scrollWidth>mobile.clientWidth,"Mobile users can horizontally inspect the full train");
  assert.equal(mobile.vehicles,4,"All train vehicles remain present on mobile");
  await page.screenshot({path:resolve(artifacts,"train-visible-mobile.png"),fullPage:false});
  const deepLinkPage=await browser.newPage({viewport:{width:1440,height:900}});
const deepLinkErrors=[];
deepLinkPage.on("pageerror",e=>deepLinkErrors.push(String(e)));
await deepLinkPage.goto(baseUrl+"#work",{waitUntil:"domcontentloaded",timeout:45000});
await deepLinkPage.waitForFunction(()=>{
  const value=document.querySelector("#train .w")?.getAttribute("transform")||"";
  const match=value.match(/rotate\(([-\d.]+)/);
  return match&&Math.abs(Number(match[1]))>.1;
},{timeout:15000});
await deepLinkPage.waitForTimeout(300);
const deepLink=await deepLinkPage.evaluate(()=>({
  scrollY:window.scrollY,
  wheel:document.querySelector("#train .w")?.getAttribute("transform"),
  scenery:document.getElementById("hills")?.getAttribute("patternTransform")
}));
assert.ok(deepLink.scrollY>0,"Direct #work navigation restores the train section in view");
assert.ok(deepLink.wheel&&Math.abs(Number(deepLink.wheel.match(/rotate\(([-\d.]+)/)?.[1]||0))>.1,"Train wheels rotate after direct #work navigation");
assert.deepEqual(deepLinkErrors,[],"Deep-link load has no uncaught browser errors");
await deepLinkPage.close();

const effectState=await page.evaluate(()=>({
  blur:document.getElementById("mbv")?.getAttribute("stdDeviation"),
  bodyTransforms:[...document.querySelectorAll("#train > .v > .bd")].map(g=>g.getAttribute("transform")),
  pantograph:document.querySelector("#p1 .up")?.getAttribute("d"),
  sparks:document.getElementById("sk")?.childElementCount
}));
assert.ok(effectState.blur&&effectState.blur!=="0 0","Motion blur responds to train speed");
assert.ok(effectState.bodyTransforms.some(value=>value!=="translate(0 0) rotate(0 220 -25)"),"Coach suspension movement remains active");
assert.ok(effectState.pantograph&&effectState.pantograph!=="","Pantograph animation remains active");
assert.deepEqual(pageErrors,[],"No uncaught browser JavaScript errors");
await page.screenshot({path:resolve(artifacts,"train-visible-desktop.png"),fullPage:false});
await page.setViewportSize({width:390,height:844});
await page.waitForTimeout(300);
const mobile=await page.evaluate(()=>{
  const r=document.getElementById("s").getBoundingClientRect(),b=document.getElementById("train").getBBox(),scroll=document.querySelector(".train-showcase .scroll");
  return {svgWidth:r.width,svgHeight:r.height,vehicles:document.querySelectorAll("#train > .v").length,trainWidth:b.width,trainHeight:b.height,scrollWidth:scroll.scrollWidth,clientWidth:scroll.clientWidth};
});
assert.ok(mobile.svgWidth>=1100&&mobile.svgHeight>0,"Mobile SVG retains a readable horizontal canvas");
assert.ok(mobile.scrollWidth>mobile.clientWidth,"Mobile users can horizontally inspect the full train");
assert.equal(mobile.vehicles,4,"All train vehicles remain present on mobile");
await page.screenshot({path:resolve(artifacts,"train-visible-mobile.png"),fullPage:false});
const deepLinkPage=await browser.newPage({viewport:{width:1440,height:900}});
const deepLinkErrors=[];
deepLinkPage.on("pageerror",e=>deepLinkErrors.push(String(e)));
await deepLinkPage.goto(baseUrl+"#work",{waitUntil:"domcontentloaded",timeout:45000});
await deepLinkPage.waitForFunction(()=>{
  const value=document.querySelector("#train .w")?.getAttribute("transform")||"";
  const match=value.match(/rotate\(([-\d.]+)/);
  return match&&Math.abs(Number(match[1]))>.1;
},{timeout:15000});
await deepLinkPage.waitForTimeout(300);
const deepLink=await deepLinkPage.evaluate(()=>({
  scrollY:window.scrollY,
  wheel:document.querySelector("#train .w")?.getAttribute("transform"),
  scenery:document.getElementById("hills")?.getAttribute("patternTransform")
}));
assert.ok(deepLink.scrollY>0,"Direct #work navigation restores the train section in view");
assert.ok(deepLink.wheel&&Math.abs(Number(deepLink.wheel.match(/rotate\(([-\d.]+)/)?.[1]||0))>.1,"Train wheels rotate after direct #work navigation");
assert.deepEqual(deepLinkErrors,[],"Deep-link load has no uncaught browser errors");
await deepLinkPage.close();
console.log(JSON.stringify({result:"passed",browser:await browser.version(),initial,after,effectState,mobile,deepLink,pageErrors},null,2));
} finally {
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
