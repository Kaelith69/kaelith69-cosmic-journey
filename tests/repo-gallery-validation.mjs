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
    const relative = pathname === "/" ? "work.html" : pathname.slice(1);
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

const repositories = [
  {
    name: "alpha",
    description: "A small JavaScript experiment",
    html_url: "https://github.com/Kaelith69/alpha",
    owner: { login: "Kaelith69" },
    fork: false,
    private: false,
    language: "JavaScript",
    stargazers_count: 2,
    forks_count: 1,
    subscribers_count: 3,
    open_issues_count: 0,
    topics: ["experiment", "web"],
    license: { spdx_id: "MIT" },
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z"
  },
  {
    name: "beta",
    description: "A TypeScript interface project",
    html_url: "https://github.com/Kaelith69/beta",
    owner: { login: "Kaelith69" },
    fork: false,
    private: false,
    language: "TypeScript",
    stargazers_count: 5,
    forks_count: 2,
    subscribers_count: 7,
    open_issues_count: 1,
    topics: ["interface"],
    license: { spdx_id: "Apache-2.0" },
    created_at: "2026-02-01T00:00:00Z",
    updated_at: "2026-11-15T00:00:00Z"
  },
  {
    name: "forked-upstream",
    description: "Must not appear",
    html_url: "https://github.com/Kaelith69/forked-upstream",
    owner: { login: "Kaelith69" },
    fork: true,
    private: false,
    language: "Python",
    stargazers_count: 99,
    forks_count: 0,
    subscribers_count: 1,
    open_issues_count: 0,
    topics: [],
    license: null,
    created_at: "2026-03-01T00:00:00Z",
    updated_at: "2026-11-20T00:00:00Z"
  },
  {
    name: "private-project",
    description: "Must not appear on the public portfolio",
    html_url: "https://github.com/Kaelith69/private-project",
    owner: { login: "Kaelith69" },
    fork: false,
    private: true,
    language: "Rust",
    stargazers_count: 100,
    forks_count: 0,
    subscribers_count: 0,
    open_issues_count: 0,
    topics: [],
    license: null,
    created_at: "2026-03-02T00:00:00Z",
    updated_at: "2026-11-21T00:00:00Z"
  }
];

await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
const browser = await chromium.launch({
  headless: true,
  args: ["--disable-dev-shm-usage"],
  ...(process.env.PLAYWRIGHT_BROWSER_CHANNEL
    ? { channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL }
    : {})
});

const baseUrl = "http://127.0.0.1:" + server.address().port + "/work.html";
const results = [];

async function validateScenario({ name, viewport, userAgent, forceSampled }) {
  const context = await browser.newContext({
    viewport,
    ...(userAgent ? { userAgent, isMobile: true, hasTouch: true } : {})
  });
  if (forceSampled) {
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "userAgentData", {
        configurable: true,
        get: () => undefined
      });
    });
  }

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.route("https://api.github.com/users/Kaelith69/repos*", route =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(repositories)
    })
  );

  try {
    await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.locator("#repo-grid").scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () => document.querySelectorAll("#repo-grid [data-repo-card]").length === 2,
      { timeout: 15000 }
    );
    await page.waitForFunction(() =>
      document.querySelectorAll("svg filter[id^='repo-liquid-'] feDisplacementMap").length > 0 &&
      document.querySelectorAll("svg filter[id^='repo-liquid-'] feSpecularLighting").length > 0,
      { timeout: 10000 }
    );

    const initial = await page.evaluate(() => {
      const section = document.getElementById("repositories");
      const cards = [...document.querySelectorAll("#repo-grid [data-repo-card]")];
      const first = cards[0];
      const glass = first?.querySelector(".repo-card__glass");
      const sample = first?.querySelector(".repo-card__sample");
      const filters = [...document.querySelectorAll("svg filter[id^='repo-liquid-']")];
      return {
        mode: section.dataset.optics,
        names: cards.map(card => card.querySelector(".repo-card__title")?.textContent),
        filterCount: filters.length,
        hasDisplacement: filters.some(filter => filter.querySelector("feDisplacementMap")),
        hasSpecular: filters.some(filter => filter.querySelector("feSpecularLighting")),
        backdropFilter: glass ? getComputedStyle(glass).backdropFilter : "",
        sampleFilter: sample ? getComputedStyle(sample).filter : "",
        radius: glass ? getComputedStyle(glass).borderRadius : "",
        count: document.getElementById("repo-count")?.textContent
      };
    });

    assert.deepEqual(initial.names.sort(), ["alpha", "beta"], name + ": only public non-fork repositories render");
    assert.equal(initial.hasDisplacement, true, name + ": SVG displacement map exists");
    assert.equal(initial.hasSpecular, true, name + ": specular lighting exists");
    assert.ok(initial.filterCount >= 1, name + ": optical filter is attached to the SVG resource tree");
    assert.match(initial.radius, /px/, name + ": optical surface has rounded geometry");

    if (forceSampled) {
      assert.equal(initial.mode, "sampled", name + ": non-Chromium mode uses the cross-browser optical sample");
      assert.ok(initial.sampleFilter.includes("url("), name + ": sampled backdrop receives SVG refraction");
    } else {
      assert.ok(
        (initial.mode === "native" && initial.backdropFilter.includes("url(")) ||
        (initial.mode === "sampled" && initial.sampleFilter.includes("url(")),
        name + ": a real displacement filter is active on the native backdrop or sampled scene"
      );
    }

    await page.locator("#repo-sort").selectOption("stars");
    const sorted = await page.locator("#repo-grid .repo-card__title").allTextContents();
    assert.deepEqual(sorted, ["beta", "alpha"], name + ": star sorting works");

    await page.locator("#repo-search").fill("TypeScript");
    await page.waitForFunction(
      () => document.querySelectorAll("#repo-grid [data-repo-card]").length === 1,
      { timeout: 5000 }
    );
    const filtered = await page.locator("#repo-grid .repo-card__title").allTextContents();
    assert.deepEqual(filtered, ["beta"], name + ": search filters by programming language");
    assert.deepEqual(errors, [], name + ": no uncaught browser errors");

    results.push({
      scenario: name,
      opticalMode: initial.mode,
      filters: initial.filterCount,
      repositoryFiltering: "passed",
      searchAndSort: "passed"
    });
  } finally {
    await context.close();
  }
}

try {
  await validateScenario({
    name: "Chromium",
    viewport: { width: 1365, height: 900 },
    forceSampled: false
  });
  await validateScenario({
    name: "Safari fallback",
    viewport: { width: 390, height: 844 },
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    forceSampled: true
  });
  console.log(JSON.stringify({ result: "passed", scenarios: results }, null, 2));
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
