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

const inspectHero = () => {
  const heading = document.querySelector("#hero-title");
  const hero = document.querySelector(".hero");
  const word = heading?.querySelector(".hero-word");
  const glyphs = [...(heading?.querySelectorAll(".fall-letter") || [])];
  const first = glyphs[0];
  const rect = first?.getBoundingClientRect();
  const headingRect = heading?.getBoundingClientRect();
  const heroRect = hero?.getBoundingClientRect();
  const centerX = rect ? rect.left + rect.width / 2 : 0;
  const centerY = rect ? rect.top + rect.height / 2 : 0;
  const hit = rect ? document.elementFromPoint(centerX, centerY) : null;
  const style = first ? getComputedStyle(first) : null;
  return {
    text: heading?.innerText || "",
    headingText: heading?.textContent || "",
    fallStarted: heading?.dataset.physicsFallStarted === "true",
    glyphCount: glyphs.length,
    headingRect: headingRect && { x: headingRect.x, y: headingRect.y, width: headingRect.width, height: headingRect.height },
    heroRect: heroRect && { x: heroRect.x, y: heroRect.y, width: heroRect.width, height: heroRect.height },
    glyphRect: rect && { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    intersectsViewport: Boolean(rect && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth),
    visibleStyle: Boolean(style && style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) > 0 && style.color !== "rgba(0, 0, 0, 0)"),
    glyphColor: style?.color || null,
    glyphTransform: first?.parentElement?.style.transform || null,
    topElementAtGlyph: hit ? { tag: hit.tagName, className: typeof hit.className === "string" ? hit.className : "", insideHeading: Boolean(hit.closest("#hero-title")) } : null,
    loaderVisible: document.documentElement.classList.contains("cj-loading-visible"),
    loaderDismiss: document.documentElement.classList.contains("cj-loading-dismiss"),
    canvas: (() => {
      const node = document.querySelector(".hero-physics-shadow");
      return node ? { width: node.width, height: node.height, zIndex: getComputedStyle(node).zIndex } : null;
    })(),
    contentZIndex: getComputedStyle(document.querySelector(".hero-content")).zIndex,
    headingZIndex: getComputedStyle(heading).zIndex
  };
};

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  await context.addInitScript(() => {
    try { sessionStorage.removeItem("cj-home-entry-loader-shown"); } catch (_) {}
    window.__reveals = 0;
    window.addEventListener("kaelith:page-revealed", () => window.__reveals++);
  });

  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || String(error)));

  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForFunction(() => document.querySelectorAll("#hero-title .fall-letter").length === 7, null, { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  const duringLoader = await page.evaluate(inspectHero);

  await page.waitForFunction(() =>
    !document.documentElement.classList.contains("cj-loading-visible") &&
    !document.documentElement.classList.contains("cj-loading-dismiss"),
  null, { timeout: 15000 });
  await page.waitForTimeout(1600);
  const afterReveal = await page.evaluate(inspectHero);
  const revealCount = await page.evaluate(() => window.__reveals);

  const mobile = await context.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded", timeout: 45000 });
  await mobile.evaluate(() => document.fonts.ready);
  await mobile.waitForTimeout(6500);
  const mobileState = await mobile.evaluate(inspectHero);

  console.log(JSON.stringify({
    result: "diagnostic",
    browser: await browser.version(),
    duringLoader,
    afterReveal,
    revealCount,
    mobileState,
    pageErrors
  }, null, 2));

  assert.equal(duringLoader.glyphCount, 7, "All seven title glyphs are initialized");
  assert.ok(duringLoader.visibleStyle && duringLoader.intersectsViewport, "Title remains visible in layout during loader");
  assert.equal(afterReveal.glyphCount, 7, "All seven title glyphs remain after reveal");
  assert.ok(afterReveal.visibleStyle && afterReveal.intersectsViewport, "Title remains visible in layout after reveal");
  assert.equal(afterReveal.fallStarted, true, "The physics animation starts after the page reveal");
  assert.equal(afterReveal.topElementAtGlyph?.insideHeading, true, "Title glyph is the top painted element at its center");
  assert.ok(revealCount >= 1, "The page reveal event is dispatched");
  assert.equal(mobileState.glyphCount, 7, "Mobile initializes all seven title glyphs");
  assert.ok(mobileState.visibleStyle && mobileState.intersectsViewport, "Title remains visible on mobile");
  assert.equal(mobileState.fallStarted, true, "The mobile physics animation starts after page reveal");
  assert.deepEqual(pageErrors, [], "Hero initialization and animation have no uncaught errors");

  await context.close();
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
