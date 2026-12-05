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
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(String(error)));
  await page.addInitScript(() => {
    window.__pageRevealedCount = 0;
    window.addEventListener("kaelith:page-revealed", () => window.__pageRevealedCount++);
  });

  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("cj-loading-visible") &&
    document.querySelectorAll(".hero h1 .fall-object").length === 7,
    { timeout: 15000 }
  );

  const initial = await page.evaluate(() => {
    const body = document.querySelector(".hero h1 .fall-object");
    const glyph = document.querySelector(".hero h1 .fall-letter");
    const rect = glyph?.getBoundingClientRect();
    return {
      transform: body?.style.transform,
      glyphRect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
      revealCount: window.__pageRevealedCount,
      loaderVisible: document.documentElement.classList.contains("cj-loading-visible")
    };
  });
  assert.ok(
    initial.glyphRect && initial.glyphRect.width > 0 && initial.glyphRect.height > 0 &&
    initial.glyphRect.y >= 0 && initial.glyphRect.y < 900,
    "Home hero letters stay in their visible starting position while the entry loader runs"
  );
  assert.equal(initial.revealCount, 0, "Home hero waits for the first entry loader");

  await page.waitForFunction(() =>
    !document.documentElement.classList.contains("cj-loading-visible") &&
    !document.documentElement.classList.contains("cj-loading-dismiss") &&
    window.__pageRevealedCount === 1,
    { timeout: 15000 }
  );
  await page.waitForTimeout(900);

  const visibleAnimation = await page.evaluate(() => {
    const first = document.querySelector(".hero h1 .fall-object");
    const canvas = document.querySelector(".hero-physics-shadow");
    const context = canvas?.getContext("2d");
    let nonTransparentSamples = 0;
    if (context && canvas.width && canvas.height) {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      for (let index = 3; index < pixels.length; index += 32) {
        if (pixels[index] > 8) nonTransparentSamples++;
      }
    }
    return {
      transform: first?.style.transform,
      canvasWidth: canvas?.width || 0,
      canvasHeight: canvas?.height || 0,
      nonTransparentSamples,
      revealCount: window.__pageRevealedCount
    };
  });
  assert.notEqual(visibleAnimation.transform, initial.transform, "Home hero letters fall after the entry loader");
  assert.ok(visibleAnimation.canvasWidth > 0 && visibleAnimation.canvasHeight > 0, "Home floor shadow canvas is initialized");
  assert.ok(visibleAnimation.nonTransparentSamples > 0, "Moving letter shadows are rendered");

  await page.locator('a[href="work.html"]').first().click();
  await page.waitForURL("**/work.html", { timeout: 10000 });
  const workPage = await page.evaluate(() => ({
    loaderPresent: Boolean(document.querySelector(".cj-progress-loader")),
    loaderVisible: document.documentElement.classList.contains("cj-loading-visible"),
    busy: document.querySelector("main")?.getAttribute("aria-busy") || null
  }));
  assert.deepEqual(workPage, { loaderPresent: false, loaderVisible: false, busy: null }, "Internal navigation to another page has no smiley loader or artificial busy state");

  await page.locator('a[href="index.html"]').first().click();
  await page.waitForURL("**/index.html", { timeout: 10000 });
  await page.waitForFunction(() => {
    const first = document.querySelector(".hero h1 .fall-object");
    const match = first?.style.transform.match(/translate3d\(0,\s*(-?[\d.]+)px,\s*0\)/);
    return match && Number(match[1]) < -100 &&
      !document.documentElement.classList.contains("cj-loading-visible");
  }, { timeout: 10000 });
  const returnHome = await page.evaluate(() => ({
    loaderPresent: Boolean(document.querySelector(".cj-progress-loader")),
    loaderVisible: document.documentElement.classList.contains("cj-loading-visible"),
    revealCount: window.__pageRevealedCount,
    transform: document.querySelector(".hero h1 .fall-object")?.style.transform
  }));
  assert.equal(returnHome.loaderPresent, false, "Returning home in the same session does not replay the entry loader");
  assert.equal(returnHome.loaderVisible, false, "Returning home has no transition overlay");
  assert.ok(returnHome.transform, "Home hero animation is initialized on native navigation");
  assert.deepEqual(pageErrors, [], "Navigation and animation paths have no uncaught JavaScript errors");

  console.log(JSON.stringify({
    result: "passed",
    browser: await browser.version(),
    initial,
    visibleAnimation,
    workPage,
    returnHome,
    pageErrors
  }, null, 2));

  await context.close();
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
