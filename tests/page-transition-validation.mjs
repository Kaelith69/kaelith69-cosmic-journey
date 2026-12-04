import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const version = "20261204-unified-page-transitions";
const routes = [
  { path: "index.html", hero: "home" },
  { path: "work.html", hero: "work-intro" },
  { path: "about.html", hero: "about" },
  { path: "contact.html", hero: "contact" }
];

const [css, transitionScript, liquidGlassCss, navScript, ...pages] = await Promise.all([
  readFile(resolve(root, "assets/css/page-transition.css"), "utf8"),
  readFile(resolve(root, "assets/js/page-transition.js"), "utf8"),
  readFile(resolve(root, "assets/css/liquid-glass-nav.css"), "utf8"),
  readFile(resolve(root, "assets/js/nav-indicator.js"), "utf8"),
  ...routes.map(route => readFile(resolve(root, route.path), "utf8"))
]);

assert.match(css, /@view-transition\s*\{\s*navigation:\s*auto;/, "Cross document navigation is enabled as progressive enhancement");
assert.match(css, /prefers-reduced-motion:\s*no-preference/, "Transition motion is disabled for reduced motion preferences");
assert.match(css, /view-transition-name:\s*cj-shared-brand/, "Brand is a named shared element");
assert.match(css, /view-transition-name:\s*cj-shared-navigation/, "Navigation is a named shared element");
assert.match(css, /cj-history-back/, "Back traversal has its own transition type");
assert.match(css, /cj-history-forward/, "Forward traversal has its own transition type");
assert.match(css, /transform: translateX\(-12px\)/, "Directional motion stays small and transform based");
new Function(transitionScript);
assert.match(liquidGlassCss, /\.nav__glass[\s\S]*?backdrop-filter:\s*blur\(/, "Unsupported engines receive a translucent backdrop fallback");
assert.match(liquidGlassCss, /\.nav__rim[\s\S]*?conic-gradient/, "The material has a directional optical rim");
assert.match(liquidGlassCss, /prefers-reduced-transparency/, "Reduced transparency is respected");
assert.match(navScript, /feDisplacementMap/, "Chromium receives real backdrop displacement refraction");
assert.match(navScript, /feImage/, "The refraction map is supplied as an SVG image");
assert.match(navScript, /ResizeObserver/, "The refraction map updates when nav geometry changes");
assert.match(navScript, /prefers-reduced-motion/, "The active lens respects reduced motion");
new Function(navScript);

for (let index = 0; index < routes.length; index++) {
  const route = routes[index];
  const html = pages[index];
  assert.match(html, new RegExp('assets/css/page-transition\\.css\\?v=' + version), route.path + " uses the shared stylesheet version");
  assert.match(html, new RegExp('assets/js/page-transition\\.js\\?v=' + version), route.path + " loads the shared controller");
  assert.match(html, new RegExp('<link rel="expect" href="#' + route.hero + '" blocking="render">'), route.path + " marks its primary content for the browser's render coordination");
  assert.equal((html.match(/class="wordmark"/g) || []).length, 1, route.path + " has exactly one shared brand");
  assert.equal((html.match(/class="nav"/g) || []).length, 1, route.path + " has exactly one shared navigation element");
  assert.match(html, /assets\/css\/liquid-glass-nav\.css\?v=20261204-liquid-glass/, route.path + " uses the shared Liquid Glass stylesheet");
  assert.match(html, /assets\/js\/nav-indicator\.js\?v=20261204-liquid-glass/, route.path + " loads the Liquid Glass controller");
  const inlineStyles = Array.from(html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)).map(match => match[1]).join("\n");
  assert.doesNotMatch(inlineStyles, /(^|[}\s])\.nav(?:__|-)?[\w-]*(?=[\s.#:[>+~,{]|$)/m, route.path + " has no duplicated legacy navigation CSS");
  const scriptTag = html.match(new RegExp('<script src="assets/js/page-transition\\.js\\?v=' + version + '"[^>]*>\\s*</script>'));
  assert.ok(scriptTag, route.path + " includes the controller as a classic head script");
  assert.doesNotMatch(scriptTag[0], /\b(?:defer|async)\b/, route.path + " registers pagereveal before first render");
}

assert.match(pages[1], /id="work-intro"/, "Work route has a stable primary content target");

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

  await context.addInitScript(() => {
    try { sessionStorage.setItem("cj-home-entry-loader-shown", "1"); } catch (_) {}
    window.__cjTransitionEvents = [];
    window.addEventListener("pagereveal", event => {
      const transition = event.viewTransition;
      const record = () => {
        let types = [];
        try {
          if (transition && transition.types) types = Array.from(transition.types);
        } catch (_) {}
        window.__cjTransitionEvents.push({
          active: Boolean(transition),
          types
        });
      };
      queueMicrotask(record);
    });
  });

  const routeAudit = await context.newPage();
  for (const route of routes) {
    await routeAudit.goto(baseUrl + "/" + route.path, { waitUntil: "domcontentloaded" });
    const state = await routeAudit.evaluate(() => {
      const brand = document.querySelector(".wordmark");
      const nav = document.querySelector(".nav");
      return {
        title: document.title,
        brandCount: document.querySelectorAll(".wordmark").length,
        navCount: document.querySelectorAll(".nav").length,
        brandName: brand ? getComputedStyle(brand).viewTransitionName : "missing",
        navName: nav ? getComputedStyle(nav).viewTransitionName : "missing",
        liquidGlassMode: nav ? nav.dataset.liquidGlass : "missing",
        pillReady: Boolean(nav && nav.querySelector(".nav__pill[data-ready]")),
        glassBackdropFilter: nav ? getComputedStyle(nav.querySelector(".nav__glass")).backdropFilter : "missing",
        heroPresent: Boolean(document.getElementById(location.pathname.endsWith("work.html") ? "work-intro" :
          location.pathname.endsWith("about.html") ? "about" :
          location.pathname.endsWith("contact.html") ? "contact" : "home"))
      };
    });
    assert.equal(state.brandCount, 1, route.path + " has one brand source");
    assert.equal(state.navCount, 1, route.path + " has one nav source");
    assert.equal(state.brandName, "cj-shared-brand", route.path + " assigns the brand's shared name");
    assert.equal(state.navName, "cj-shared-navigation", route.path + " assigns the nav's shared name");
    assert.ok(["refraction", "frosted"].includes(state.liquidGlassMode), route.path + " selects a supported Liquid Glass rendering mode");
    assert.equal(state.pillReady, true, route.path + " positions the active liquid lens");
    assert.notEqual(state.glassBackdropFilter, "none", route.path + " keeps the backdrop material enabled");
    assert.equal(state.heroPresent, true, route.path + " has its route specific primary content");
  }
  await routeAudit.close();

  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(String(error)));
  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });

  const aboutTab = page.locator('nav.nav a[href="about.html"]');
  const aboutBox = await aboutTab.boundingBox();
  await page.mouse.move(aboutBox.x + aboutBox.width / 2, aboutBox.y + aboutBox.height / 2);
  await page.waitForTimeout(360);
  const hoverLens = await page.evaluate(() => {
    const lens = document.querySelector(".nav__pill").getBoundingClientRect();
    const tab = document.querySelector('nav.nav a[href="about.html"]').getBoundingClientRect();
    return Math.abs((lens.left + lens.width / 2) - (tab.left + tab.width / 2));
  });
  assert.ok(hoverLens < 2, "The liquid active lens tracks the hovered navigation item");

  await page.locator('nav.nav a[href="work.html"]').click();
  await page.waitForURL("**/work.html");
  await page.waitForFunction(() => window.__cjTransitionEvents?.some(event => event.active), null, { timeout: 10000 });
  const pushTransition = await page.evaluate(() => window.__cjTransitionEvents.find(event => event.active));
  assert.ok(pushTransition, "Internal same origin link navigation starts a cross document transition");

  await page.locator('nav.nav a[href="about.html"]').click();
  await page.waitForURL("**/about.html");
  await page.waitForFunction(() => window.__cjTransitionEvents?.some(event => event.active), null, { timeout: 10000 });

  await page.goBack();
  await page.waitForURL("**/work.html");
  await page.waitForFunction(() =>
    window.__cjTransitionEvents?.some(event => event.types.includes("cj-history-back")),
  null, { timeout: 10000 });
  const backTransition = await page.evaluate(() =>
    window.__cjTransitionEvents.find(event => event.types.includes("cj-history-back"))
  );
  assert.ok(backTransition, "Browser back navigation receives the back transition type");

  await page.goForward();
  await page.waitForURL("**/about.html");
  await page.waitForFunction(() =>
    window.__cjTransitionEvents?.some(event => event.types.includes("cj-history-forward")),
  null, { timeout: 10000 });
  const forwardTransition = await page.evaluate(() =>
    window.__cjTransitionEvents.find(event => event.types.includes("cj-history-forward"))
  );
  assert.ok(forwardTransition, "Browser forward navigation receives the forward transition type");
  assert.deepEqual(pageErrors, [], "Navigation has no uncaught JavaScript errors");
  await context.close();

  const reducedContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce"
  });
  await reducedContext.addInitScript(() => {
    window.__cjTransitions = [];
    window.addEventListener("pagereveal", event => {
      window.__cjTransitions.push(Boolean(event.viewTransition));
    });
  });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.goto(baseUrl + "/about.html", { waitUntil: "domcontentloaded" });
  const reducedState = await reducedPage.evaluate(() => ({
    brandName: getComputedStyle(document.querySelector(".wordmark")).viewTransitionName,
    navName: getComputedStyle(document.querySelector(".nav")).viewTransitionName,
    loaderPresent: Boolean(document.querySelector(".cj-progress-loader"))
  }));
  assert.equal(reducedState.brandName, "none", "Reduced motion does not create shared motion snapshots");
  assert.equal(reducedState.navName, "none", "Reduced motion does not create navigation motion snapshots");
  assert.equal(reducedState.loaderPresent, false, "Reduced motion skips the entry loader");
  await reducedPage.locator('nav.nav a[href="contact.html"]').click();
  await reducedPage.waitForURL("**/contact.html");
  const reducedTransitions = await reducedPage.evaluate(() => window.__cjTransitions);
  assert.ok(reducedTransitions.every(active => !active), "Reduced motion never starts cross document transitions");
  await reducedContext.close();

  const noJsContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const noJsPage = await noJsContext.newPage();
  await noJsPage.goto(baseUrl + "/contact.html", { waitUntil: "domcontentloaded" });
  await noJsPage.locator('nav.nav a[href="about.html"]').click();
  await noJsPage.waitForURL("**/about.html");
  assert.match(await noJsPage.title(), /About/, "Native links remain usable with JavaScript disabled");
  await noJsContext.close();

  console.log(JSON.stringify({
    result: "passed",
    browser: await browser.version(),
    routeAudit: routes.map(route => route.path),
    pushTransition,
    backTransition,
    forwardTransition,
    reducedState,
    pageErrors
  }, null, 2));
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
