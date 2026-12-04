import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat, mkdir, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const root = process.cwd();
const artifacts = resolve(root, "artifacts");
await mkdir(artifacts, { recursive: true });
const html = await readFile(resolve(root, "work.html"), "utf8");
const sourceChecks = [];
const count = (pattern, value) => [...value.matchAll(pattern)].length;

const trainSvgMatch = html.match(/<svg id="repo-wagons"[\s\S]*?<\/svg>/);
const locomotiveMatch = html.match(/<svg id="locomotive-svg"[\s\S]*?<\/svg>/);
assert.ok(trainSvgMatch, "Passenger SVG exists");
assert.ok(locomotiveMatch, "Locomotive SVG exists");
const trainSvg = trainSvgMatch[0];

assert.equal(count(/class="repo-carriage-unit"/g, trainSvg), 85, "85 passenger coach groups");
assert.equal(count(/class="wheel-rot"/g, trainSvg), 340, "340 passenger wheel groups");
assert.equal(count(/href="#coach-bogie-art"/g, trainSvg), 170, "170 bogie symbol uses");
assert.equal(count(/class="repo-carriage-coupler"/g, trainSvg), 85, "85 couplings");
assert.equal(count(/<a href="https:\/\/github\.com\//g, trainSvg), 85, "85 repository links");

const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1])
  .filter(script => script.trim());
assert.equal(inlineScripts.length, 2, "The page retains its repository preview and train scripts");
const trainScript = inlineScripts.at(-1);

