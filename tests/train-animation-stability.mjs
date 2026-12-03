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
const trainSvgMatch = html.match(/<svg id="repo-coach-source"[\s\S]*?<\/svg>/);
const locomotiveMatch = html.match(/<svg id="locomotive-svg"[\s\S]*?<\/svg>/);
assert.ok(trainSvgMatch, "Passenger SVG exists");
assert.ok(locomotiveMatch, "Locomotive SVG exists");
const trainSvg = trainSvgMatch[0];
assert.equal(count(/class="repo-carriage-unit"/g, trainSvg), 85, "85 coach groups");
assert.equal(count(/class="wheel-rot"/g, trainSvg), 340, "340 passenger wheel groups");
assert.equal(count(/href="#coach-bogie-art"/g, trainSvg), 170, "170 bogie symbol uses");
assert.equal(count(/class="repo-carriage-coupler"/g, trainSvg), 85, "85 couplings");
assert.equal(count(/<a href="https:\/\/github\.com\//g, trainSvg), 85, "85 repository links");
assert.equal(count(/function loop\(now\)/g, html), 1, "one train animation loop function");
assert.equal(count(/requestAnimationFrame\(loop\)/g, html), 2, "one initial and one recursive RAF scheduling site");
assert.match(html, /const dt = Math\.min\(elapsedSeconds, 0\.1\)/, "ordinary missed frame time is retained with a 100 ms safety cap");
assert.match(html, /MAX_MANUAL_SCROLL_SPEED\s*=\s*1200/, "manual scroll input is rate limited");
assert.match(html, /SCROLL_IDLE_TIMEOUT_MS\s*=\s*80/, "scroll-to-cruise handoff has a short idle threshold");

assert.doesNotMatch(html, /scrollCatchUp|beginScrollCatchUp|prevScreenX/, "obsolete absolute scroll catch-up state is removed");
assert.match(html, /getRunwayScrollPosition/, "manual input is measured relative to the runway, not the whole document");
assert.match(html, /cruiseDistanceDelta[\s\S]*\(1 - cruiseDecay\) \/ 3\.2/, "cruise displacement uses analytic integration");
assert.match(html, /createWheelSpinLayer/, "wheel geometry is separated from its rotation layer");
assert.match(html, /document\.createElementNS\(SVG_NS, 'svg'\)/, "each rotating wheel has an independent SVG viewport");
assert.match(html, /style\.transform = `rotate\(/, "wheel angle is updated through a compositable CSS transform");
assert.doesNotMatch(html, /wheel\.el\.style\.willChange/, "passenger wheels do not create per wheel compositor layers");
assert.doesNotMatch(trainSvg, /data-cx=|data-cy=/, "unused passenger wheel center metadata is removed");
assert.doesNotMatch(html, /dataset\.cx|dataset\.cy/, "animation code no longer reads obsolete wheel center metadata");
assert.match(html, /\.train-motion-viewport\s*\{[^}]*overflow:\s*hidden[^}]*contain:\s*paint/s, "a stationary viewport clips the moving train scene");
assert.match(html, /\.train-motion-layer\s*\{[^}]*will-change:\s*transform/s, "only the moving content receives transform promotion");
assert.match(html, /<div class="train-motion-viewport">\s*<div class="train-motion-layer" id="train-motion-layer">/s, "the moving scene is nested inside its stationary viewport");
assert.match(html, /trainMotionLayer\.style\.width = `\$\{viewportWidth\}px`/, "moving layer stays viewport sized");
assert.match(html, /repoWagons\.appendChild\(coachViewport\)/, "coach viewports are independent children of the non SVG container");
assert.match(html, /coachViewport\.style\.left = \(unit\.xOffset \* repoSvgScale\)/, "each coach viewport is positioned in train coordinates");
assert.match(html, /coachSourceSvg\.remove\(\)/, "the oversized source SVG is removed after links are distributed");
assert.match(html, /coachViewport\.setAttribute\('class', 'repo-coach-viewport'\)/, "each passenger coach receives an independent local SVG viewport");
assert.doesNotMatch(html, /\.train-rig\s*\{[^}]*will-change:\s*transform/s, "the oversized train rig is not promoted as an unbounded layer");
assert.match(html, /trainMotionLayer\.style\.transform = transform/, "locomotive and coaches share one moving transform");
assert.doesNotMatch(html, /wheelOverlay\.style\.transform/, "wheel overlay inherits the shared train transform");
assert.match(html, /const measurements = \[\]/, "wheel overlay geometry reads are collected before style writes");
assert.match(html, /for \(const item of measurements\)/, "wheel overlay geometry writes run in a separate batch");
assert.match(html, /resizeFrameId = requestAnimationFrame/, "resize geometry work is coalesced to one animation frame");
assert.match(html, /pendingRequests\.has\(fullName\)/, "repository preview API requests are deduplicated while pending");
assert.match(html, /<script src="assets\/js\/progress-face\.js\?[^"]+" defer>/, "progress loader script does not block HTML parsing");
assert.match(html, /<script src="assets\/js\/page-transition\.js\?[^"]+" defer>/, "page transition script does not block HTML parsing");
assert.doesNotMatch(html, /PASSENGER_SUSPENSION|Math\.sin\(worldTravelSvgX|locoSprung\.setAttribute|shadowLoco\.setAttribute/, "body oscillators removed");
assert.match(html, /setProperty\('--rail-scale', String\(rigScale\)\)/, "CSS tie pitch uses full precision rig scale");
assert.doesNotMatch(html, /railwayTies\.style\.transform|railwayTies\.style\.translate/, "railway sleepers remain stationary while the train moves");
assert.doesNotMatch(html, /\.railway-ties\s*\{[^}]*will-change:\s*transform/s, "stationary sleepers are not needlessly promoted to a compositor layer");
assert.match(html, /Only the train advances[\s\S]*used exclusively for wheel rotation/, "world distance drives wheel rotation only, not track movement");
const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1])
  .filter(script => script.trim());
for (let i = 0; i < inlineScripts.length; i++) {
  new Function(inlineScripts[i]);
}
sourceChecks.push("Inline JavaScript syntax: " + inlineScripts.length + " scripts parsed");
sourceChecks.push("Train structure: 85 independent coach SVG viewports, 340 wheels, 170 bogie uses, 85 couplings and 85 links");
sourceChecks.push("Animation architecture: one train RAF loop with initial and recursive scheduling, no train body oscillators");
sourceChecks.push("Timing: variable frame delta with 100 ms safety cap, rate limited manual scroll and analytic cruise integration");
sourceChecks.push("Compositing: fixed viewport clip, viewport sized motion layer, compact per coach SVG viewports and one shared transform");
sourceChecks.push("Page optimization: deferred scripts, batched wheel geometry, coalesced resize work and deduplicated repository requests");
sourceChecks.push("Handoff: manual velocity carries into automatic cruise with an 80 ms idle threshold");
sourceChecks.push("Wheels: passenger artwork shares one persistent overlay layer; visible wheel art is shown without per wheel layer promotion");

// Confirm that the locomotive SVG artwork is byte-for-byte unchanged from main.
const baseHtml = execFileSync("git", ["show", "origin/main:work.html"], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
const baseLocomotive = baseHtml.match(/<svg id="locomotive-svg"[\s\S]*?<\/svg>/);
assert.ok(baseLocomotive, "Main branch locomotive SVG exists");
assert.equal(locomotiveMatch[0], baseLocomotive[0], "Locomotive SVG artwork is byte-for-byte unchanged");
sourceChecks.push("Locomotive SVG markup: byte-for-byte identical to main");

// A direct integration comparison validates the cruise model independently of the browser's
// actual refresh scheduling. Every time step integrates the same exponential velocity curve.
function simulateCruise(hz, seconds = 12) {
  const dt = 1 / hz;
  let velocity = 0;
  let distance = 0;
  let elapsed = 0;
  while (elapsed < seconds - 1e-12) {
    const step = Math.min(dt, seconds - elapsed);
    const decay = Math.exp(-3.2 * step);
    const displacement = 552 * step + (velocity - 552) * (1 - decay) / 3.2;
    distance += displacement;
    velocity = 552 + (velocity - 552) * decay;
    elapsed += step;
  }
  return distance;
}
const refreshModel = Object.fromEntries([60, 120, 144].map(hz => [hz, simulateCruise(hz)]));
const modelValues = Object.values(refreshModel);
const modelSpread = Math.max(...modelValues) - Math.min(...modelValues);
assert.ok(modelSpread < 1e-8, "Analytic cruise model is refresh-rate independent");
sourceChecks.push("Analytic cruise model: 60, 120 and 144 Hz step sizes agree within 1e-8 SVG units");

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
    // Chromium requests a favicon automatically; this fixture intentionally has none.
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
    const fileInfo = await stat(file);
    if (!fileInfo.isFile()) {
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
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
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
  const rig = document.getElementById("train-motion-layer");
  const wagons = document.getElementById("repo-wagons");
  return rig && wagons && wagons.querySelectorAll(".repo-carriage-unit").length === 85;
}, null, { timeout: 30000 });

// Let the one-shot page entry loader finish before timing the train.
await page.waitForTimeout(3300);
const runwayInfo = await page.evaluate(() => {
  const runway = document.getElementById("runway");
  document.documentElement.style.scrollBehavior = "auto";
  const scrollable = Math.max(1, runway.offsetHeight - innerHeight);
  window.scrollTo(0, runway.getBoundingClientRect().top + scrollY + scrollable * 0.008);
  return {
    scrollable,
    runwayHeight: runway.offsetHeight,
    viewportWidth: innerWidth,
    viewportHeight: innerHeight
  };
});
// The small initial scroll exposes the leading coaches. Scrolling through the intro must
// not be counted as train travel before the runway itself begins.
await page.waitForTimeout(2700);
const initialTrainX = await page.evaluate(() =>
  new DOMMatrixReadOnly(getComputedStyle(document.getElementById("train-motion-layer")).transform).m41
);
assert.ok(initialTrainX < 3000, "Scroll movement before the runway is not added to train travel");
const structure = await page.evaluate(() => {
  const wagons = document.getElementById("repo-wagons");
  const units = [...wagons.querySelectorAll(".repo-carriage-unit")];
  const locomotive = document.getElementById("locomotive-svg");
  const coachViewports = [...wagons.querySelectorAll(":scope > .repo-coach-viewport")];
  return {
    coaches: units.length,
    coachViewports: coachViewports.length,
    coachViewportsAreLocal: coachViewports.every(viewport =>
      viewport.viewBox.baseVal.width === 944 && viewport.viewBox.baseVal.height === 430
    ),
    passengerContainerWidth: wagons.getBoundingClientRect().width,
    defsSpritePresent: !!wagons.querySelector("#repo-coach-defs"),
    sourceSvgRemoved: !wagons.querySelector("#repo-coach-source"),
    coachViewportsAreSiblings: coachViewports.every(viewport => viewport.parentElement === wagons),
    coachViewportWidths: coachViewports.map(viewport => viewport.getBoundingClientRect().width),
    motionLayerWidth: document.getElementById("train-motion-layer").getBoundingClientRect().width,
    viewportWidth: innerWidth,
    wheels: wagons.querySelectorAll(".wheel-rot").length,
    bogies: wagons.querySelectorAll('[href="#coach-bogie-art"]').length,
    couplings: wagons.querySelectorAll(".repo-carriage-coupler").length,
    links: wagons.querySelectorAll("a[href^='https://github.com/']").length,
    locomotive: !!locomotive,
    firstCoach: units.length ? units[0].getAttribute("transform") : null,
    wheelSpinLayers: document.querySelectorAll(".train-wheel-overlay .wheel-spin").length,
    promotedPassengerWheels: [...document.querySelectorAll(".train-wheel-overlay .wheel-spin")]
      .filter(el => el.style.willChange === "transform").length,
    engineWheelSpinLayers: locomotive.querySelectorAll(".engine-wheel-spin").length,
    firstCoachWheelSpinTransforms: [...document.querySelectorAll(".train-wheel-overlay .wheel-spin")]
      .slice(0, 4).map(el => getComputedStyle(el).transform)
  };
});
assert.deepEqual(
  { coaches: structure.coaches, wheels: structure.wheels, bogies: structure.bogies, couplings: structure.couplings, links: structure.links, locomotive: structure.locomotive },
  { coaches: 85, wheels: 340, bogies: 170, couplings: 85, links: 85, locomotive: true },
  "Browser DOM inventory matches expected train"
);
assert.equal(structure.wheelSpinLayers, 340, "Every passenger wheel has an independent rotation layer");
assert.equal(structure.promotedPassengerWheels, 0,
  "Passenger wheels share the persistent overlay layer without per wheel promotion");
assert.ok(structure.engineWheelSpinLayers >= 4, "Locomotive drive wheels have independent rotation layers");
assert.equal(structure.coachViewports, 85, "Every passenger coach has its own compact SVG viewport");
assert.equal(structure.coachViewportsAreLocal, true, "Every coach viewport is limited to its local 944 by 430 unit canvas");
assert.equal(structure.passengerContainerWidth, 0, "Passenger wrapper has no oversized SVG paint surface");
assert.equal(structure.defsSpritePresent, true, "Shared coach symbols remain available in the defs sprite");
assert.equal(structure.sourceSvgRemoved, true, "Temporary monolithic source SVG is removed after setup");
assert.equal(structure.coachViewportsAreSiblings, true, "All coach viewports are independent sibling SVGs");
assert.ok(structure.coachViewportWidths.every(width => width > 0 && width <= 1440), "Every coach has a compact local viewport");
assert.ok(structure.motionLayerWidth <= structure.viewportWidth + 1, "Moving transform layer is viewport sized");

const motion = await page.evaluate(async () => {
  const rig = document.getElementById("train-motion-layer");
  const viewport = document.querySelector(".train-motion-viewport");
  const firstWheel = document.querySelector("#locomotive .engine-wheel-spin");
  const wagons = document.getElementById("repo-wagons");
  const viewportStart = viewport.getBoundingClientRect().toJSON();
  // Sample a passenger wheel whose overlay is currently visible.
  const passengerWheel = [...document.querySelectorAll(".train-wheel-overlay .wheel-spin")]
    .find(el => el.parentElement.style.display !== "none");
  function getTranslateX() {
    const value = getComputedStyle(rig).transform;
    if (!value || value === "none") return 0;
    const matrix = new DOMMatrixReadOnly(value);
    return matrix.m41;
  }
  const startX = getTranslateX();
  const startEngineWheel = firstWheel && getComputedStyle(firstWheel).transform;
  const startPassengerWheel = passengerWheel && getComputedStyle(passengerWheel).transform;
  const samples = [];
  const start = performance.now();
  await new Promise(resolveSamples => {
    function sample(now) {
      const x = getTranslateX();
      samples.push({ t: now, x });
      if (now - start < 6000) requestAnimationFrame(sample);
      else resolveSamples();
    }
    requestAnimationFrame(sample);
  });
  const end = performance.now();
  const allLongTasks = window.__trainLongTasks.slice();
  const longTasks = allLongTasks.filter(task =>
    task.startTime < end && task.startTime + task.duration > start
  );
  return {
    startX,
    endX: samples.length ? samples[samples.length - 1].x : startX,
    startEngineWheel,
    endEngineWheel: firstWheel && getComputedStyle(firstWheel).transform,
    startPassengerWheel,
    endPassengerWheel: passengerWheel && getComputedStyle(passengerWheel).transform,
    viewportStart,
    viewportEnd: viewport.getBoundingClientRect().toJSON(),
    samples,
    longTasks,
    longTasksOutsideSampleCount: allLongTasks.length - longTasks.length
  };
});
const intervals = motion.samples.slice(1).map((sample, index) => sample.t - motion.samples[index].t);
const sorted = [...intervals].sort((a, b) => a - b);
const percentile = (values, p) => values.length ? values[Math.min(values.length - 1, Math.floor((values.length - 1) * p))] : null;
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const p50 = percentile(sorted, 0.50);
const p95 = percentile(sorted, 0.95);
const p99 = percentile(sorted, 0.99);
const avgInterval = mean(intervals);
const maxInterval = sorted.length ? sorted[sorted.length - 1] : null;
const deltas = motion.samples.slice(1).map((sample, index) => sample.x - motion.samples[index].x);
const motionFrameIntervals = motion.samples.slice(1).map((sample, index) => sample.t - motion.samples[index].t);
const motionRigScale = await page.evaluate(() => document.getElementById("train-rig").getBoundingClientRect().width / 920);
const normalStepBound = 552 * motionRigScale * 0.1 + 1;
console.log("MOTION_DIAGNOSTIC", JSON.stringify({
  sampleCount: motion.samples.length,
  p95FrameIntervalMs: percentile([...motionFrameIntervals].sort((a, b) => a - b), 0.95),
  p99FrameIntervalMs: percentile([...motionFrameIntervals].sort((a, b) => a - b), 0.99),
  maxFrameIntervalMs: Math.max(...motionFrameIntervals),
  maxTrainDeltaCssPx: Math.max(...deltas),
  motionRigScale,
  normalStepBound
}));
assert.ok(motion.samples.length > 60, "Enough rAF samples collected");
assert.ok(motion.endX > motion.startX, "Train advances during automatic cruise");
assert.ok(motion.startEngineWheel !== motion.endEngineWheel, "Locomotive wheel rotation advances");
assert.ok(motion.startPassengerWheel !== motion.endPassengerWheel, "Visible passenger wheel rotation advances");
assert.ok(Math.abs(motion.viewportEnd.left - motion.viewportStart.left) < 0.1, "Train viewport remains horizontally stationary");
assert.ok(Math.abs(motion.viewportEnd.top - motion.viewportStart.top) < 0.1, "Train viewport remains vertically stationary");
assert.ok(deltas.every(Number.isFinite), "Train position samples are finite");
assert.ok(deltas.every(delta => delta >= -0.1), "Automatic cruise does not reverse between samples");
assert.ok(Math.max(...deltas) <= normalStepBound, "Normal train movement remains within the configured 100 ms step cap");
const baselineLongTasks = motion.longTasks;
const baselineLongTaskDuration = baselineLongTasks.reduce((sum, task) => sum + task.duration, 0);

// Exercise slow scrolling, a single large scroll jump, backlog consumption and cruise resumption.
const scrollScenarios = await page.evaluate(async () => {
  const rig = document.getElementById("train-motion-layer");
  const readX = () => new DOMMatrixReadOnly(getComputedStyle(rig).transform).m41;
  const nextFrame = () => new Promise(resolveFrame => requestAnimationFrame(() => resolveFrame()));
  const originalY = scrollY;
  const slowPositions = [];
  for (let step = 1; step <= 12; step++) {
    window.scrollTo(0, originalY + step * 8);
    await nextFrame();
    slowPositions.push(readX());
  }
  const beforeSlowStop = readX();
  await new Promise(resolveWait => setTimeout(resolveWait, 150));
  const afterSlowStop = readX();
  const beforeFast = readX();
  window.scrollTo(0, originalY + 608);
  const fastPositions = [];
  for (let frame = 0; frame < 42; frame++) {
    await nextFrame();
    fastPositions.push(readX());
  }
  const afterFastCatchUp = readX();
  await new Promise(resolveWait => setTimeout(resolveWait, 1600));
  return {
    slowPositions,
    beforeSlowStop,
    afterSlowStop,
    beforeFast,
    fastPositions,
    afterFastCatchUp,
    afterStopAndCruise: readX()
  };
});
const fastDeltas = scrollScenarios.fastPositions.slice(1).map((x, i) => x - scrollScenarios.fastPositions[i]);
assert.equal(scrollScenarios.slowPositions.length, 12, "Repeated manual scroll samples collected");
assert.ok(scrollScenarios.slowPositions.every(Number.isFinite), "Slow scroll positions remain finite");
assert.ok(scrollScenarios.slowPositions.every((x, i, a) => i === 0 || x >= a[i - 1] - 0.1), "Forward slow scrolling never reverses train movement");
assert.ok(scrollScenarios.slowPositions.at(-1) > scrollScenarios.slowPositions[0], "Slow manual scroll advances the train");
assert.ok(scrollScenarios.afterSlowStop > scrollScenarios.beforeSlowStop + 1, "Train coasts into automatic cruise after slow scrolling stops");
assert.ok(scrollScenarios.fastPositions.every(Number.isFinite), "Fast scroll samples remain finite");
assert.ok(fastDeltas.every(delta => delta >= -0.1), "Rate limited fast scrolling never reverses train movement");
assert.ok(Math.max(...fastDeltas) < 65, "Fast scroll backlog is consumed without oversized frame jumps");
assert.ok(scrollScenarios.afterFastCatchUp > scrollScenarios.beforeFast, "Fast scroll backlog advances the train");
assert.ok(scrollScenarios.afterStopAndCruise > scrollScenarios.afterFastCatchUp, "Automatic cruise resumes forward from the manual position");

// Capture a short Chromium trace separately from the frame interval measurement.
// Trace event durations are nested and must not be summed as a single CPU total.
let traceSummary = { available: false };
try {
  const session = await page.context().newCDPSession(page);
  const traceComplete = new Promise(resolveTrace => session.once("Tracing.tracingComplete", resolveTrace));
  await session.send("Tracing.start", {
    categories: "devtools.timeline,blink,cc,v8,disabled-by-default-devtools.timeline.frame",
    transferMode: "ReturnAsStream"
  });
  await page.waitForTimeout(2200);
  await session.send("Tracing.end");
  const traceResult = await traceComplete;
  let traceText = "";
  if (traceResult.stream) {
    while (true) {
      const chunk = await session.send("IO.read", { handle: traceResult.stream, size: 524288 });
      traceText += chunk.base64Encoded ? Buffer.from(chunk.data, "base64").toString("utf8") : chunk.data;
      if (chunk.eof) break;
    }
    await session.send("IO.close", { handle: traceResult.stream });
  } else if (traceResult.traceEvents) {
    traceText = JSON.stringify({ traceEvents: traceResult.traceEvents });
  }
  if (traceText) {
    await writeFile(resolve(artifacts, "train-animation-trace.json"), traceText);
    const traceEvents = JSON.parse(traceText).traceEvents || [];
    const eventNames = [
      "RunTask", "FunctionCall", "EvaluateScript", "UpdateLayoutTree", "RecalculateStyles",
      "Layout", "Paint", "Layerize", "RasterTask", "CompositeLayers", "MajorGC", "MinorGC",
      "V8.GCScavenger", "BeginFrame", "DrawFrame", "DroppedFrame", "FramePresented"
    ];
    const eventSummary = {};
    for (const name of eventNames) {
      const found = traceEvents.filter(event => event.name === name);
      eventSummary[name] = {
        count: found.length,
        totalDurationMs: found.reduce((sum, event) => sum + (Number(event.dur) || 0), 0) / 1000,
        maxDurationMs: found.reduce((max, event) => Math.max(max, (Number(event.dur) || 0) / 1000), 0)
      };
    }
    const paintTargets = {};
    for (const event of traceEvents.filter(item => item.name === "Paint")) {
      const target = event.args?.data?.nodeName || "unknown";
      paintTargets[target] = (paintTargets[target] || 0) + 1;
    }
    const sampledFrames = eventSummary.BeginFrame.count;
    const passengerSvgPaintCount = Object.entries(paintTargets)
      .filter(([target]) => target.includes("repo-coach-viewport") || target.includes("repo-carriage-unit"))
      .reduce((sum, [, count]) => sum + count, 0);
    const layoutCount = eventSummary.Layout.count;
    traceSummary = {
      available: true,
      eventCount: traceEvents.length,
      sampledFrames,
      passengerSvgPaintCount,
      coachViewportPaintCount: Object.entries(paintTargets)
        .filter(([target]) => target.includes("repo-coach-viewport"))
        .reduce((sum, [, count]) => sum + count, 0),
      passengerSvgPaintsPerFrame: sampledFrames ? passengerSvgPaintCount / sampledFrames : null,
      layoutCount,
      layoutEventsPerFrame: sampledFrames ? layoutCount / sampledFrames : null,
      droppedFrameCount: traceEvents.filter(item => item.name === "DroppedFrame").length,
      paintTargets,
      eventSummary,
      note: "Trace event durations are grouped by type and can overlap. Passenger SVG paint and layout counts are compared with sampled frames."
    };
  } else {
    traceSummary = { available: false, reason: "Chromium returned no trace stream." };
  }
  await session.detach();
} catch (error) {
  traceSummary = { available: false, reason: String(error) };
}

// Simulate tab visibility through a configurable own property because headless Chromium
// does not expose Emulation.setPageVisibilityState in every supported build.
const visibilityProbe = await page.evaluate(async () => {
  const rig = document.getElementById("train-motion-layer");
  const readX = () => new DOMMatrixReadOnly(getComputedStyle(rig).transform).m41;
  let hidden = false;
  try {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  } catch (error) {
    return { supported: false, reason: String(error) };
  }
  const before = readX();
  hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  await new Promise(resolveWait => setTimeout(resolveWait, 140));
  const whileHidden = readX();
  hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  await new Promise(resolveWait => setTimeout(resolveWait, 180));
  const afterResume = readX();
  return { supported: true, before, whileHidden, afterResume };
});
if (visibilityProbe.supported) {
  assert.ok(Math.abs(visibilityProbe.whileHidden - visibilityProbe.before) < 0.1, "Train pauses while document is hidden");
  assert.ok(visibilityProbe.afterResume > visibilityProbe.whileHidden, "Train resumes without a position reset");
}

// Long steady-state soak: 60 seconds of continuous auto cruising, measured
// independently from the shorter traced sample and from the visual recording.
const longSession = await page.evaluate(async () => {
  const rig = document.getElementById("train-motion-layer");
  const readX = () => new DOMMatrixReadOnly(getComputedStyle(rig).transform).m41;
  const samples = [];
  const start = performance.now();
  const startX = readX();
  await new Promise(resolveSamples => {
    function sample(now) {
      samples.push({ t: now, x: readX() });
      if (now - start < 60000) requestAnimationFrame(sample);
      else resolveSamples();
    }
    requestAnimationFrame(sample);
  });
  const end = performance.now();
  const intervals = samples.slice(1).map((sample, i) => sample.t - samples[i].t);
  const sorted = [...intervals].sort((a, b) => a - b);
  const percentile = p => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
  const mean = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
  const deltas = samples.slice(1).map((sample, i) => sample.x - samples[i].x);
  const tasks = window.__trainLongTasks.filter(task =>
    task.startTime < end && task.startTime + task.duration > start
  );
  return {
    sampleCount: samples.length,
    durationMs: samples.length ? samples.at(-1).t - samples[0].t : 0,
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
await writeFile(resolve(artifacts, "train-animation-performance.json"), JSON.stringify({ longSession, traceSummary }, null, 2));
console.log("SOAK_DIAGNOSTIC", JSON.stringify(longSession));
assert.ok(longSession.sampleCount > 3000, "60 second soak collected continuous frame samples");
assert.ok(longSession.endX > longSession.startX, "Train continues moving throughout the soak");
assert.ok(longSession.averageFps >= 58, "60 second soak maintains the FPS target");
assert.ok(longSession.p95FrameIntervalMs <= 20, "60 second soak p95 remains within budget");
assert.ok(longSession.p99FrameIntervalMs <= 25, "60 second soak p99 remains within budget");
assert.equal(longSession.intervalsOver20ms, 0, "No frame intervals exceed 20 ms during soak");
assert.equal(longSession.longTaskCount, 0, "No long tasks overlap the 60 second soak");

await page.screenshot({ path: resolve(artifacts, "train-desktop.png"), fullPage: false });
// Measure the exact pair of adjacent animation frames surrounding the injected stall.
// The train loop is registered before this probe, so its transform is committed before
// each probe read in the same rendering frame.
const stallProbe = await page.evaluate(async () => {
  const motionLayer = document.getElementById("train-motion-layer");
  const readX = () => new DOMMatrixReadOnly(getComputedStyle(motionLayer).transform).m41;
  const before = await new Promise(resolveFrame => requestAnimationFrame(timestamp =>
    resolveFrame({ timestamp, x: readX() })
  ));
  const started = performance.now();
  while (performance.now() - started < 120) {}
  const after = await new Promise(resolveFrame => requestAnimationFrame(timestamp =>
    resolveFrame({ timestamp, x: readX() })
  ));
  return {
    beforeX: before.x,
    afterX: after.x,
    frameGapMs: after.timestamp - before.timestamp,
    delta: after.x - before.x
  };
});
const stallDelta = stallProbe.delta;
const rigScale = await page.evaluate(() => document.getElementById("train-rig").getBoundingClientRect().width / 920);
// Automatic cruise is 552 SVG units/s and one simulation step is capped at 100 ms.
const allowedStallDelta = 552 * rigScale * 0.1 + 0.5;
console.log("STALL_DIAGNOSTIC", JSON.stringify({ ...stallProbe, rigScale, allowedStallDelta }));
assert.ok(stallProbe.frameGapMs >= 110, "The injected main thread stall spans at least 110 ms");
assert.ok(stallDelta >= -0.1 && stallDelta <= allowedStallDelta,
  "One exact post stall animation frame respects the configured 100 ms movement cap");

const resizeBefore = await page.evaluate(() => {
  const runway = document.getElementById("runway");
  const x = new DOMMatrixReadOnly(getComputedStyle(document.getElementById("train-motion-layer")).transform).m41;
  return { x, travel: (runway.offsetHeight - innerHeight) * 1.5 };
});
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(250);
const mobile = await page.evaluate(() => {
  const wagons = document.getElementById("repo-wagons");
  const runway = document.getElementById("runway");
  const matrix = new DOMMatrixReadOnly(getComputedStyle(document.getElementById("train-motion-layer")).transform);
  return {
    width: innerWidth,
    height: innerHeight,
    trainX: matrix.m41,
    travel: (runway.offsetHeight - innerHeight) * 1.5,
    coaches: wagons.querySelectorAll(".repo-carriage-unit").length,
    wheels: wagons.querySelectorAll(".wheel-rot").length,
    couplings: wagons.querySelectorAll(".repo-carriage-coupler").length,
    links: wagons.querySelectorAll("a[href^='https://github.com/']").length
  };
});
assert.ok(Number.isFinite(mobile.trainX), "Train position remains finite after resize");
const resizeProgressDelta = Math.abs(mobile.trainX / mobile.travel - resizeBefore.x / resizeBefore.travel);
assert.ok(resizeProgressDelta < 0.002, "Resize preserves normalized train progress");
assert.equal(mobile.coaches, 85, "Coach count survives mobile resize");
assert.equal(mobile.wheels, 340, "Wheel count survives mobile resize");
assert.equal(mobile.couplings, 85, "Couplings survive mobile resize");
assert.equal(mobile.links, 85, "Repository links survive mobile resize");
await page.screenshot({ path: resolve(artifacts, "train-mobile.png"), fullPage: false });

// Separate visual recording for frame-by-frame inspection. It runs after the
// measured performance sample so video encoding cannot contaminate FPS results.
const visualContext = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  recordVideo: { dir: artifacts, size: { width: 1440, height: 900 } }
});
const visualPage = await visualContext.newPage();
await visualPage.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
await visualPage.waitForFunction(() =>
  document.querySelectorAll("#repo-wagons .repo-carriage-unit").length === 85
);
await visualPage.waitForTimeout(3300);
await visualPage.evaluate(() => {
  const runway = document.getElementById("runway");
  const top = runway.getBoundingClientRect().top + window.scrollY;
  window.scrollTo(0, top + 600);
});
await visualPage.waitForTimeout(4000);
await visualContext.close();

const performanceTarget = {
  targetFps: 60,
  minimumAverageFps: 58,
  maximumP95FrameIntervalMs: 20,
  maximumP99FrameIntervalMs: 25,
  averageFps: avgInterval ? 1000 / avgInterval : null,
  p95FrameIntervalMs: p95,
  p99FrameIntervalMs: p99,
  targetMet: !!avgInterval && 1000 / avgInterval >= 58 && p95 <= 20 && p99 <= 25 &&
    longSession.averageFps >= 58 && longSession.p95FrameIntervalMs <= 20 &&
    longSession.p99FrameIntervalMs <= 25 && longSession.intervalsOver20ms === 0 &&
    longSession.longTaskCount === 0
};
const report = {
  result: performanceTarget.targetMet ? "passed" : "performance_target_not_met",
  performanceTarget,
  longSession,
  environment: {
    browser: await browser.version(),
    viewport: runwayInfo,
    execution: "GitHub Actions headless Chromium",
    displayRefreshRate: "Not directly selectable or independently verified in headless CI"
  },
  sourceChecks,
  refreshModel,
  refreshModelSpreadSvgUnits: modelSpread,
  browser: {
    sampleCount: motion.samples.length,
    durationMs: motion.samples.length ? motion.samples[motion.samples.length - 1].t - motion.samples[0].t : null,
    averageFps: avgInterval ? 1000 / avgInterval : null,
    frameIntervalMs: { p50, p95, p99, max: maxInterval, mean: avgInterval },
    onePercentLowFpsEstimate: p99 ? 1000 / p99 : null,
    intervalsOver20ms: intervals.filter(value => value > 20).length,
    intervalsOver33ms: intervals.filter(value => value > 33).length,
    longTaskCount: baselineLongTasks.length,
    longTaskDurationMs: baselineLongTaskDuration,
    longTasksOutsideSampleCount: motion.longTasksOutsideSampleCount,
    sampleLongTasks: baselineLongTasks,
    maxNormalTrainDeltaCssPx: deltas.length ? Math.max(...deltas) : null,
    normalCruiseTrainDeltaCssPx: motion.endX - motion.startX,
    injected120msStallTrainDeltaCssPx: stallDelta
  },
  initialTrainX,
  structure,
  scrollScenarios,
  traceSummary,
  visibilityProbe,
  mobile,
  pageErrors
};
await writeFile(resolve(artifacts, "train-animation-report.json"), JSON.stringify(report, null, 2));
await browser.close();
await new Promise(resolveClose => server.close(resolveClose));
assert.deepEqual(pageErrors, [], "No page errors or console errors");
assert.ok(traceSummary.available, "Chromium paint trace must be available: " + (traceSummary.reason || "unknown trace error"));
assert.ok(traceSummary.sampledFrames > 0, "Chromium trace must contain sampled frames");
assert.ok(traceSummary.passengerSvgPaintCount <= Math.max(4, Math.ceil(traceSummary.sampledFrames * 0.05)),
  "Independent passenger coach SVGs must remain retained instead of repainting every train frame: " + traceSummary.passengerSvgPaintCount + "/" + traceSummary.sampledFrames);
assert.ok(traceSummary.layoutCount <= Math.max(20, Math.ceil(traceSummary.sampledFrames * 0.2)),
  "Train translation must not trigger layout on nearly every frame: " + traceSummary.layoutCount + "/" + traceSummary.sampledFrames);
assert.ok(performanceTarget.targetMet,
  "60 FPS performance target not met: " + JSON.stringify(performanceTarget));
console.log(JSON.stringify(report, null, 2));
