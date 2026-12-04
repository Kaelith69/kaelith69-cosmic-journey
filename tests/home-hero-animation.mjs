import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml"
};

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    const relative = pathname === "/" ? "index.html" : pathname.slice(1);
    const file = resolve(root, relative);
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end();
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      "content-type": mime[extname(file)] || "application/octet-stream",
      "cache-control": "no-store"
    });
    response.end(await readFile(file));
  } catch {
    response.writeHead(404).end();
  }
});

await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
const baseUrl = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  headless: true,
  args: ["--disable-dev-shm-usage"],
  ...(process.env.PLAYWRIGHT_BROWSER_CHANNEL ? { channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL } : {})
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(String(error)));
  await page.addInitScript(() => {
    window.__pageRevealedCount = 0;
    window.__heroTransformAtReveal = null;
    window.addEventListener("kaelith:page-revealed", () => {
      window.__pageRevealedCount++;
      window.__heroTransformAtReveal = document.querySelector(".hero h1 .fall-object")?.style.transform || null;
    });
  });

  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("cj-loading-visible") &&
    document.querySelectorAll(".hero h1 .fall-object").length === 7,
    { timeout: 15000 }
  );

  const initial = await page.evaluate(() => ({
    transform: document.querySelector(".hero h1 .fall-object")?.style.transform,
    revealCount: window.__pageRevealedCount,
    loaderVisible: document.documentElement.classList.contains("cj-loading-visible")
  }));
  assert.ok(initial.transform?.includes("translate3d(0px, -"), "Hero letters are staged above their resting position");
  assert.equal(initial.revealCount, 0, "The hero does not start before the initial loader clears");

  await page.waitForTimeout(850);
  const behindLoader = await page.evaluate(() => ({
    transform: document.querySelector(".hero h1 .fall-object")?.style.transform,
    revealCount: window.__pageRevealedCount,
    loaderVisible: document.documentElement.classList.contains("cj-loading-visible"),
    loaderVisibility: getComputedStyle(document.querySelector(".cj-progress-loader")).visibility
  }));
  assert.equal(behindLoader.loaderVisible, true, "The initial entry loader is still covering the page during its progress animation");
  assert.equal(behindLoader.loaderVisibility, "visible", "The entry loader is actually visible");
  assert.equal(behindLoader.revealCount, 0, "No page reveal event is sent while the loader is visible");
  assert.equal(behindLoader.transform, initial.transform, "Letters remain staged instead of falling invisibly behind the loader");

  await page.waitForFunction(() =>
    !document.documentElement.classList.contains("cj-loading-visible") &&
    !document.documentElement.classList.contains("cj-loading-dismiss") &&
    window.__pageRevealedCount === 1,
    { timeout: 10000 }
  );

  await page.waitForFunction(() => {
    const first = document.querySelector(".hero h1 .fall-object");
    return first && first.style.transform !== "";
  }, { timeout: 5000 });
  await page.waitForTimeout(900);

  const visibleAnimation = await page.evaluate(() => {
    const first = document.querySelector(".hero h1 .fall-object");
    const canvas = document.querySelector(".hero-physics-shadow");
    const context = canvas?.getContext("2d");
    let nonTransparentSamples = 0;
    let pixelHash = 2166136261;
    if (context && canvas.width && canvas.height) {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      for (let index = 3; index < pixels.length; index += 32) {
        const alpha = pixels[index];
        if (alpha > 8) nonTransparentSamples++;
        pixelHash = Math.imul(pixelHash ^ alpha, 16777619);
      }
    }
    return {
      transform: first?.style.transform,
      canvasWidth: canvas?.width || 0,
      canvasHeight: canvas?.height || 0,
      nonTransparentSamples,
      pixelHash,
      revealCount: window.__pageRevealedCount
    };
  });
  assert.ok(visibleAnimation.transform && visibleAnimation.transform !== initial.transform, "Hero letters begin falling after the page is revealed");
  assert.ok(visibleAnimation.canvasWidth > 0 && visibleAnimation.canvasHeight > 0, "The floor shadow canvas is initialized");
  assert.ok(visibleAnimation.nonTransparentSamples > 0, "Projected letter shadows enter the visible hero canvas during the fall");
  assert.equal(visibleAnimation.revealCount, 1, "The initial page reveal is announced exactly once");

  const skipPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const skipErrors = [];
  skipPage.on("pageerror", error => skipErrors.push(String(error)));
  await skipPage.addInitScript(() => {
    sessionStorage.setItem("cj-skip-entry-loader", "1");
    window.__pageRevealedCount = 0;
    window.__heroTransformAtReveal = null;
    window.addEventListener("kaelith:page-revealed", () => {
      window.__pageRevealedCount++;
      window.__heroTransformAtReveal = document.querySelector(".hero h1 .fall-object")?.style.transform || null;
    });
  });
  await skipPage.goto(baseUrl + "/index.html?internal-navigation=1", { waitUntil: "domcontentloaded", timeout: 45000 });
  await skipPage.waitForFunction(() => window.__pageRevealedCount === 1, { timeout: 10000 });
  await skipPage.waitForFunction(() => {
    const first = document.querySelector(".hero h1 .fall-object");
    return first && window.__heroTransformAtReveal &&
      first.style.transform !== window.__heroTransformAtReveal &&
      !document.documentElement.classList.contains("cj-loading-visible");
  }, { timeout: 5000 });
  const skippedLoader = await skipPage.evaluate(() => ({
    revealCount: window.__pageRevealedCount,
    loaderVisible: document.documentElement.classList.contains("cj-loading-visible"),
    transform: document.querySelector(".hero h1 .fall-object")?.style.transform
  }));
  assert.equal(skippedLoader.revealCount, 1, "Navigation that skips the entry loader still starts the hero animation");
  assert.equal(skippedLoader.loaderVisible, false, "The navigation skip path does not display the entry loader");
  assert.ok(skippedLoader.transform && skippedLoader.transform !== initial.transform, "The hero begins falling on the loader skip path");
  assert.deepEqual(skipErrors, [], "The loader skip path has no uncaught JavaScript errors");
  assert.deepEqual(pageErrors, [], "The initial entry path has no uncaught JavaScript errors");

  console.log(JSON.stringify({
    result: "passed",
    browser: await browser.version(),
    initial,
    behindLoader,
    visibleAnimation,
    skippedLoader,
    pageErrors,
    skipErrors
  }, null, 2));

  await skipPage.close();
  await page.close();
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