assert.match(html, /\.train-motion-layer\s*\{[^}]*will-change:\s*transform/s, "One shared parent owns the compositor layer");
assert.match(html, /\.runway\s*\{[^}]*height:\s*100svh/s, "Train runway is limited to one viewport");
assert.match(html, /\.stage\s*\{[^}]*position:\s*relative/s, "Train stage remains in normal document flow");
assert.doesNotMatch(html, /position:\s*sticky/, "No sticky stage creates a long scroll sequence");
assert.match(html, /\.train-rig\s*\{[^}]*position:\s*absolute/s, "The train artwork is nested in the moving parent");
assert.match(trainScript, /motionLayer\.appendChild\(trainRig\)/, "The complete train is nested in the animated parent");
assert.match(trainScript, /trainRig\.appendChild\(wheelOverlay\)/, "Passenger wheel overlays share the train parent");
assert.match(trainScript, /motionLayer\.animate\(/, "Train position is driven by native Web Animations API");
assert.match(trainScript, /trainEntranceObserver\.observe\(corridor\)/, "Train entrance waits for corridor visibility");
assert.match(trainScript, /threshold:\s*0\.99/, "Train cannot start when only a small part of the corridor is visible");
assert.match(trainScript, /trainStartOffset\s*=\s*-rigWidth\s*-\s*2/, "The locomotive begins fully beyond the left edge");
assert.match(trainScript, /trainEndOffset\s*=\s*corridorWidth \+ repoWagonsWidth \+ 2/, "The complete train clears the right edge before its loop resets");
assert.doesNotMatch(trainScript, /runway\.style\.height|syncRunwayLength|trainTravelDistance\s*\/\s*1\.5/, "Train animation does not generate artificial page height");
assert.match(trainScript, /AUTO_CRUISE_SPEED\s*=\s*552/, "Train speed is a single fixed value");
assert.match(trainScript, /easing:\s*'linear'/, "Train movement uses constant linear velocity");
assert.match(trainScript, /duration:\s*motionDurationMs/, "Motion duration derives from distance and fixed velocity");
assert.match(trainScript, /new IntersectionObserver/, "Passenger wheel activity is visibility driven");
assert.match(trainScript, /animation\.startTime\s*=\s*motionAnimation\.startTime/, "Wheel rotation shares the train timeline origin");
assert.doesNotMatch(trainScript, /addEventListener\(['"]scroll|pendingScrollDelta|lastScrollTime|currentCruiseVel|MAX_MANUAL_SCROLL_SPEED|SCROLL_IDLE_TIMEOUT_MS|getScrollProgress|getRunwayScrollPosition|updateKinematics|function loop\(now\)|requestAnimationFrame\(loop\)/,
  "Scroll driven and frame paced train movement code is completely removed");
assert.doesNotMatch(html, /\.train-locomotive-layer\s*\{[^}]*will-change:\s*transform|\.train-wagons-layer\s*\{[^}]*will-change:\s*transform|\.train-wheel-overlay\s*\{[^}]*will-change:\s*transform/s,
  "Child elements do not create competing train motion layers");
assert.doesNotMatch(trainSvg, /data-cx=|data-cy=/, "Unused passenger wheel centre metadata is absent");
assert.doesNotMatch(trainScript, /dataset\.cx|dataset\.cy|boundsLeft|boundsRight|repoSvgScale/, "Obsolete wheel and scroll geometry calculations are removed");
assert.match(html, /width:\s*min\(550px,\s*37vw\)/, "Desktop train retains the 50 percent scale");
assert.match(html, /width:min\(605px,42\.5vw\)/, "Mobile train retains the 50 percent scale");

for (const script of inlineScripts) new Function(script);
sourceChecks.push("Inline JavaScript syntax: both page scripts parse");
sourceChecks.push("Train inventory: 85 coaches, 340 passenger wheels, 170 bogie uses, 85 couplings and 85 repository links");
sourceChecks.push("Motion: one linear WAAPI translation, constant speed and no scroll or requestAnimationFrame movement loop");
sourceChecks.push("Wheel synchronization: compositor animations share the train timeline and only visible passenger wheels run");
sourceChecks.push("Cleanup: obsolete scroll states, catch up logic, frame loop, wheel bounds and child motion layers are absent");
sourceChecks.push("Sizing: desktop and mobile half scale rules are preserved");
sourceChecks.push("Layout: one viewport train section with no artificial long scroll runway");

// Keep the working locomotive artwork untouched.
const baseHtml = execFileSync("git", ["show", "origin/main:work.html"], {
  encoding: "utf8",
  maxBuffer: 8 * 1024 * 1024
});
const baseLocomotive = baseHtml.match(/<svg id="locomotive-svg"[\s\S]*?<\/svg>/);
assert.ok(baseLocomotive, "Main branch locomotive SVG exists");
assert.equal(locomotiveMatch[0], baseLocomotive[0], "Locomotive SVG artwork is byte for byte unchanged");
sourceChecks.push("Locomotive SVG markup is byte for byte identical to main");

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json"
};

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    if (pathname === "/favicon.ico") {
      response.writeHead(204).end();
      return;
    }
    const relative = pathname === "/" ? "work.html" : pathname.replace(/^\/+/, "");
    const file = resolve(root, relative);
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) {
      response.writeHead(404).end("Not found");
      return;
    }
    response.writeHead(200, {
      "content-type": mime[extname(file)] || "application/octet-stream",
      "cache-control": "no-store"
    });
    response.end(await readFile(file));
  } catch {
    response.writeHead(404).end("Not found");
  }
});

await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
const address = server.address();
const browser = await chromium.launch({
  headless: true,
  args: ["--disable-dev-shm-usage"],
  ...(process.env.PLAYWRIGHT_BROWSER_CHANNEL
    ? { channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL }
    : {})
});

const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1
});
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(String(error)));
page.on("console", message => {
  if (message.type() === "error") pageErrors.push("console: " + message.text());
});

await page.addInitScript(() => {
  window.__trainLongTasks = [];
  if ("PerformanceObserver" in window) {
    try {
      const observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          window.__trainLongTasks.push({
            startTime: entry.startTime,
            duration: entry.duration,
            name: entry.name
          });
        }
      });
      observer.observe({ type: "longtask", buffered: true });
    } catch (_) {}
  }
});

