import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const repositories = [
  { name:"alpha", description:"A small JavaScript experiment", html_url:"https://github.com/Kaelith69/alpha", owner:{login:"Kaelith69"}, fork:false, private:false, language:"JavaScript", stargazers_count:2, forks_count:1, subscribers_count:3, open_issues_count:0, topics:["experiment","web"], license:{spdx_id:"MIT"}, created_at:"2026-01-01T00:00:00Z", updated_at:"2026-11-01T00:00:00Z" },
  { name:"beta", description:"A TypeScript interface project", html_url:"https://github.com/Kaelith69/beta", owner:{login:"Kaelith69"}, fork:false, private:false, language:"TypeScript", stargazers_count:5, forks_count:2, subscribers_count:7, open_issues_count:1, topics:["interface"], license:{spdx_id:"Apache-2.0"}, created_at:"2026-02-01T00:00:00Z", updated_at:"2026-11-15T00:00:00Z" },
  { name:"forked-upstream", description:"Must not appear", html_url:"https://github.com/Kaelith69/forked-upstream", owner:{login:"Kaelith69"}, fork:true, private:false, language:"Python", stargazers_count:99, forks_count:0, subscribers_count:1, open_issues_count:0, topics:[], license:null, created_at:"2026-03-01T00:00:00Z", updated_at:"2026-11-20T00:00:00Z" },
  { name:"private-project", description:"Must not appear", html_url:"https://github.com/Kaelith69/private-project", owner:{login:"Kaelith69"}, fork:false, private:true, language:"Rust", stargazers_count:100, forks_count:0, subscribers_count:0, open_issues_count:0, topics:[], license:null, created_at:"2026-03-02T00:00:00Z", updated_at:"2026-11-21T00:00:00Z" }
];

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    const file = resolve(root, pathname === "/" ? "work.html" : pathname.slice(1));
    if (file !== root && !file.startsWith(root + sep)) return response.writeHead(403).end();
    const info = await stat(file);
    if (!info.isFile()) return response.writeHead(404).end();
    response.writeHead(200, { "content-type": mime[extname(file)] || "application/octet-stream", "cache-control":"no-store" });
    response.end(await readFile(file));
  } catch { response.writeHead(404).end(); }
});

await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
const browser = await chromium.launch({ headless:true, args:["--disable-dev-shm-usage"], ...(process.env.PLAYWRIGHT_BROWSER_CHANNEL ? { channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL } : {}) });
const page = await browser.newPage({ viewport:{width:1365,height:900} });
const errors = [];
page.on("pageerror", error => errors.push(String(error)));
await page.route("https://api.github.com/users/Kaelith69/repos*", route => route.fulfill({
  status:200,
  contentType:"application/json",
  headers:{"access-control-allow-origin":"*"},
  body:JSON.stringify(repositories)
}));

try {
  await page.goto("http://127.0.0.1:"+server.address().port+"/work.html", {waitUntil:"domcontentloaded"});
  await page.locator("#repo-grid").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelectorAll("#repo-grid [data-repo-card]").length === 2);

  const cards = page.locator("#repo-grid [data-repo-card]");
  assert.equal(await cards.count(), 2, "only public non-fork repositories render");
  assert.deepEqual(await page.locator(".repo-file__name").allTextContents(), ["beta","alpha"]);
  assert.equal(await page.locator(".repo-folder__tab").count(), 2, "each project has a folder tab");
  assert.equal(await page.locator(".repo-file").count(), 2, "each project has a separate sliding file");
  assert.equal(await page.locator(".repo-head").count(), 1, "original repository heading is preserved");
  assert.equal(await page.locator(".repo-title").innerText(), "MY REPOS", "original heading copy is preserved");
  const sectionBackground = await page.locator(".repo-showcase").evaluate(el => getComputedStyle(el).backgroundImage);
  assert.ok(sectionBackground.includes("radial-gradient") && sectionBackground.includes("linear-gradient"), "original midnight blue section background is preserved");
  const desktopFile = page.locator(".repo-file").first();
  assert.ok(await desktopFile.evaluate(el => el.scrollHeight <= el.clientHeight + 1), "repository file content fits without vertical clipping");

  const firstFile = page.locator(".repo-file").first();
  const details = await firstFile.locator(".repo-file__details").innerText();
  for (const token of ["★","⑂","◉","!"]) assert.ok(details.includes(token), "file includes "+token+" statistic");
  const alphaFile = page.locator(".repo-file").nth(1);
  const alphaDescription = await alphaFile.locator(".repo-file__description").textContent();
  const alphaTopics = await alphaFile.locator(".repo-file__topics").textContent();
  assert.ok(alphaDescription.includes("JavaScript experiment"));
  assert.ok(alphaTopics.includes("experiment"));

  const before = await firstFile.evaluate(el => getComputedStyle(el).transform);
  await firstFile.hover();
  await page.waitForTimeout(350);
  const after = await firstFile.evaluate(el => getComputedStyle(el).transform);
  assert.notEqual(after, before, "file slides out of folder on hover");

  await page.locator("#repo-sort").selectOption("name");
  assert.deepEqual(await page.locator(".repo-file__name").allTextContents(), ["alpha","beta"]);
  await page.locator("#repo-sort").selectOption("stars");
  assert.deepEqual(await page.locator(".repo-file__name").allTextContents(), ["beta","alpha"]);
  await page.locator("#repo-search").fill("TypeScript");
  await page.waitForFunction(() => document.querySelectorAll("#repo-grid [data-repo-card]").length === 1);
  assert.deepEqual(await page.locator(".repo-file__name").allTextContents(), ["beta"]);
  assert.deepEqual(errors, [], "no uncaught browser errors");

  const mobile = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
  await mobile.route("https://api.github.com/users/Kaelith69/repos*", route => route.fulfill({
    status:200,
    contentType:"application/json",
    headers:{"access-control-allow-origin":"*"},
    body:JSON.stringify(repositories)
  }));
  const mobileErrors = [];
  mobile.on("pageerror", error => mobileErrors.push(String(error)));
  await mobile.goto("http://127.0.0.1:"+server.address().port+"/work.html", {waitUntil:"domcontentloaded"});
  await mobile.locator("#repo-grid").scrollIntoViewIfNeeded();
  await mobile.waitForFunction(() => document.querySelectorAll("#repo-grid [data-repo-card]").length === 2);
  const mobileFiles = mobile.locator(".repo-file");
  assert.equal(await mobileFiles.count(), 2, "touch layout renders every repository file");
  for (let i = 0; i < await mobileFiles.count(); i += 1) {
    const file = mobileFiles.nth(i);
    assert.ok(await file.evaluate(el => el.scrollHeight <= el.clientHeight + 1), "touch card "+i+" has no clipped content");
    assert.ok(await file.isVisible(), "touch card "+i+" remains visible without hover");
  }
  assert.deepEqual(mobileErrors, [], "no uncaught mobile browser errors");
  await mobile.close();

  console.log(JSON.stringify({
    result:"passed",
    checks:["original midnight blue section styling","folder shape","desktop hover slide","touch layout and content visibility","no clipped card content","comic file details","public non-fork filtering","search","sorting"],
    repositories:2
  }, null, 2));
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
