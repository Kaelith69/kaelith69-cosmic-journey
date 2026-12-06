import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const routes = ["index.html", "work.html", "about.html", "contact.html"];
const [liquidCss, navScript, ...pages] = await Promise.all([
  readFile(resolve(root, "assets/css/liquid-glass-nav.css"), "utf8"),
  readFile(resolve(root, "assets/js/nav-indicator.js"), "utf8"),
  ...routes.map(route => readFile(resolve(root, route), "utf8"))
]);

assert.match(liquidCss, /\.nav__glass[\s\S]*?backdrop-filter:\s*blur\(/, "Unsupported engines retain translucent backdrop material");
assert.match(liquidCss, /--nav-ambient-rgb/, "Ambient tint responds to sampled backdrop colour");
assert.match(liquidCss, /--nav-shadow-alpha/, "Shadow strength responds to background text density");
assert.match(liquidCss, /prefers-reduced-transparency/, "Reduced transparency is respected");
assert.match(liquidCss, /prefers-reduced-motion/, "Reduced motion is respected");
assert.match(navScript, /feDisplacementMap/, "Chromium uses a real SVG backdrop displacement map");
assert.match(navScript, /feImage/, "The displacement map is embedded as an SVG image");
assert.match(navScript, /ResizeObserver/, "The optical map is regenerated when capsule geometry changes");
assert.match(navScript, /const ior = 1\.50/, "The lens uses an explicit optical refractive index");
assert.match(navScript, /apparentDepthFactor/, "The lens shift includes apparent depth");
assert.match(navScript, /updateAdaptiveMaterial/, "The material adapts to the underlying scene");
assert.match(navScript, /elementsFromPoint/, "The controller samples the DOM scene beneath the capsule");
assert.doesNotMatch(navScript, /gradientScale/, "The dimensionally incomplete refraction calculation is removed");
assert.match(navScript, /apparentDepthFactor/, "The displacement field is derived from apparent depth and surface slope");
assert.match(navScript, /centreThickness/, "The full capsule uses a convex thickness profile");
assert.doesNotMatch(navScript, /refractionContext|refractionFrame/, "The active fluid renderer does not overwrite the optical map");
assert.doesNotMatch(navScript, /pointermove|cj-light-strength|specular/, "The glass has no pointer driven decorative highlight");
new Function(navScript);

for (let index = 0; index < routes.length; index++) {
  const route = routes[index];
  const html = pages[index];
  assert.match(html, /assets\/css\/liquid-glass-nav\.css\?v=20261206-liquid-glass-adaptive-v2/, route + " loads the shared Liquid Glass stylesheet");
  assert.match(html, /assets\/js\/nav-indicator\.js\?v=20261206-liquid-glass-adaptive-v2/, route + " loads the shared Liquid Glass controller");
  assert.doesNotMatch(html, /nav-illumination\.css/, route + " does not load the obsolete neon label illumination layer");
  assert.equal((html.match(/class="nav"/g) || []).length, 1, route + " has exactly one navigation component");
  const styles = Array.from(html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)).map(match => match[1]).join("\n");
  assert.doesNotMatch(styles, /(^|[}\s])\.nav(?:__|-)?[\w-]*(?=[\s.#:[>+~,{]|$)/m, route + " has no duplicated legacy navigation rules");
}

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
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "no-preference"
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(String(error)));

  const routeAudit = [];
  for (const route of routes) {
    await page.goto(baseUrl + "/" + route, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => {
      const nav = document.querySelector(".nav");
      return nav && nav.dataset.liquidGlass && nav.querySelector(".nav__pill[data-ready]");
    });
    const state = await page.evaluate(() => {
      const nav = document.querySelector(".nav");
      const glass = nav.querySelector(".nav__glass");
      const pill = nav.querySelector(".nav__pill");
      const rect = pill.getBoundingClientRect();
      const navRect = nav.getBoundingClientRect();
      return {
        mode: nav.dataset.liquidGlass,
        backdropFilter: getComputedStyle(glass).backdropFilter,
        pillReady: pill.hasAttribute("data-ready"),
        pillWidth: rect.width,
        pillHeight: rect.height,
        withinCapsule: rect.left >= navRect.left && rect.right <= navRect.right
      };
    });
    assert.ok(["refraction", "frosted"].includes(state.mode), route + " chooses a supported material mode");
    assert.notEqual(state.backdropFilter, "none", route + " keeps the live backdrop material");
    assert.equal(state.pillReady, true, route + " positions the selected tab lens");
    assert.ok(state.pillWidth > 20 && state.pillHeight > 30, route + " produces a visible active lens");
    assert.equal(state.withinCapsule, true, route + " keeps the active lens inside the outer capsule");

    if (state.mode === "refraction") {
      const filterState = await page.evaluate(() => {
        const filter = document.querySelector("#cj-liquid-glass-nav-filter feDisplacementMap");
        const image = document.querySelector("#cj-liquid-glass-nav-filter feImage");
        return {
          filterPresent: Boolean(filter),
          scale: filter?.getAttribute("scale"),
          mapData: (image?.getAttribute("href") || "").startsWith("data:image/png")
        };
      });
      assert.equal(filterState.filterPresent, true, route + " installs the SVG refraction filter");
      assert.ok(Number(filterState.scale) >= 12 && Number(filterState.scale) <= 30, route + " applies bounded optical displacement");
      assert.equal(filterState.mapData, true, route + " bakes the capsule displacement map");
      assert.match(state.backdropFilter, /url\(/, route + " applies the SVG filter to the live backdrop");
    }

    routeAudit.push({ route, ...state });
  }

  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });
  const aboutTab = page.locator('nav.nav a[href="about.html"]');
  const aboutBox = await aboutTab.boundingBox();
  await page.mouse.move(aboutBox.x + aboutBox.width / 2, aboutBox.y + aboutBox.height / 2);
  await page.waitForTimeout(420);
  const pointerState = await page.evaluate(() => {
    const nav = document.querySelector(".nav");
    const pill = nav.querySelector(".nav__pill");
    const navRect = nav.getBoundingClientRect();
    const tab = nav.querySelector('a[href="about.html"]').getBoundingClientRect();
    const map = document.querySelector("#cj-liquid-glass-nav-filter feImage");
    return {
      centerError: Math.abs(Number(pill.dataset.fluidCenterX) - (tab.left + tab.width / 2 - navRect.left)),
      mapData: map?.getAttribute("href") || ""
    };
  });
  assert.ok(pointerState.centerError < 2, "The spring driven active surface follows the hovered tab");
  assert.ok(pointerState.mapData.startsWith("data:image/png"), "The full capsule optical map remains installed during tab motion");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseUrl + "/about.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector(".nav__pill[data-ready]"));
  const mobile = await page.evaluate(() => {
    const nav = document.querySelector(".nav").getBoundingClientRect();
    const pill = document.querySelector(".nav__pill").getBoundingClientRect();
    return {
      viewportWidth: window.innerWidth,
      navWidth: nav.width,
      pillHeight: pill.height,
      tabHeight: document.querySelector(".nav a").getBoundingClientRect().height
    };
  });
  assert.ok(mobile.navWidth <= mobile.viewportWidth, "The capsule stays within a narrow viewport");
  assert.ok(Math.abs(mobile.pillHeight - mobile.tabHeight) < 1, "The mobile lens matches the compact tab height");

  assert.ok(navScript.includes("reducedMotion.matches"), "The controller bypasses spring motion when reduced motion is requested");
  const reducedContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce"
  });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.goto(baseUrl + "/about.html", { waitUntil: "domcontentloaded" });
  const reducedState = await reducedPage.evaluate(() => ({
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    lensReady: Boolean(document.querySelector(".nav__pill[data-ready]")),
    glassVisible: getComputedStyle(document.querySelector(".nav__glass")).display !== "none"
  }));
  assert.equal(reducedState.reducedMotion, true, "The reduced motion browser context is active");
  assert.equal(reducedState.lensReady, true, "Reduced motion retains a visible selected lens");
  assert.equal(reducedState.glassVisible, true, "Reduced motion retains the navigation material");

  assert.deepEqual(pageErrors, [], "Liquid Glass navigation has no uncaught JavaScript errors");
  console.log(JSON.stringify({
    result: "passed",
    browser: await browser.version(),
    routeAudit,
    pointerState,
    mobile,
    reducedState,
    pageErrors
  }, null, 2));

  await reducedContext.close();
  await context.close();
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