const url = "http://127.0.0.1:" + address.port + "/work.html";
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForFunction(() => {
  const motion = document.getElementById("train-motion-layer");
  const wagons = document.getElementById("repo-wagons");
  return motion && wagons && wagons.querySelectorAll(".repo-carriage-unit").length === 85;
}, null, { timeout: 30000 });

const preEntrance = await page.evaluate(() => {
  const motion = document.getElementById("train-motion-layer");
  const train = document.getElementById("train-rig");
  const wagons = document.getElementById("train-wagons-layer");
  const matrix = new DOMMatrixReadOnly(getComputedStyle(motion).transform);
  return {
    animationCount: motion.getAnimations().length,
    trainRight: train.getBoundingClientRect().right,
    wagonRight: wagons.getBoundingClientRect().right,
    motionX: matrix.m41,
    scrollY: window.scrollY
  };
});
assert.equal(preEntrance.animationCount, 0, "Train has no motion animation before scrolling into the showcase");
assert.ok(preEntrance.trainRight <= 0 && preEntrance.wagonRight <= 0,
  "The locomotive and every passenger coach are outside the corridor before entrance: " + JSON.stringify(preEntrance));

await page.evaluate(() => {
  document.documentElement.style.scrollBehavior = "auto";
  const showcase = document.querySelector(".locomotive-showcase");
  const target = Math.round(window.scrollY + showcase.getBoundingClientRect().top);
  window.scrollTo(0, target);
});
await page.waitForFunction(() => {
  const motion = document.getElementById("train-motion-layer");
  return motion && motion.getAnimations().length === 1 &&
    motion.getAnimations()[0].playState === "running";
}, null, { timeout: 15000 });
await page.waitForTimeout(1200);

const runtimeInventory = await page.evaluate(() => {
  const motion = document.getElementById("train-motion-layer");
  const train = document.getElementById("train-rig");
  const wagons = document.getElementById("repo-wagons");
  const animation = motion.getAnimations()[0];
  const timing = animation.effect.getTiming();
  const keyframes = animation.effect.getKeyframes();
  const matrix = new DOMMatrixReadOnly(getComputedStyle(motion).transform);
  return {
    coaches: wagons.querySelectorAll(".repo-carriage-unit").length,
    wheels: wagons.querySelectorAll(".wheel-rot").length,
    couplings: wagons.querySelectorAll(".repo-carriage-coupler").length,
    links: wagons.querySelectorAll("a[href^='https://github.com/']").length,
    driveWheels: document.querySelectorAll("#locomotive .engine-wheel-spin").length,
    motionAnimationCount: motion.getAnimations().length,
    playState: animation.playState,
    startTime: animation.startTime,
    currentTime: animation.currentTime,
    duration: timing.duration,
    endTransform: keyframes.at(-1).transform,
    trainWidth: train.getBoundingClientRect().width,
    runwayHeight: document.getElementById("runway").getBoundingClientRect().height,
    stagePosition: getComputedStyle(document.querySelector(".stage")).position,
    pageHeight: document.documentElement.scrollHeight,
    viewportHeight: innerHeight,
    trainX: matrix.m41,
    childTransforms: {
      locomotive: document.getElementById("train-locomotive-layer").style.transform,
      wagons: document.getElementById("train-wagons-layer").style.transform
    }
  };
});

assert.equal(runtimeInventory.coaches, 85, "Browser renders all 85 coaches");
assert.equal(runtimeInventory.wheels, 340, "Browser renders all 340 passenger wheels");
assert.equal(runtimeInventory.couplings, 85, "Browser renders all couplings");
assert.equal(runtimeInventory.links, 85, "All repository links are preserved");
assert.equal(runtimeInventory.driveWheels, 6, "All six locomotive wheels are present");
assert.equal(runtimeInventory.motionAnimationCount, 1, "Exactly one train movement animation runs");
assert.ok(Math.abs(runtimeInventory.runwayHeight - runtimeInventory.viewportHeight) < 1, "Train runway occupies exactly one viewport");
assert.equal(runtimeInventory.stagePosition, "relative", "Train stage is not sticky");
assert.ok(runtimeInventory.pageHeight < runtimeInventory.viewportHeight * 2.2, "No artificial long scroll area is added");
assert.equal(runtimeInventory.playState, "running", "Train motion starts after the corridor enters the active viewport");
assert.ok(runtimeInventory.startTime !== null, "Train animation has an anchored compositor start time");
assert.ok(Number.isFinite(runtimeInventory.currentTime), "Train animation has a finite elapsed time");
assert.deepEqual(runtimeInventory.childTransforms, { locomotive: "", wagons: "" },
  "Locomotive and passenger child layers are not translated independently");

