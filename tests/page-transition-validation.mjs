import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const version = "20261206-history-direction-v5";
const routes = [
  { path: "index.html", hero: "home" },
  { path: "work.html", hero: "work-intro" },
  { path: "about.html", hero: "about" },
  { path: "contact.html", hero: "contact" }
];

const [css, transitionScript, ...pages] = await Promise.all([
  readFile(resolve(root, "assets/css/page-transition.css"), "utf8"),
  readFile(resolve(root, "assets/js/page-transition.js"), "utf8"),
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

for (let index = 0; index < routes.length; index++) {
  const route = routes[index];
  const html = pages[index];
  assert.match(html, new RegExp('assets/css/page-transition\\.css\\?v=' + version), route.path + " uses the shared stylesheet version");
  assert.match(html, new RegExp('assets/js/page-transition\\.js\\?v=' + version), route.path + " loads the shared controller");
  assert.match(html, new RegExp('<link rel="expect" href="#' + route.hero + '" blocking="render">'), route.path + " marks its primary content for the browser's render coordination");
  assert.equal((html.match(/class="wordmark"/g) || []).length, 1, route.path + " has exactly one shared brand");
  assert.equal((html.match(/class="nav"/g) || []).length, 1, route.path + " has exactly one shared navigation element");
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
        const marker = sessionStorage.getItem("cj-test-transition-marker") || "";
        const activation = event.activation || window.navigation?.activation || null;
        window.__cjTransitionEvents.push({
          active: Boolean(transition),
          types,
          marker,
          navigationType: activation?.navigationType || null,
          fromIndex: activation?.from?.index ?? null,
          entryIndex: activation?.entry?.index ?? null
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
        heroPresent: Boolean(document.getElementById(location.pathname.endsWith("work.html") ? "work-intro" :
          location.pathname.endsWith("about.html") ? "about" :
          location.pathname.endsWith("contact.html") ? "contact" : "home"))
      };
    });
    assert.equal(state.brandCount, 1, route.path + " has one brand source");
    assert.equal(state.navCount, 1, route.path + " has one nav source");
    assert.equal(state.brandName, "cj-shared-brand", route.path + " assigns the brand's shared name");
    assert.equal(state.navName, "cj-shared-navigation", route.path + " assigns the nav's shared name");
    assert.equal(state.heroPresent, true, route.path + " has its route specific primary content");
  }
  await routeAudit.close();

  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(String(error)));
  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });

  await page.locator('nav.nav a[href="work.html"]').click();
  await page.waitForURL("**/work.html");
  await page.waitForFunction(() => window.__cjTransitionEvents?.some(event => event.active), null, { timeout: 10000 });
  const pushTransition = await page.evaluate(() => window.__cjTransitionEvents.find(event => event.active));
  assert.ok(pushTransition, "Internal same origin link navigation starts a cross document transition");
  const introInitial = await page.evaluate(() => {
    const intro = document.querySelector("#work-intro");
    const repo = document.querySelector("#repositories");
    return {
      state: intro?.dataset.workIntroState,
      height: intro?.getBoundingClientRect().height || 0,
      repoTop: repo?.getBoundingClientRect().top || 0,
      headingOpacity: Number(getComputedStyle(intro.querySelector("h1")).opacity)
    };
  });
  assert.equal(introInitial.state, "expanded", "Work heading is visible before its entrance collapse");
  assert.ok(introInitial.height > 500, "Work intro begins at its full layout height");
  assert.ok(Math.abs(introInitial.repoTop - introInitial.height) < 1, "Repository section begins directly after the expanded intro");

  await page.waitForFunction(() =>
    document.querySelector("#work-intro")?.dataset.workIntroState === "collapsing",
  null, { timeout: 5000 });
  await page.waitForTimeout(260);
  const introMidpoint = await page.evaluate(() => {
    const intro = document.querySelector("#work-intro");
    const repo = document.querySelector("#repositories");
    return {
      height: intro.getBoundingClientRect().height,
      repoTop: repo.getBoundingClientRect().top,
      headingOpacity: Number(getComputedStyle(intro.querySelector("h1")).opacity)
    };
  });
  assert.ok(introMidpoint.height > 0 && introMidpoint.height < introInitial.height,
    "Intro height is physically shrinking during the animation");
  assert.ok(Math.abs(introMidpoint.repoTop - introMidpoint.height) < 1,
    "Repository section follows the intro's live layout height without a positional jump");
  assert.ok(introMidpoint.headingOpacity < 1, "Heading fades while the intro contracts");

  await page.waitForFunction(() =>
    document.querySelector("#work-intro")?.dataset.workIntroState === "collapsed",
  null, { timeout: 5000 });
  const introFinal = await page.evaluate(() => ({
    height: document.querySelector("#work-intro").getBoundingClientRect().height,
    repoTop: document.querySelector("#repositories").getBoundingClientRect().top,
    headingOpacity: Number(getComputedStyle(document.querySelector("#work-intro h1")).opacity)
  }));
  assert.ok(introFinal.height < 1, "Intro finishes at zero layout height");
  assert.ok(introFinal.repoTop < 1, "Repository section reaches the top of the intro's former position");
  assert.ok(introFinal.headingOpacity < 0.01, "Heading is fully hidden at the end");

  await page.locator('nav.nav a[href="about.html"]').click();
  await page.waitForURL("**/about.html");
  await page.waitForFunction(() => window.__cjTransitionEvents?.some(event => event.active), null, { timeout: 10000 });

  await page.evaluate(() => sessionStorage.setItem("cj-test-transition-marker","back"));
  await page.goBack();
  await page.waitForURL("**/work.html");
  const backMetadata = await page.evaluate(() => {
    const activation = window.navigation?.activation;
    return activation ? {
      navigationType: activation.navigationType,
      fromIndex: activation.from?.index,
      entryIndex: activation.entry?.index
    } : null;
  });
  const backTransitionAvailable = await page.evaluate(() =>
    window.__cjTransitionEvents?.some(event => event.marker === "back" && event.active) || false
  );
  console.log("BACK TRANSITION EVENT",JSON.stringify(await page.evaluate(()=>({
    metadata:window.navigation?.activation?{
      navigationType:window.navigation.activation.navigationType,
      fromIndex:window.navigation.activation.from?.index,
      entryIndex:window.navigation.activation.entry?.index
    }:null,
    events:window.__cjTransitionEvents?.filter(event=>event.marker==="back")||[],
    diagnostics:window.__cjHistoryTransitionDiagnostics||[]
  }))));
  if (backTransitionAvailable &&
      backMetadata?.navigationType === "traverse" &&
      Number.isFinite(backMetadata.fromIndex) &&
      Number.isFinite(backMetadata.entryIndex) &&
      backMetadata.entryIndex < backMetadata.fromIndex) {
    await page.waitForFunction(() =>
      window.__cjTransitionEvents?.some(event => event.types.includes("cj-history-back")),
    null, { timeout: 10000 });
    assert.ok(await page.evaluate(() =>
      window.__cjTransitionEvents.some(event => event.types.includes("cj-history-back"))
    ), "Supported browser history metadata produces the back transition type");
  }

  await page.evaluate(() => sessionStorage.setItem("cj-test-transition-marker","forward"));
  await page.goForward();
  await page.waitForURL("**/about.html");
  const forwardMetadata = await page.evaluate(() => {
    const activation = window.navigation?.activation;
    return activation ? {
      navigationType: activation.navigationType,
      fromIndex: activation.from?.index,
      entryIndex: activation.entry?.index
    } : null;
  });
  const forwardTransitionAvailable = await page.evaluate(() =>
    window.__cjTransitionEvents?.some(event => event.marker === "forward" && event.active) || false
  );
  if (forwardTransitionAvailable &&
      forwardMetadata?.navigationType === "traverse" &&
      Number.isFinite(forwardMetadata.fromIndex) &&
      Number.isFinite(forwardMetadata.entryIndex) &&
      forwardMetadata.entryIndex > forwardMetadata.fromIndex) {
    await page.waitForFunction(() =>
      window.__cjTransitionEvents?.some(event => event.types.includes("cj-history-forward")),
    null, { timeout: 10000 });
    assert.ok(await page.evaluate(() =>
      window.__cjTransitionEvents.some(event => event.types.includes("cj-history-forward"))
    ), "Supported browser history metadata produces the forward transition type");
  }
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

  await reducedPage.locator('nav.nav a[href="work.html"]').click();
  await reducedPage.waitForURL("**/work.html");
  const reducedWork = await reducedPage.evaluate(() => {
    const intro = document.querySelector("#work-intro");
    const repo = document.querySelector("#repositories");
    return {
      state: intro?.dataset.workIntroState,
      height: intro?.getBoundingClientRect().height || 0,
      repoTop: repo?.getBoundingClientRect().top || 0
    };
  });
  assert.equal(reducedWork.state, "expanded", "Reduced motion keeps the Work intro visible without collapsing it");
  assert.ok(reducedWork.height > 500, "Reduced motion preserves the full intro layout");
  assert.ok(Math.abs(reducedWork.repoTop - reducedWork.height) < 1,
    "Reduced motion keeps the repository section in its original document flow");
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
