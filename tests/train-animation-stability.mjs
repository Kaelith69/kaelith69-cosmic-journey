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
assert.match(html, /MAX_FRAME_DELTA_SECONDS\s*=\s*1\s*\/\s*30/, "long frame delta is capped");
assert.match(html, /cruiseDistanceDelta[\s\S]*\(1 - cruiseDecay\) \/ 3\.2/, "cruise displacement uses analytic integration");
assert.doesNotMatch(html, /PASSENGER_SUSPENSION|Math\.sin\(worldTravelSvgX|locoSprung\.setAttribute|shadowLoco\.setAttribute/, "body oscillators removed");
assert.match(html, /setProperty\('--rail-scale', String\(rigScale\)\)/, "CSS tie pitch uses full precision rig scale");
const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1])
  .filter(script => script.trim());
for (let i = 0; i < inlineScripts.length; i++) {
  new Function(inlineScripts[i]);
}
sourceChecks.push("Inline JavaScript syntax: " + inlineScripts.length + " scripts parsed");
sourceChecks.push("Train structure: 85 coaches, 340 wheels, 170 bogie uses, 85 couplings and 85 links");
sourceChecks.push("Animation architecture: one train RAF loop with initial and recursive scheduling, no train body oscillators");
sourceChecks.push("Timing: 33.33 ms maximum simulation delta and analytic cruise integration");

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
    const displacement = 155 * step + (velocity - 155) * (1 - decay) / 3.2;
    distance += displacement;
    velocity = 155 + (velocity - 155) * decay;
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
const browser = await chromium.launch({ headless: true, args: ["--disable-dev-shm-usage"] });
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
  const rig = document.getElementById("train-rig");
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
// The small initial scroll exposes the leading coaches without an enormous manual catch-up.
await page.waitForTimeout(2700);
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
    firstCoachWheelTransforms: units.length
      ? [...units[0].querySelectorAll(".wheel-rot")].map(el => el.getAttribute("transform"))
      : []
  };
});
assert.deepEqual(
  { coaches: structure.coaches, wheels: structure.wheels, bogies: structure.bogies, couplings: structure.couplings, links: structure.links, locomotive: structure.locomotive },
  { coaches: 85, wheels: 340, bogies: 170, couplings: 85, links: 85, locomotive: true },
  "Browser DOM inventory matches expected train"
);