const expectedDesktopSpeed = 552 * runtimeInventory.trainWidth / 920;
const measuredMotion = await page.evaluate(async () => {
  const motion = document.getElementById("train-motion-layer");
  const readX = () => new DOMMatrixReadOnly(getComputedStyle(motion).transform).m41;
  const measure = async durationMs => {
    const startTime = performance.now();
    const startX = readX();
    await new Promise(resolveWait => setTimeout(resolveWait, durationMs));
    const endTime = performance.now();
    const endX = readX();
    return {
      startTime,
      endTime,
      startX,
      endX,
      elapsedMs: endTime - startTime,
      velocity: (endX - startX) / ((endTime - startTime) / 1000)
    };
  };
  return measure(1100);
});
assert.ok(measuredMotion.endX > measuredMotion.startX, "Train continues moving autonomously after the entrance trigger");
assert.ok(
  Math.abs(measuredMotion.velocity - expectedDesktopSpeed) / expectedDesktopSpeed < 0.04,
  "Measured train speed is constant and matches the configured velocity: " +
    JSON.stringify({ measured: measuredMotion.velocity, expected: expectedDesktopSpeed })
);

// Scrolling must not start, stop, accelerate, or steer the train.
const scrollIndependence = await page.evaluate(async () => {
  document.documentElement.style.scrollBehavior = "auto";
  const motion = document.getElementById("train-motion-layer");
  const readX = () => new DOMMatrixReadOnly(getComputedStyle(motion).transform).m41;
  const measure = async () => {
    const t0 = performance.now();
    const x0 = readX();
    await new Promise(resolveWait => setTimeout(resolveWait, 700));
    const t1 = performance.now();
    const x1 = readX();
    return (x1 - x0) / ((t1 - t0) / 1000);
  };
  const activeShowcaseScrollY = window.scrollY;
  const before = await measure();
  window.scrollTo(0, 180);
  await new Promise(resolveFrame => requestAnimationFrame(() => resolveFrame()));
  const during = await measure();
  window.scrollTo(0, activeShowcaseScrollY);
  return { before, during, activeShowcaseScrollY, relativeDifference: Math.abs(during - before) / Math.max(1, Math.abs(before)) };
});
assert.ok(scrollIndependence.before > 0 && scrollIndependence.during > 0,
  "Train continues moving before and during page scrolling");
assert.ok(scrollIndependence.relativeDifference < 0.04,
  "Page scrolling does not change train speed: " + JSON.stringify(scrollIndependence));

await page.waitForFunction(() => {
  const wrappers = [...document.querySelectorAll(".train-wheel-overlay-item")];
  return wrappers.some(wrapper =>
    wrapper.style.visibility === "visible" &&
    wrapper.querySelector(".train-wheel-rotator").getAnimations().length > 0
  );
}, null, { timeout: 15000 });

