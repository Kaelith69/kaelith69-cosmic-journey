import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const artifacts = resolve(root, "artifacts");
await mkdir(artifacts, { recursive: true });
const html = await readFile(resolve(root, "work.html"), "utf8");
const [indexHtml, aboutHtml, contactHtml, navigationScript] = await Promise.all([
  readFile(resolve(root, "index.html"), "utf8"),
  readFile(resolve(root, "about.html"), "utf8"),
  readFile(resolve(root, "contact.html"), "utf8"),
  readFile(resolve(root, "assets/js/nav-indicator.js"), "utf8")
]);
for (const [pageName, source] of [["index.html", indexHtml], ["about.html", aboutHtml], ["contact.html", contactHtml]]) {
  assert.match(source, /<script src="assets\/js\/nav-indicator\.js\?v=20261206-text-active-v1"><\/script>/, pageName + " loads the shared navigation controller");
  assert.doesNotMatch(source, /Liquid Glass navigation indicator/, pageName + " no longer embeds a duplicate navigation controller");
}
assert.match(navigationScript, /data-nav-tab/, "Shared navigation controller binds the page tabs");
assert.doesNotMatch(navigationScript, /nav__pill/, "The active navigation state uses text colour rather than a separate pill surface");
new Function(navigationScript);

assert.match(html, /<svg id="s" viewBox="-190 -230 17100 264"/, "Uploaded multi livery train canvas is installed");
assert.match(html, /<g id="train"><\/g>/, "Train drawing target exists");
assert.match(html, /<g id="train-motion">[\s\S]*?<path id="headlight-beam"/, "Headlight, train and effects share a moving parent");
assert.match(html, /const trainBounds = \$\('train'\)\.getBBox\(\)/, "Full train bounds are measured for offscreen loop boundaries");
assert.match(html, /function updateTrainPosition\(\)[\s\S]*?positiveModulo\(trainDistanceOrigin \+ G, trainLoop\.cycleDistance\)/, "Train loop phase is driven by accumulated travel distance");
assert.match(html, /phase <= trainLoop\.travelDistance[\s\S]*?trainLoop\.exitOffset/, "Train remains offscreen after the rear clears before it respawns");
assert.match(html, /function measureTrainLoop\(preservePosition = false\)/, "Viewport changes preserve the current train position");
assert.match(html, /const sparkPool=Array\.from\(\{length:MAX_SPARKS\}/, "Spark particles are allocated once and reused");
assert.doesNotMatch(html, /sparks=sparks\.filter|sparks\.push|s\.c\.remove\(\)/, "Spark updates do not allocate arrays or mutate the SVG DOM every frame");
assert.match(html, /for\(let i=firstVisibleWheel;i<ws\.length&&ws\[i\]\.trainX<=localVisibleRight\+WHEEL_CULL_MARGIN;i\+\+\)/, "Wheel updates are culled to the visible spatial range");
assert.match(html, /for\(let i=firstVisibleVehicle;i<vs\.length&&vs\[i\]\.x<=localVisibleRight;i\+\+\)/, "Coach suspension updates are culled to the visible spatial range");
assert.match(html, /function lowerBound\(items, target, key\)/, "Sorted train elements use logarithmic range lookup");
assert.match(html, /ws\[i\]\.trainX<=localVisibleRight\+WHEEL_CULL_MARGIN/, "Offscreen wheel transforms are skipped");
assert.match(html, /trainMarkup\.join\(''\)/, "Train markup is joined once rather than repeatedly concatenated");
assert.match(html, /roundedRectPath\(/, "Repeated coach windows are grouped into compound paths");
assert.match(html, /const UNIFIED_CONSIST = \[\s*\{/, "Uploaded multi livery coach configuration is installed");
assert.equal((html.match(/train: '/g) || []).length, 36, "All 36 uploaded coach configurations are retained");
assert.match(html, /const ACCELERATION_SECONDS=72,TOP_SPEED_KMH=250/, "72 second acceleration to 250 km/h is retained");
assert.match(html, /window\.addEventListener\('scroll',startWhenVisible/, "Viewport based startup listener is registered");
assert.match(html, /window\.addEventListener\('pageshow',startWhenVisible/, "Restored page positions are checked");
const trainSectionStart = html.indexOf('<section class="melody train-showcase"');
const trainSectionEnd = html.indexOf('<script src="assets/js/repo-gallery.js', trainSectionStart);
assert.ok(trainSectionStart >= 0 && trainSectionEnd > trainSectionStart, "Train showcase section boundaries are present");
const trainSection = html.slice(trainSectionStart, trainSectionEnd);
assert.match(trainSection, /trainMotionPreference=window\.matchMedia\('\(prefers-reduced-motion: reduce\)'\)/,
  "Train animation reads the system reduced motion preference");
assert.match(trainSection, /if\(started\|\|\(trainMotionPreference\.matches&&userPaused\)\)return/,
  "Train animation does not start when reduced motion is requested");
assert.match(trainSection, /handleMotionPreference/,
  "Train animation handles motion preference changes");
assert.match(trainSection, /trainMotionPreference\.addEventListener/,
  "Modern media query change listeners are supported");
assert.match(trainSection, /trainMotionPreference\.addListener/,
  "Legacy media query change listeners are supported");
assert.match(html, /mastLayer\.setAttribute\('transform'/, "Overhead mast array moves through one parent transform");
assert.doesNotMatch(html, /filter="url\(#mb\)"|id="mbv"/, "The oversized track layer has no per frame Gaussian blur filter");
assert.doesNotMatch(html, /trainTwinkle|class="st"|animation-delay:/, "The 650 starfield points are static rather than independent CSS animations");
assert.match(html, /trainScroller\.addEventListener\('scroll'/, "Horizontal viewport changes remeasure the train loop without resetting its position");
assert.match(html, /function updateSceneVisibility\(\)/, "The train animation checks its section against the viewport");
assert.match(html, /window\.addEventListener\('scroll',updateSceneVisibility/, "Train animation pauses and resumes on scroll");
assert.match(html, /window\.addEventListener\('resize',updateSceneVisibility/, "Train animation recalculates visibility after resize");
assert.doesNotMatch(html, /pantographJitter|S\.style\.setProperty\('--sp'|S\.style\.setProperty\('--bl'/, "Unnecessary high frequency shake and inherited style invalidations are removed");
assert.doesNotMatch(html, /id="repo-wagons"|id="locomotive-svg"/, "Obsolete 85 repository coach implementation is not mixed into the reference train");
assert.match(html, /const pantographParts = group => \(\{/, "Pantograph SVG nodes are cached once during initialization");
assert.match(html, /const P1 = pantographParts\(\$\('p1'\)\), P2 = pantographParts\(\$\('p2'\)\);/, "Both pantographs reuse their cached part references");
const panBody = html.match(/function pan\(parts, e, j\) \{([\s\S]*?)\n  \}/)?.[1] ?? "";
assert.ok(panBody && !/querySelector/.test(panBody), "Pantograph frame updates perform no repeated DOM selector lookups");
assert.match(html, /period=Number\(element\.getAttribute\('width'\)\)/, "Parallax pattern periods are measured once from their SVG definitions");
assert.match(html, /positiveModulo\(G\*pattern\.factor,pattern\.period\)/, "Parallax translations are wrapped to each pattern's repeating tile width");
assert.match(navigationScript, /requestAnimationFrame/, "Shared navigation controller retains its frame driven measurement loop");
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
const browser = await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-timer-throttling","--disable-renderer-backgrounding","--disable-backgrounding-occluded-windows"],...(process.env.PLAYWRIGHT_BROWSER_CHANNEL?{channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL}:{})});
const page = await browser.newPage({viewport:{width:1440,height:900}});
const pageErrors=[];
const baseUrl="http://127.0.0.1:"+server.address().port+"/work.html";
page.on("pageerror",e=>pageErrors.push(String(e)));
// Keep the Work hero expanded while this test isolates train scrolling and motion.
await page.emulateMedia({reducedMotion:"no-preference"});
await page.addInitScript(()=>{
  let enabled=false,last=null,writes=0,wheelWrites=0,coachWrites=0,otherWrites=0;
  const intervals=[],longTasks=[];
  const nativeSetAttribute=Element.prototype.setAttribute;
  Element.prototype.setAttribute=function(name,value){
    if(enabled){
      writes++;
      if(name==="transform"&&this.classList?.contains("w"))wheelWrites++;
      else if(name==="transform"&&this.classList?.contains("bd"))coachWrites++;
      else otherWrites++;
      if(this.id==="train-motion"&&name==="transform"){
        const timestamp=performance.now();
        if(last!==null)intervals.push(timestamp-last);
        last=timestamp;
      }
    }
    return nativeSetAttribute.call(this,name,value);
  };
  try{
    new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(entry=>entry.duration)))
      .observe({type:"longtask",buffered:true});
  }catch{}
  window.__frameDiagnostics={
    begin(){enabled=true;last=null;writes=0;wheelWrites=0;coachWrites=0;otherWrites=0;intervals.length=0;longTasks.length=0;},
    read(){
      const sorted=[...intervals].sort((a,b)=>a-b);
      const percentile=p=>sorted.length?sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]:0;
      return {frames:intervals.length,meanMs:intervals.length?intervals.reduce((a,b)=>a+b,0)/intervals.length:0,p50Ms:percentile(.5),p95Ms:percentile(.95),maxMs:sorted.at(-1)||0,over16_7ms:intervals.filter(x=>x>16.7).length,over20ms:intervals.filter(x=>x>20).length,over33ms:intervals.filter(x=>x>33).length,attributeWrites:writes,writesPerFrame:intervals.length?writes/intervals.length:0,wheelWrites,wheelWritesPerFrame:intervals.length?wheelWrites/intervals.length:0,coachWrites,coachWritesPerFrame:intervals.length?coachWrites/intervals.length:0,otherWrites,otherWritesPerFrame:intervals.length?otherWrites/intervals.length:0,longTasksMs:longTasks};
    }
  };
});
try {
  await page.goto(baseUrl,{waitUntil:"domcontentloaded",timeout:45000});
  await page.waitForFunction(()=>document.querySelectorAll("#train > .v").length===37,{timeout:15000});
  await page.waitForFunction(()=>document.querySelector("#work-intro")?.dataset.workIntroState==="collapsed",{timeout:8000});
  await page.waitForFunction(()=>{const intro=document.querySelector("#work-intro"),heading=intro?.querySelector("h1");return intro&&intro.getBoundingClientRect().height<1&&(!heading||Number(getComputedStyle(heading).opacity)<.01);},{timeout:6000});
  const initial=await page.evaluate(()=>{
    const svg=document.getElementById("s"),train=document.getElementById("train"),section=document.getElementById("work");
    const rect=svg.getBoundingClientRect(),box=train.getBBox(),mastElements=[...document.querySelectorAll("#masts > use")];
    const mastPositions=mastElements.map(mast=>Number(mast.getAttribute("x")));
    const starPath=document.querySelector("#stars path")?.getAttribute("d")||"";
    return {
      svg:{width:rect.width,height:rect.height,display:getComputedStyle(svg).display,visibility:getComputedStyle(svg).visibility,opacity:getComputedStyle(svg).opacity},
      train:{vehicles:train.querySelectorAll(":scope > .v").length,coachBodies:train.querySelectorAll(":scope > .v > .bd").length,wheels:train.querySelectorAll(".w").length,bbox:{x:box.x,y:box.y,width:box.width,height:box.height}},
      section:{top:section.getBoundingClientRect().top,bottom:section.getBoundingClientRect().bottom,height:section.getBoundingClientRect().height},
      initialWheelTransform:train.querySelector(".w")?.getAttribute("transform"),
      initialMotionTransform:document.getElementById("train-motion")?.getAttribute("transform"),
      headlightSharesMotionParent:document.getElementById("headlight-beam")?.parentElement?.id==="train-motion",
      sparksShareMotionParent:document.getElementById("sk")?.parentElement?.id==="train-motion",
      initialPatternTransform:document.getElementById("hills")?.getAttribute("patternTransform"),
      mastPositions,
      mastInstancesUseSharedSymbol:mastElements.every(mast=>mast.getAttribute("href")==="#ohe-mast-symbol"),
      sharedMastGeometryNodes:document.getElementById("ohe-mast-symbol")?.querySelectorAll("*").length,
      starSubpaths:(starPath.match(/M/g)||[]).length,
      mastLayerTransform:document.getElementById("masts")?.getAttribute("transform"),
      sparkPoolSize:document.getElementById("sk")?.childElementCount,
      domNodes:document.getElementsByTagName("*").length,
      svgNodes:document.getElementById("s")?.querySelectorAll("*").length,
      trainNodes:train.querySelectorAll("*").length,
      mastNodes:document.getElementById("masts")?.querySelectorAll("*").length,
      starNodes:document.getElementById("stars")?.childElementCount
    };
  });
  assert.ok(initial.svg.width>=8800&&initial.svg.height>0,"Train SVG keeps its wide horizontally scrollable canvas: "+JSON.stringify(initial));
  assert.notEqual(initial.svg.display,"none","Train SVG is not display:none");
  assert.notEqual(initial.svg.visibility,"hidden","Train SVG is not visibility:hidden");
  assert.equal(initial.train.vehicles,37,"Locomotive and all 36 uploaded coaches are generated");
  assert.equal(initial.train.coachBodies,37,"All 37 vehicle bodies exist");
  assert.equal(initial.train.wheels,150,"All locomotive and coach wheel groups exist");
  assert.ok(initial.train.bbox.width>16000&&initial.train.bbox.height>80,"Full 36 coach train has a substantial nonempty SVG bounding box");
  assert.ok(initial.train.bbox.x>=-190&&initial.train.bbox.x+initial.train.bbox.width<=16910,"The complete train fits within its uploaded SVG viewBox");
  assert.equal(initial.mastPositions.length,22,"All 22 overhead masts use shared symbol instances");
  assert.equal(new Set(initial.mastPositions).size,22,"Overhead mast instances have distinct positions");
  assert.ok(initial.mastPositions.every(Number.isFinite),"All overhead mast instance coordinates are valid");
  assert.equal(initial.mastInstancesUseSharedSymbol,true,"All mast instances reference the same SVG definition");
  assert.ok(initial.sharedMastGeometryNodes>0&&initial.sharedMastGeometryNodes<30,"OHE path geometry is defined once rather than repeated 22 times");
  assert.equal(initial.mastNodes,22,"Shared mast instances use only 22 live scene nodes");
  assert.equal(initial.starNodes,1,"The 650 stars share one compound SVG path");
  assert.equal(initial.starSubpaths,650,"The compound path preserves all 650 star positions");
  assert.ok(initial.domNodes<5000,"The Work page remains below 5,000 total DOM nodes including 36 portfolio previews: "+initial.domNodes);
  assert.equal(initial.trainNodes<3100,true,"Compound coach artwork reduces train DOM nodes below 3,100: "+initial.trainNodes);
  assert.equal(initial.mastLayerTransform,"translate(-80.0 0)","All overhead masts share one initial parent offset");
  assert.equal(initial.sparkPoolSize,12,"Twelve reusable spark elements are allocated once at initialization");
  assert.ok(initial.section.height>=120,"Train section occupies visible layout space");
  assert.equal(initial.initialWheelTransform,null,"Train waits until its scene enters the active viewport");
  assert.equal(initial.initialMotionTransform,null,"Train motion waits until the scene enters the active viewport");
  assert.equal(initial.headlightSharesMotionParent,true,"Headlight remains attached to the moving locomotive");
  assert.equal(initial.sparksShareMotionParent,true,"Pantograph sparks remain attached to the moving locomotive");

  await page.evaluate(()=>{
    document.documentElement.style.scrollBehavior="auto";
    document.body.style.paddingBottom="1200px";
    const section=document.getElementById("work");
    const target=window.scrollY+section.getBoundingClientRect().top;
    window.scrollTo({top:Math.max(0,Math.round(target)),behavior:"instant"});
  });
  await page.waitForFunction(()=>{
    const rect=document.getElementById("work").getBoundingClientRect();
    return rect.top<window.innerHeight*.88&&rect.bottom>window.innerHeight*.16;
  },{timeout:2000});
  await page.waitForTimeout(150);
  const frameProbeContext=await page.evaluate(()=>{const r=document.getElementById("work").getBoundingClientRect();return {hidden:document.hidden,visibility:document.visibilityState,reducedMotion:matchMedia("(prefers-reduced-motion: reduce)").matches,scrollY,sectionTop:r.top,sectionBottom:r.bottom,sectionHeight:r.height,trainTransform:document.getElementById("train-motion")?.getAttribute("transform")};});
  console.log("FRAME PROBE CONTEXT",JSON.stringify(frameProbeContext));
  await page.bringToFront();
  const rafProbe=await page.evaluate(()=>new Promise(resolve=>{
    let frames=0;const start=performance.now();
    const tick=now=>{frames++;if(now-start>=500)resolve({frames,elapsedMs:now-start,meanMs:(now-start)/frames});else requestAnimationFrame(tick);};
    requestAnimationFrame(tick);
  }));
  console.log("RAW RAF PROBE",JSON.stringify(rafProbe));
  await page.evaluate(()=>window.__frameDiagnostics.begin());
  await page.waitForTimeout(2100);
  const frameDiagnostics=await page.evaluate(()=>window.__frameDiagnostics.read());
  const expectedFrames=rafProbe.frames*(2100/rafProbe.elapsedMs);
  assert.ok(frameDiagnostics.frames>=Math.max(3,Math.floor(expectedFrames*.6)),"Train updates remain proportional to the browser's measured frame cadence: "+JSON.stringify({rafProbe,frameDiagnostics,expectedFrames}));
  assert.ok(frameDiagnostics.meanMs<=Math.max(600,rafProbe.meanMs*1.75),"Train updates do not fall materially behind the browser's own frame cadence: "+JSON.stringify({rafProbe,frameDiagnostics}));
  assert.ok(frameDiagnostics.meanMs>0&&frameDiagnostics.maxMs>0,"Frame cadence measurements are valid");
  assert.ok(frameDiagnostics.writesPerFrame<120,"Viewport culling cuts total SVG attribute writes per frame: "+JSON.stringify(frameDiagnostics));
  assert.ok(frameDiagnostics.wheelWritesPerFrame<60,"Offscreen wheels are not transformed every frame: "+JSON.stringify(frameDiagnostics));
  assert.ok(frameDiagnostics.coachWritesPerFrame<12,"Offscreen coach bodies are not transformed every frame: "+JSON.stringify(frameDiagnostics));
  const motionToggle=page.locator("#train-motion-toggle");
  await motionToggle.click();
  assert.equal(await motionToggle.getAttribute("aria-pressed"),"true","Pause control exposes its pressed state");
  const pausedTrainTransform=await page.locator("#train-motion").getAttribute("transform");
  await page.waitForTimeout(250);
  assert.equal(await page.locator("#train-motion").getAttribute("transform"),pausedTrainTransform,"Manual pause freezes the complete train");
  await motionToggle.click();
  assert.equal(await motionToggle.getAttribute("aria-pressed"),"false","Resume control clears its pressed state");
  await page.waitForFunction(previous=>document.getElementById("train-motion")?.getAttribute("transform")!==previous,pausedTrainTransform,{timeout:3000});
  const after=await page.evaluate(()=>{
    const train=document.getElementById("train"),wheel=train.querySelector(".w");
    return {
      scrollY:window.scrollY,
      wheelTransform:wheel?.getAttribute("transform"),
      trainMotionTransform:document.getElementById("train-motion")?.getAttribute("transform"),
      hillsTransform:document.getElementById("hills")?.getAttribute("patternTransform"),
      ltsTransform:document.getElementById("lts")?.getAttribute("patternTransform"),
      trainRect:(()=>{const r=document.getElementById("s").getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}})(),
      pageHeight:document.documentElement.scrollHeight,
      maxScroll:document.documentElement.scrollHeight-innerHeight
    };
  });
  assert.ok(after.scrollY>0,"Test scrolled downward into the train section");
  assert.ok(after.maxScroll>0,"Work page provides a real scroll range without an artificial long runway");
  assert.ok(after.trainRect.width>8000&&after.trainRect.height>100,"Train SVG remains geometrically present after scrolling: "+JSON.stringify(after.trainRect));
  assert.ok(after.trainRect.top<900&&after.trainRect.bottom>0,"Train remains vertically visible after scrolling: "+JSON.stringify(after.trainRect));
  assert.ok(after.wheelTransform&&after.wheelTransform!==initial.initialWheelTransform,"Train wheel animation starts after downward scroll: "+JSON.stringify(after));
  const trainOffset=Number(after.trainMotionTransform?.match(/translate\(([-\d.]+)/)?.[1]);
  assert.ok(Number.isFinite(trainOffset)&&trainOffset < -1,"The entire train translates forward, not just its wheels and scenery: "+JSON.stringify(after));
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
    return {svgWidth:r.width,svgHeight:r.height,vehicles:document.querySelectorAll("#train > .v").length,trainWidth:b.width,trainHeight:b.height,scrollWidth:scroll.scrollWidth,clientWidth:scroll.clientWidth,trainMotion:document.getElementById("train-motion")?.getAttribute("transform")};
  });
  assert.ok(mobile.svgWidth>=8800&&mobile.svgHeight>0,"Mobile SVG retains the uploaded horizontal canvas");
  assert.ok(mobile.scrollWidth>mobile.clientWidth,"Mobile users can horizontally inspect the full train");
  assert.equal(mobile.vehicles,37,"All train vehicles remain present on mobile");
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

/* Deterministic clock test: the full consist must clear the viewport, remain
   hidden during the gap, then reappear from the right instead of teleporting
   through the visible area. */
const loopPage=await browser.newPage({viewport:{width:1440,height:900}});
const loopErrors=[];
loopPage.on("pageerror",e=>loopErrors.push(String(e)));
await loopPage.addInitScript(()=>{
  let now=0;
  let callbacks=[];
  Object.defineProperty(performance,"now",{configurable:true,value:()=>now});
  window.requestAnimationFrame=callback=>{callbacks.push(callback);return callbacks.length;};
  window.cancelAnimationFrame=()=>{};
  window.__advanceTrainClock=next=>{
    now=next;
    const pending=callbacks.splice(0,callbacks.length);
    pending.forEach(callback=>callback(now));
  };
});
await loopPage.goto(baseUrl,{waitUntil:"domcontentloaded",timeout:45000});
await loopPage.waitForFunction(()=>document.querySelectorAll("#train > .v").length===37,{timeout:15000});
await loopPage.evaluate(()=>{
  document.documentElement.style.scrollBehavior="auto";
  const section=document.getElementById("work");
  window.scrollTo(0,Math.round(window.scrollY+section.getBoundingClientRect().top+12));
  window.dispatchEvent(new Event("scroll"));
  window.__advanceTrainClock(1);
});
const beforeScrollOffset=await loopPage.evaluate(()=>Number(document.getElementById("train-motion").getAttribute("transform").match(/translate\(([-\d.]+)/)[1]));
const afterHorizontalScroll=await loopPage.evaluate(()=>{
  const scroller=document.querySelector(".train-showcase .scroll");
  scroller.scrollLeft=240;
  scroller.dispatchEvent(new Event("scroll"));
  window.__advanceTrainClock(1);
  return Number(document.getElementById("train-motion").getAttribute("transform").match(/translate\(([-\d.]+)/)[1]);
});
assert.ok(Math.abs(afterHorizontalScroll-beforeScrollOffset)<.02,"Horizontal scrolling preserves the train's current position without a jump: "+JSON.stringify({beforeScrollOffset,afterHorizontalScroll}));
const beforeResizeOffset=afterHorizontalScroll;
await loopPage.setViewportSize({width:1280,height:900});
const afterResizeOffset=await loopPage.evaluate(()=>{
  window.dispatchEvent(new Event("resize"));
  window.__advanceTrainClock(1);
  return Number(document.getElementById("train-motion").getAttribute("transform").match(/translate\(([-\d.]+)/)[1]);
});
assert.ok(Math.abs(afterResizeOffset-beforeResizeOffset)<.02,"Resizing preserves the train's current position without a jump: "+JSON.stringify({beforeResizeOffset,afterResizeOffset}));
const loopTiming=await loopPage.evaluate(()=>{
  const svg=document.getElementById("s"),train=document.getElementById("train"),scroll=document.querySelector(".train-showcase .scroll");
  const box=train.getBBox(),scale=Math.abs(svg.getScreenCTM().a),viewBox=svg.viewBox.baseVal;
  const visibleLeft=viewBox.x+scroll.scrollLeft/scale,visibleRight=visibleLeft+scroll.clientWidth/scale;
  const startOffset=visibleRight-box.x;
  const exitOffset=visibleLeft-box.x-box.width-40;
  const travelDistance=startOffset-exitOffset;
  const gapDistance=Math.max(650,Math.min(1400,(scroll.clientWidth/scale)*.22));
  const secondsForDistance=distance=>Math.sqrt(distance*2*72*3.6/(15*250));
  const exitDistance=travelDistance+gapDistance*.5-startOffset;
  const reentryDistance=exitDistance+gapDistance*.5+120;
  return {exitMs:secondsForDistance(exitDistance)*1000,reentryMs:secondsForDistance(reentryDistance)*1000};
});
await loopPage.evaluate(time=>window.__advanceTrainClock(time),loopTiming.exitMs);
const exitedLoop=await loopPage.evaluate(()=>{
  const svg=document.getElementById("s"),train=document.getElementById("train"),scroll=document.querySelector(".train-showcase .scroll");
  const box=train.getBBox(),scale=Math.abs(svg.getScreenCTM().a),viewBox=svg.viewBox.baseVal;
  const visibleLeft=viewBox.x+scroll.scrollLeft/scale;
  const offset=Number(document.getElementById("train-motion").getAttribute("transform").match(/translate\(([-\d.]+)/)[1]);
  return {offset,trainRight:offset+box.x+box.width,visibleLeft};
});
assert.ok(exitedLoop.trainRight<exitedLoop.visibleLeft,"The last coach fully clears the viewport before the loop restarts: "+JSON.stringify(exitedLoop));
await loopPage.evaluate(time=>window.__advanceTrainClock(time),loopTiming.reentryMs);
const reenteredLoop=await loopPage.evaluate(()=>{
  const svg=document.getElementById("s"),train=document.getElementById("train"),scroll=document.querySelector(".train-showcase .scroll");
  const box=train.getBBox(),scale=Math.abs(svg.getScreenCTM().a),viewBox=svg.viewBox.baseVal;
  const visibleLeft=viewBox.x+scroll.scrollLeft/scale,visibleRight=visibleLeft+scroll.clientWidth/scale;
  const offset=Number(document.getElementById("train-motion").getAttribute("transform").match(/translate\(([-\d.]+)/)[1]);
  return {offset,trainLeft:offset+box.x,visibleLeft,visibleRight};
});
assert.ok(reenteredLoop.trainLeft>reenteredLoop.visibleLeft&&reenteredLoop.trainLeft<reenteredLoop.visibleRight,"The locomotive re-enters from the right after the consist has completely exited: "+JSON.stringify(reenteredLoop));
await loopPage.evaluate(time=>window.__advanceTrainClock(time),loopTiming.reentryMs+1000);
const loopContinues=await loopPage.evaluate(()=>Number(document.getElementById("train-motion").getAttribute("transform").match(/translate\(([-\d.]+)/)[1]));
assert.ok(loopContinues<reenteredLoop.offset,"The restarted train continues moving forward rather than staying frozen: "+JSON.stringify({reenteredLoop,loopContinues}));
/* Advance in small steps through the complete consist. Every offscreen coach
   and wheel must receive its current transform when its position enters view. */
const lastCoachMotion=await loopPage.evaluate(async start=>{
  for(let time=start;time<=start+26000;time+=250)window.__advanceTrainClock(time);
  const lastCoach=document.querySelector("#train > .v:last-child");
  return {
    bodyTransform:lastCoach.querySelector(".bd")?.getAttribute("transform"),
    wheelTransforms:[...lastCoach.querySelectorAll(".w")].map(wheel=>wheel.getAttribute("transform"))
  };
},loopTiming.reentryMs+1000);
assert.ok(lastCoachMotion.bodyTransform,"The final coach receives suspension updates when it reaches the viewport");
assert.equal(lastCoachMotion.wheelTransforms.length,4,"Final coach retains all four wheel groups");
assert.ok(lastCoachMotion.wheelTransforms.every(Boolean),"Final coach wheel transforms are populated when it passes the viewport");
const longRunPatternOffsets=await loopPage.evaluate(()=>{
  window.__advanceTrainClock(7*24*60*60*1000);
  return ["hills","lts","tr","bl","sl","jt"].map(id=>{
    const pattern=document.getElementById(id);
    const match=pattern?.getAttribute("patternTransform")?.match(/translate\(([-\d.]+)/);
    return {id,period:Number(pattern?.getAttribute("width")),offset:Number(match?.[1])};
  });
});
assert.equal(longRunPatternOffsets.length,6,"All six parallax layers remain active after extended runtime");
assert.ok(longRunPatternOffsets.every(({period,offset})=>Number.isFinite(period)&&period>0&&Number.isFinite(offset)&&offset>=0&&offset<period),"Parallax transform values remain finite and bounded after one simulated week: "+JSON.stringify(longRunPatternOffsets));
assert.deepEqual(loopErrors,[],"Loop cycle has no uncaught browser JavaScript errors");
await loopPage.close();

const effectState=await page.evaluate(()=>({
  trackFilterPresent:document.getElementById("mbv")!==null,
  bodyTransforms:[...document.querySelectorAll("#train > .v > .bd")].map(g=>g.getAttribute("transform")),
  pantograph:document.querySelector("#p1 .up")?.getAttribute("d"),
  sparks:document.getElementById("sk")?.childElementCount
}));
assert.equal(effectState.trackFilterPresent,false,"Expensive dynamic blur has been removed from the full width track textures");
assert.ok(effectState.bodyTransforms.some(value=>value!=="translate(0 0) rotate(0 220 -25)"),"Coach suspension movement remains active");
assert.ok(effectState.pantograph&&effectState.pantograph!=="","Pantograph animation remains active");
assert.deepEqual(pageErrors,[],"No uncaught browser JavaScript errors");
const trainSectionTop=await page.evaluate(()=>{
  const section=document.getElementById("work");
  document.body.style.paddingBottom="1200px";
  return window.scrollY+section.getBoundingClientRect().top;
});
await page.evaluate(top=>{
  const section=document.getElementById("work");
  window.scrollTo({top:top+section.offsetHeight+100,behavior:"instant"});
},trainSectionTop);
await page.waitForTimeout(200);
const pausedOffset=await page.evaluate(()=>document.getElementById("train-motion").getAttribute("transform"));
await page.waitForTimeout(500);
const stillPausedOffset=await page.evaluate(()=>document.getElementById("train-motion").getAttribute("transform"));
assert.equal(stillPausedOffset,pausedOffset,"Train requestAnimationFrame loop stops when the entire scene leaves the viewport");
await page.evaluate(top=>window.scrollTo({top:Math.max(0,top-window.innerHeight*.4),behavior:"instant"}),trainSectionTop);
await page.waitForTimeout(300);
const resumedOffset=await page.evaluate(()=>document.getElementById("train-motion").getAttribute("transform"));
assert.notEqual(resumedOffset,stillPausedOffset,"Train resumes smoothly when the scene returns to the viewport");

const reducedPage=await browser.newPage({viewport:{width:390,height:844}});
await reducedPage.emulateMedia({reducedMotion:"reduce"});
await reducedPage.goto(baseUrl,{waitUntil:"domcontentloaded",timeout:45000});
await reducedPage.waitForFunction(()=>document.querySelectorAll("#train > .v").length===37,{timeout:15000});
await reducedPage.evaluate(()=>{
  const section=document.getElementById("work");
  const target=window.scrollY+section.getBoundingClientRect().top-window.innerHeight*.4;
  window.scrollTo(0,Math.max(0,Math.round(target)));
});
await reducedPage.waitForTimeout(450);
const reducedMotionState=await reducedPage.evaluate(()=>({
  preference:matchMedia("(prefers-reduced-motion: reduce)").matches,
  transform:document.getElementById("train-motion")?.getAttribute("transform"),
  wheelTransform:document.querySelector("#train .w")?.getAttribute("transform")
}));
assert.equal(reducedMotionState.preference,true,"Reduced motion context is active");
assert.equal(await reducedPage.locator("#train-motion-toggle").getAttribute("aria-pressed"),"true","System reduced motion starts with the train paused");
assert.equal(await reducedPage.locator("#train-motion-toggle").textContent(),"Play train","Users can explicitly opt into motion when reduced motion is enabled");
assert.equal(await reducedPage.locator("#train-motion-toggle").isDisabled(),false,"The explicit play override remains available");
assert.equal(reducedMotionState.transform,null,"Train motion stays static when reduced motion is requested");
assert.equal(reducedMotionState.wheelTransform,null,"Train wheels remain static when reduced motion is requested");
await reducedPage.close();

const navigationSmoke=[];
for(const route of ["index.html","about.html","contact.html"]){
  const navPage=await browser.newPage({viewport:{width:1440,height:900}});
  const navErrors=[];
  navPage.on("pageerror",error=>navErrors.push(String(error)));
  await navPage.goto(new URL(route,baseUrl).href,{waitUntil:"domcontentloaded",timeout:45000});
  await navPage.waitForFunction(()=>document.querySelector(".nav__pill")?.hasAttribute("data-ready"),{timeout:10000});
  const navState=await navPage.evaluate(()=>{
    const pill=document.querySelector(".nav__pill");
    const rect=pill?.getBoundingClientRect();
    return {ready:pill?.hasAttribute("data-ready"),width:rect?.width,height:rect?.height};
  });
  assert.equal(navState.ready,true,route+" initializes the shared navigation indicator");
  assert.ok(navState.width>0&&navState.height>0,route+" renders a measurable navigation indicator");
  assert.deepEqual(navErrors,[],route+" loads without uncaught JavaScript errors");
  navigationSmoke.push({route,...navState});
  await navPage.close();
}

console.log(JSON.stringify({result:"passed",browser:await browser.version(),initial,after,frameDiagnostics,effectState,mobile,deepLink,pausedOffset,stillPausedOffset,resumedOffset,reducedMotionState,navigationSmoke,pageErrors},null,2));
} finally {
  await browser.close();
  await new Promise(resolveClose=>server.close(resolveClose));
}
