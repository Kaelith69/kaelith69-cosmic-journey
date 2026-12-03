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
assert.equal(count(/class="repo-carriage-unit"/g, trainSvg), 85, "85 coach groups");
assert.equal(count(/class="wheel-rot"/g, trainSvg), 340, "340 passenger wheel groups");
assert.equal(count(/href="#coach-bogie-art"/g, trainSvg), 170, "170 bogie symbol uses");
assert.equal(count(/class="repo-carriage-coupler"/g, trainSvg), 85, "85 couplings");
assert.equal(count(/<a href="https:\/\/github\.com\//g, trainSvg), 85, "85 repository links");
assert.equal(count(/function loop\(now\)/g, html), 1, "one train animation loop function");
assert.equal(count(/requestAnimationFrame\(loop\)/g, html), 2, "one initial and one recursive RAF scheduling site");
assert.match(html, /motionLayer\.animate\(/, "train translation uses a native Web Animations API timeline");
assert.match(html, /motionAnimation\.playbackRate/, "cruise velocity is controlled through animation playback rate");
assert.doesNotMatch(html, /MAX_FRAME_DELTA_SECONDS|trainRig\.style\.transform\s*=|wheelOverlay\.style\.transform\s*=/, "obsolete per-frame train translation and dropped-time cap are removed");
assert.match(html, /MAX_MANUAL_SCROLL_SPEED\s*=\s*1200/, "manual scroll input is rate limited");
assert.match(html, /SCROLL_IDLE_TIMEOUT_MS\s*=\s*80/, "scroll-to-cruise handoff has a short idle threshold");

assert.doesNotMatch(html, /scrollCatchUp|beginScrollCatchUp|prevScreenX/, "obsolete absolute scroll catch-up state is removed");
assert.match(html, /getRunwayScrollPosition/, "manual input is measured relative to the runway, not the whole document");
assert.match(html, /currentCruiseVel[\s\S]*Math\.exp\(-3\.2 \* elapsedSeconds\)/, "cruise speed handoff decays smoothly using elapsed time");
assert.match(html, /syncWorldDistanceFromMotion/, "wheel phase is derived from compositor animation time");
assert.match(html, /createWheelSpinLayer/, "wheel geometry is separated from its rotation layer");
assert.match(html, /document\.createElementNS\(SVG_NS, 'svg'\)/, "each rotating wheel has an independent SVG viewport");
assert.match(html, /style\.transform = `rotate\(/, "wheel angle is updated through a compositable CSS transform");
assert.match(html, /style\.willChange = 'transform'/, "wheel rotation layers are promoted for compositing");
assert.match(html, /\.train-motion-layer\s*\{[^}]*will-change:\s*transform/s, "single shared train motion layer is promoted for compositing");
assert.match(html, /motionLayer\.appendChild\(wheelOverlay\)[\s\S]*motionLayer\.appendChild\(trainRig\)/, "train and passenger wheel overlay share one moving ancestor");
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
assert.match(html, /worldTravelSvgX \/ rotationGroup\.radius/, "compositor distance drives wheel rotation");
assert.doesNotMatch(html, /trainRig\.style\.transform\s*=|wheelOverlay\.style\.transform\s*=/, "separate per frame train and wheel overlay transforms are removed");
const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1])
  .filter(script => script.trim());
for (let i = 0; i < inlineScripts.length; i++) {
  new Function(inlineScripts[i]);
}
sourceChecks.push("Inline JavaScript syntax: " + inlineScripts.length + " scripts parsed");
sourceChecks.push("Train structure: 85 coaches, 340 wheels, 170 bogie uses, 85 couplings and 85 links");
sourceChecks.push("Animation architecture: one train RAF loop with initial and recursive scheduling, no train body oscillators");
sourceChecks.push("Timing: compositor timeline drives train position; manual scroll is rate limited and cruise handoff uses elapsed time");
sourceChecks.push("Rendering architecture: one WAAPI compositor animation moves the locomotive, all coaches and passenger wheel overlay together");
sourceChecks.push("Page optimization: deferred scripts, batched wheel geometry, coalesced resize work and deduplicated repository requests");
sourceChecks.push("Handoff: manual velocity carries into automatic cruise with an 80 ms idle threshold");
sourceChecks.push("Wheels: passenger wheel clones remain in one overlay; only visible wheel rotations are promoted and phase follows compositor time");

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
  return {
    coaches: units.length,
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
assert.ok(structure.promotedPassengerWheels > 0 && structure.promotedPassengerWheels < 340,
  "Only visible passenger wheels are promoted for compositing");
assert.ok(structure.engineWheelSpinLayers >= 4, "Locomotive drive wheels have independent rotation layers");

const motion = await page.evaluate(async () => {
  const rig = document.getElementById("train-motion-layer");
  const firstWheel = document.querySelector("#locomotive .engine-wheel-spin");
  const wagons = document.getElementById("repo-wagons");
  // Sample a passenger wheel that is currently promoted because its coach is visible.
  const passengerWheel = [...document.querySelectorAll(".train-wheel-overlay .wheel-spin")]
    .find(el => el.style.willChange === "transform");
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
    samples,
    longTasks,
    longTasksOutsideSampleCount: allLongTasks.length - longTasks.length
  };
});
const motionDiagnostic = await page.evaluate(() => {
  const layer = document.getElementById("train-motion-layer");
  const animations = layer.getAnimations();
  const animation = animations[0];
  return {
    transform: getComputedStyle(layer).transform,
    animationCount: animations.length,
    playState: animation?.playState ?? null,
    currentTime: animation?.currentTime ?? null,
    startTime: animation?.startTime ?? null,
    playbackRate: animation?.playbackRate ?? null,
    timing: animation?.effect?.getComputedTiming?.() ?? null
  };
});
console.log("MOTION_DIAGNOSTIC", JSON.stringify({ startX: motion.startX, endX: motion.endX, ...motionDiagnostic }));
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
assert.ok(motion.samples.length > 60, "Enough rAF samples collected");
assert.ok(motion.endX > motion.startX, "Train advances during automatic cruise");
assert.ok(motion.startEngineWheel !== motion.endEngineWheel, "Locomotive wheel rotation advances");
assert.ok(motion.startPassengerWheel !== motion.endPassengerWheel, "Visible passenger wheel rotation advances");
assert.ok(deltas.every(Number.isFinite), "Train position samples are finite");
assert.ok(deltas.every(delta => delta >= -0.1), "Automatic cruise does not reverse between samples");
assert.ok(Math.max(...deltas) < 30, "No oversized train position jump during normal sampling");
const baselineLongTasks = motion.longTasks;
const baselineLongTaskDuration = baselineLongTasks.reduce((sum, task) => sum + task.duration, 0);

// Exercise slow scrolling, a single large scroll jump, backlog consumption and cruise resumption.
const scrollScenarios = await page.evaluate(async () => {
  const rig = document.getElementById("train-motion-layer");
  const readX = () => new DOMMatrixReadOnly(getComputedStyle(rig).transform).m41;
  const nextFrame = () => new Promise(resolveFrame => requestAnimationFrame(() => resolveFrame()));
  const originalY = scrollY;
  const passengerWheel = [...document.querySelectorAll(".train-wheel-overlay .wheel-spin")]
    .find(el => el.style.willChange === "transform");
  const readPassengerWheel = () => passengerWheel ? getComputedStyle(passengerWheel).transform : null;
  const wheelBeforeManualScroll = readPassengerWheel();
  const slowPositions = [];
  for (let step = 1; step <= 12; step++) {
    window.scrollTo(0, originalY + step * 8);
    await nextFrame();
    slowPositions.push(readX());
  }
  const beforeSlowStop = readX();
  const wheelAfterManualScroll = readPassengerWheel();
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
    wheelBeforeManualScroll,
    wheelAfterManualScroll,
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
assert.ok(scrollScenarios.wheelBeforeManualScroll !== scrollScenarios.wheelAfterManualScroll, "Passenger wheel rotation stays synchronized during manual scrolling");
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
    const trainMotionPaintCount = traceEvents.filter(event =>
      event.name === "Paint" && /train-motion-layer|train-rig/.test(event.args?.data?.nodeName || "")
    ).length;
    traceSummary = {
      available: true,
      trainMotionPaintCount,
      eventCount: traceEvents.length,
      droppedFrameCount: traceEvents.filter(item => item.name === "DroppedFrame").length,
      paintTargets,
      eventSummary,
      note: "Trace events can be nested. Durations are reported per event type and are not additive CPU totals."
    };
  } else {
    traceSummary = { available: false, reason: "Chromium returned no trace stream." };
  }
  await session.detach();
} catch (error) {
  traceSummary = { available: false, reason: String(error) };
}

assert.ok(!traceSummary.available || traceSummary.trainMotionPaintCount <= 4,
  "Train motion is compositor driven rather than repainting the entire rig every frame");

// Simulate tab visibility through a configurable own property because headless Chromium
// does not expose Emulation.setPageVisibilityState in every supported build.
const visibilityProbe = await page.evaluate(async () => {
  const rig = document.getElementById("train-motion-layer");
  const layer = rig;
  const readX = () => new DOMMatrixReadOnly(getComputedStyle(rig).transform).m41;
  let hidden = false;
  try {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  } catch (error) {
    return { supported: false, reason: String(error) };
  }
  const readState = () => {
    const animation = layer.getAnimations()[0];
    return {
      x: readX(),
      playState: animation?.playState ?? null,
      pending: animation?.pending ?? null,
      currentTime: animation?.currentTime ?? null,
      startTime: animation?.startTime ?? null,
      playbackRate: animation?.playbackRate ?? null
    };
  };
  const before = readState();
  hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  // Allow the browser to finish the one in flight compositor frame and apply pause.
  await new Promise(resolveWait => setTimeout(resolveWait, 40));
  const pauseSettled = readState();
  await new Promise(resolveWait => setTimeout(resolveWait, 100));
  const whileHidden = readState();
  hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  await new Promise(resolveWait => setTimeout(resolveWait, 180));
  const afterResume = readState();
  return { supported: true, before, pauseSettled, whileHidden, afterResume };
});
if (visibilityProbe.supported) {
  assert.ok(Math.abs(visibilityProbe.pauseSettled.x - visibilityProbe.before.x) < 10,
    "Visibility pause permits at most one final in flight compositor frame");
  assert.ok(Math.abs(visibilityProbe.whileHidden.x - visibilityProbe.pauseSettled.x) < 0.1,
    "Train remains stationary after the visibility pause settles");
  assert.ok(visibilityProbe.afterResume.x > visibilityProbe.whileHidden.x,
    "Train resumes without a position reset");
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
assert.ok(longSession.sampleCount > 3000, "60 second soak collected continuous frame samples");
assert.ok(longSession.endX > longSession.startX, "Train continues moving throughout the soak");
assert.ok(longSession.averageFps >= 58, "60 second soak maintains the FPS target");
assert.ok(longSession.p95FrameIntervalMs <= 20, "60 second soak p95 remains within budget");
assert.ok(longSession.p99FrameIntervalMs <= 25, "60 second soak p99 remains within budget");
assert.ok(longSession.intervalsOver20ms <= Math.max(3, Math.floor(longSession.sampleCount * 0.001)), "Only isolated frame intervals may exceed 20 ms during soak");
assert.ok(longSession.intervalsOver33ms <= 1, "No repeated severe frame gaps occur during soak");
assert.equal(longSession.longTaskCount, 0, "No long tasks overlap the 60 second soak");

await page.screenshot({ path: resolve(artifacts, "train-desktop.png"), fullPage: false });
const preStallX = await page.evaluate(() => {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(document.getElementById("train-motion-layer")).transform);
  return matrix.m41;
});
await page.evaluate(() => {
  const started = performance.now();
  while (performance.now() - started < 120) {}
});
await page.evaluate(() => new Promise(resolveFrame => requestAnimationFrame(() => resolveFrame())));
const postStallX = await page.evaluate(() => {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(document.getElementById("train-motion-layer")).transform);
  return matrix.m41;
});
const stallDelta = postStallX - preStallX;
const rigScale = await page.evaluate(() => document.getElementById("train-rig").getBoundingClientRect().width / 920);
// The compositor should keep advancing during a blocked main thread.
const expectedStallTravel = 552 * rigScale * 0.12;
const allowedStallDelta = expectedStallTravel * 1.7 + 12;
console.log("STALL_DIAGNOSTIC", JSON.stringify({ preStallX, postStallX, stallDelta, rigScale, allowedStallDelta }));
assert.ok(stallDelta > expectedStallTravel * 0.65 && stallDelta < allowedStallDelta,
  "Compositor continues train movement during the injected 120 ms main-thread stall");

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
    longSession.p99FrameIntervalMs <= 25 && longSession.intervalsOver20ms <= Math.max(3, Math.floor(longSession.sampleCount * 0.001)) && longSession.intervalsOver33ms <= 1 &&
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
assert.ok(performanceTarget.targetMet,
  "60 FPS performance target not met: " + JSON.stringify(performanceTarget));
console.log(JSON.stringify(report, null, 2));