const wheelAlignment = await page.evaluate(async () => {
  const wrappers = [...document.querySelectorAll(".train-wheel-overlay-item")];
  const sources = [...document.querySelectorAll("#repo-wagons .wheel-rot")];
  const index = wrappers.findIndex(wrapper =>
    wrapper.style.visibility === "visible" &&
    wrapper.querySelector(".train-wheel-rotator").getAnimations().length > 0
  );
  if (index < 0 || !sources[index]) return { available: false };
  const wrapper = wrappers[index];
  const source = sources[index];
  const getMetrics = () => {
    const a = wrapper.getBoundingClientRect();
    const b = source.getBoundingClientRect();
    return {
      left: Math.abs(a.left - b.left),
      top: Math.abs(a.top - b.top),
      width: Math.abs(a.width - b.width),
      height: Math.abs(a.height - b.height)
    };
  };
  const beforeTransform = getComputedStyle(wrapper.querySelector(".train-wheel-rotator")).transform;
  await new Promise(resolveWait => setTimeout(resolveWait, 220));
  const afterTransform = getComputedStyle(wrapper.querySelector(".train-wheel-rotator")).transform;
  return {
    available: true,
    ...getMetrics(),
    rotationAdvanced: beforeTransform !== afterTransform
  };
});
assert.ok(wheelAlignment.available, "At least one passenger wheel is visible and animated");
assert.ok(
  wheelAlignment.left < 1 && wheelAlignment.top < 1 &&
  wheelAlignment.width < 1 && wheelAlignment.height < 1,
  "Passenger wheel overlays align with their source SVG wheels: " + JSON.stringify(wheelAlignment)
);
assert.ok(wheelAlignment.rotationAdvanced, "Passenger wheels rotate on the compositor timeline");

const traceSession = await page.context().newCDPSession(page);
let traceEvents = [];
let traceSummary = { available: false };
try {
  const traceComplete = new Promise(resolveTrace => traceSession.once("Tracing.tracingComplete", resolveTrace));
  await traceSession.send("Tracing.start", {
    categories: "devtools.timeline,blink,cc,v8,disabled-by-default-devtools.timeline.frame",
    transferMode: "ReturnAsStream"
  });
  await page.waitForTimeout(2200);
  await traceSession.send("Tracing.end");
  const result = await traceComplete;
  let traceText = "";
  if (result.stream) {
    while (true) {
      const chunk = await traceSession.send("IO.read", { handle: result.stream, size: 524288 });
      traceText += chunk.base64Encoded
        ? Buffer.from(chunk.data, "base64").toString("utf8")
        : chunk.data;
      if (chunk.eof) break;
    }
    await traceSession.send("IO.close", { handle: result.stream });
  } else if (result.traceEvents) {
    traceText = JSON.stringify({ traceEvents: result.traceEvents });
  }

  if (traceText) {
    await writeFile(resolve(artifacts, "train-animation-trace.json"), traceText);
    traceEvents = JSON.parse(traceText).traceEvents || [];
    const summaryNames = ["BeginFrame", "DrawFrame", "DroppedFrame", "Paint", "Layout",
      "UpdateLayoutTree", "Layerize", "RasterTask", "RunTask", "FunctionCall"];
    const summary = {};
    for (const name of summaryNames) {
      const events = traceEvents.filter(event => event.name === name);
      summary[name] = {
        count: events.length,
        maxDurationMs: events.reduce((maximum, event) =>
          Math.max(maximum, (Number(event.dur) || 0) / 1000), 0)
      };
    }
    const paintTargets = {};
    for (const event of traceEvents.filter(item => item.name === "Paint")) {
      const target = event.args?.data?.nodeName || "unknown";
      paintTargets[target] = (paintTargets[target] || 0) + 1;
    }
    const passengerSvgPaintCount = Object.entries(paintTargets)
      .filter(([target]) => target.includes("repo-wagons"))
      .reduce((sum, [, value]) => sum + value, 0);
    traceSummary = {
      available: true,
      eventCount: traceEvents.length,
      summary,
      paintTargets,
      passengerSvgPaintCount,
      droppedFrameCount: traceEvents.filter(event => event.name === "DroppedFrame").length
    };
  }
} catch (error) {
  traceSummary = { available: false, reason: String(error) };
}
try { await traceSession.detach(); } catch {}
assert.ok(traceSummary.available, "Chromium compositor trace is available");
const traceFrames = traceSummary.summary.BeginFrame.count;
assert.ok(traceFrames > 60, "Trace contains continuous compositor frames");
assert.ok(traceSummary.passengerSvgPaintCount <= Math.max(4, Math.ceil(traceFrames * 0.05)),
  "Passenger SVG artwork is retained instead of repainted during every train frame");