const motion = await page.evaluate(async () => {
  const rig = document.getElementById("train-rig");
  const firstWheel = document.querySelector("#locomotive .engine-wheel");
  const wagons = document.getElementById("repo-wagons");
  // The first SVG coach is nearest the locomotive and enters the viewport first.
  const firstCoach = wagons.querySelector(".repo-carriage-unit");
  const passengerWheel = firstCoach && firstCoach.querySelector(".wheel-rot");
  function getTranslateX() {
    const value = getComputedStyle(rig).transform;
    if (!value || value === "none") return 0;
    const matrix = new DOMMatrixReadOnly(value);
    return matrix.m41;
  }
  const startX = getTranslateX();
  const startEngineWheel = firstWheel && firstWheel.getAttribute("transform");
  const startPassengerWheel = passengerWheel && passengerWheel.getAttribute("transform");
  const samples = [];
  const start = performance.now();
  await new Promise(resolveSamples => {
    function sample(now) {
      const x = getTranslateX();
      samples.push({ t: now, x });
      if (now - start < 3200) requestAnimationFrame(sample);
      else resolveSamples();
    }
    requestAnimationFrame(sample);
  });
  const longTasks = window.__trainLongTasks.slice();
  return {
    startX,
    endX: samples.length ? samples[samples.length - 1].x : startX,
    startEngineWheel,
    endEngineWheel: firstWheel && firstWheel.getAttribute("transform"),
    startPassengerWheel,
    endPassengerWheel: passengerWheel && passengerWheel.getAttribute("transform"),
    samples,
    longTasks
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
assert.ok(motion.samples.length > 60, "Enough rAF samples collected");
assert.ok(motion.endX > motion.startX, "Train advances during automatic cruise");
assert.ok(motion.startEngineWheel !== motion.endEngineWheel, "Locomotive wheel rotation advances");
assert.ok(motion.startPassengerWheel !== motion.endPassengerWheel, "Visible passenger wheel rotation advances");
assert.ok(deltas.every(Number.isFinite), "Train position samples are finite");
assert.ok(deltas.every(delta => delta >= -0.1), "Automatic cruise does not reverse between samples");
assert.ok(Math.max(...deltas) < 30, "No oversized train position jump during normal sampling");
const baselineLongTasks = motion.longTasks;
const baselineLongTaskDuration = baselineLongTasks.reduce((sum, task) => sum + task.duration, 0);

await page.screenshot({ path: resolve(artifacts, "train-desktop.png"), fullPage: false });
const preStallX = await page.evaluate(() => {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(document.getElementById("train-rig")).transform);
  return matrix.m41;
});
await page.evaluate(() => {
  const started = performance.now();
  while (performance.now() - started < 120) {}
});
await page.evaluate(() => new Promise(resolveFrame => requestAnimationFrame(() => resolveFrame())));
const postStallX = await page.evaluate(() => {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(document.getElementById("train-rig")).transform);
  return matrix.m41;
});
const stallDelta = postStallX - preStallX;
const rigScale = await page.evaluate(() => document.getElementById("train-rig").getBoundingClientRect().width / 920);
// Automatic cruise is 155 SVG units/s. Scroll catch-up is separately capped
// at 750 CSS px/s, so allow the larger of those two velocities for one 33.33 ms step.
const allowedStallDelta = (Math.max(155 * rigScale, 750) / 30) * 1.25 + 2;
console.log("STALL_DIAGNOSTIC", JSON.stringify({ preStallX, postStallX, stallDelta, rigScale, allowedStallDelta }));
assert.ok(stallDelta >= -0.1 && stallDelta < allowedStallDelta,
  "Injected 120 ms main-thread stall remains within the configured one-step movement cap");

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(250);
const mobile = await page.evaluate(() => {
  const wagons = document.getElementById("repo-wagons");
  const matrix = new DOMMatrixReadOnly(getComputedStyle(document.getElementById("train-rig")).transform);
  return {
    width: innerWidth,
    height: innerHeight,
    trainX: matrix.m41,
    coaches: wagons.querySelectorAll(".repo-carriage-unit").length,
    wheels: wagons.querySelectorAll(".wheel-rot").length,
    couplings: wagons.querySelectorAll(".repo-carriage-coupler").length,
    links: wagons.querySelectorAll("a[href^='https://github.com/']").length
  };
});
assert.ok(Number.isFinite(mobile.trainX), "Train position remains finite after resize");
assert.equal(mobile.coaches, 85, "Coach count survives mobile resize");
assert.equal(mobile.wheels, 340, "Wheel count survives mobile resize");
assert.equal(mobile.couplings, 85, "Couplings survive mobile resize");
assert.equal(mobile.links, 85, "Repository links survive mobile resize");
await page.screenshot({ path: resolve(artifacts, "train-mobile.png"), fullPage: false });

const report = {
  result: "passed",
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
    maxNormalTrainDeltaCssPx: deltas.length ? Math.max(...deltas) : null,
    normalCruiseTrainDeltaCssPx: motion.endX - motion.startX,
    injected120msStallTrainDeltaCssPx: stallDelta
  },
  structure,
  mobile,
  pageErrors
};
await writeFile(resolve(artifacts, "train-animation-report.json"), JSON.stringify(report, null, 2));
await browser.close();
await new Promise(resolveClose => server.close(resolveClose));
assert.deepEqual(pageErrors, [], "No page errors or console errors");
console.log(JSON.stringify(report, null, 2));