assert.ok(traceSummary.droppedFrameCount <= 1,
  "No repeated dropped-frame events occur during the short compositor trace: " +
    JSON.stringify({ droppedFrameCount: traceSummary.droppedFrameCount, frameCount: traceFrames }));


// A deliberately blocked main thread must not freeze or jump the compositor animation.
const stallBefore = await page.evaluate(() => {
  const motion = document.getElementById("train-motion-layer");
  const animation = motion.getAnimations()[0];
  return {
    x: new DOMMatrixReadOnly(getComputedStyle(motion).transform).m41,
    animationTime: Number(animation.currentTime),
    wallTime: performance.now()
  };
});
await page.evaluate(() => {
  const started = performance.now();
  while (performance.now() - started < 120) {}
});
// Let the next compositor commit reach the computed style before measuring it.
// A read inside the first rAF callback can observe the previous frame's style.
await page.waitForTimeout(35);
const stallAfter = await page.evaluate(() => {
  const motion = document.getElementById("train-motion-layer");
  const animation = motion.getAnimations()[0];
  return {
    x: new DOMMatrixReadOnly(getComputedStyle(motion).transform).m41,
    animationTime: Number(animation.currentTime),
    wallTime: performance.now()
  };
});
const stall = {
  before: stallBefore.x,
  after: stallAfter.x,
  delta: stallAfter.x - stallBefore.x,
  elapsedMs: stallAfter.wallTime - stallBefore.wallTime,
  animationElapsedMs: stallAfter.animationTime - stallBefore.animationTime
};
const expectedStallTravel = expectedDesktopSpeed * stall.elapsedMs / 1000;
assert.ok(stall.animationElapsedMs >= 110,
  "Native animation timeline advances through the blocked main thread: " + JSON.stringify(stall));
assert.ok(stall.delta > expectedStallTravel * 0.65 && stall.delta < expectedStallTravel * 1.6,
  "Compositor catches up to constant train travel after the main thread resumes: " +
    JSON.stringify({ stall, expectedStallTravel }));

// 60 second steady state test for pacing, frame intervals and long tasks.
const longSession = await page.evaluate(async () => {
  const motion = document.getElementById("train-motion-layer");
  const readX = () => new DOMMatrixReadOnly(getComputedStyle(motion).transform).m41;
  const samples = [];
  const start = performance.now();
  const startX = readX();

  await new Promise(resolveSamples => {
    function sample(now) {
      samples.push({ time: now, x: readX() });
      if (now - start < 60000) requestAnimationFrame(sample);
      else resolveSamples();
    }
    requestAnimationFrame(sample);
  });

  const end = performance.now();
  const intervals = samples.slice(1).map((sample, index) => sample.time - samples[index].time);
  const sorted = [...intervals].sort((a, b) => a - b);
  const percentile = p => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
  const mean = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
  const tasks = window.__trainLongTasks.filter(task =>
    task.startTime < end && task.startTime + task.duration > start
  );
  const deltas = samples.slice(1).map((sample, index) => sample.x - samples[index].x);
  return {
    sampleCount: samples.length,
    durationMs: samples.length ? samples.at(-1).time - samples[0].time : 0,
    startX,
    endX: samples.length ? samples.at(-1).x : startX,
    averageFps: mean ? 1000 / mean : 0,
    p95FrameIntervalMs: percentile(0.95),
    p99FrameIntervalMs: percentile(0.99),
    maxFrameIntervalMs: sorted.at(-1),
    intervalsOver20ms: intervals.filter(value => value > 20).length,
    intervalsOver33ms: intervals.filter(value => value > 33).length,
    maxTrainDeltaCssPx: Math.max(...deltas),
    longTaskCount: tasks.length,
    longTaskDurationMs: tasks.reduce((sum, task) => sum + task.duration, 0)
  };
});

assert.ok(longSession.sampleCount > 3000, "60 second soak collected continuous frame samples");
assert.ok(longSession.endX > longSession.startX, "Train continues moving throughout the soak");
assert.ok(longSession.averageFps >= 58, "60 second soak averages at least 58 frame samples per second");
assert.ok(longSession.p95FrameIntervalMs <= 20, "60 second soak p95 frame interval is within budget");
assert.ok(longSession.p99FrameIntervalMs <= 25, "60 second soak p99 frame interval is within budget");
assert.ok(longSession.intervalsOver20ms <= Math.max(3, Math.floor(longSession.sampleCount * 0.001)),
  "Only isolated frame intervals may exceed 20 ms");
assert.ok(longSession.intervalsOver33ms <= 1, "No repeated severe frame gaps occur during soak");
assert.equal(longSession.longTaskCount, 0, "No long tasks overlap the steady state soak");

const resizeBefore = await page.evaluate(() => {
  const animation = document.getElementById("train-motion-layer").getAnimations()[0];
  return { currentTime: Number(animation.currentTime), duration: Number(animation.effect.getTiming().duration) };
});
await page.screenshot({ path: resolve(artifacts, "train-desktop.png"), fullPage: false });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(350);

const mobile = await page.evaluate(() => {
  const motion = document.getElementById("train-motion-layer");
  const animation = motion.getAnimations()[0];
  const train = document.getElementById("train-rig");
  const wagons = document.getElementById("repo-wagons");
  const frames = animation.effect.getKeyframes();
  const startX = Number((frames[0].transform.match(/translate3d\(([-0-9.]+)px/) || [])[1]);
  const endX = Number((frames.at(-1).transform.match(/translate3d\(([-0-9.]+)px/) || [])[1]);
  const duration = Number(animation.effect.getTiming().duration);
  const expectedSpeed = (endX - startX) / (duration / 1000);
  return {
    width: innerWidth,
    height: innerHeight,
    trainWidth: train.getBoundingClientRect().width,
    expectedSpeed,
    currentTime: Number(animation.currentTime),
    duration,
    playState: animation.playState,
    coaches: wagons.querySelectorAll(".repo-carriage-unit").length,
    wheels: wagons.querySelectorAll(".wheel-rot").length
  };
});
assert.equal(mobile.width, 390, "Mobile viewport configured");
assert.ok(Number.isFinite(mobile.currentTime) && mobile.currentTime >= resizeBefore.currentTime,
  "Resize preserves the elapsed animation timeline without resetting it");
assert.ok(Math.abs(mobile.expectedSpeed - 552 * mobile.trainWidth / 920) < 0.5,
  "Mobile train retains the same constant SVG speed at its responsive scale");
assert.equal(mobile.playState, "running", "Train continues automatically after resize");
assert.equal(mobile.coaches, 85, "All passenger coaches survive resize");
assert.equal(mobile.wheels, 340, "All passenger wheels survive resize");
await page.screenshot({ path: resolve(artifacts, "train-mobile.png"), fullPage: false });

const report = {
  result: "passed",
  environment: {
    browser: await browser.version(),
    desktopViewport: { width: 1440, height: 900 },
    mobileViewport: { width: 390, height: 844 },
    execution: "GitHub Actions headless Chromium",
    note: "Headless frame pacing is measured; physical display refresh is not independently selectable in CI."
  },
  sourceChecks,
  runtimeInventory,
  expectedDesktopSpeed,
  measuredMotion,
  scrollIndependence,
  wheelAlignment,
  traceSummary,
  stall,
  longSession,
  resizeBefore,
  mobile,
  pageErrors
};

await writeFile(resolve(artifacts, "train-animation-report.json"), JSON.stringify(report, null, 2));
await browser.close();
await new Promise(resolveClose => server.close(resolveClose));
assert.deepEqual(pageErrors, [], "No page errors or console errors");
console.log(JSON.stringify(report, null, 2));
