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
  await page.waitForFunction(() => document.querySelector("#work-intro")?.classList.contains("work-intro-scroll"));

  const introState = () => page.evaluate(() => {
    const intro = document.querySelector("#work-intro");
    const heading = intro.querySelector("h1");
    const repoTitle = document.querySelector("#repo-title");
    const header = document.querySelector(".site-header");
    return {
      scrollY: window.scrollY,
      height: intro.getBoundingClientRect().height,
      opacity: Number(getComputedStyle(heading).opacity),
      inlineHeight: intro.style.getPropertyValue("--work-intro-height"),
      inlineOpacity: intro.style.getPropertyValue("--work-intro-opacity"),
      headingTop: heading.getBoundingClientRect().top,
      headingBottom: heading.getBoundingClientRect().bottom,
      introBottom: intro.getBoundingClientRect().bottom,
      repoTitleTop: repoTitle.getBoundingClientRect().top,
      headerBottom: header.getBoundingClientRect().bottom
    };
  });

  await page.evaluate(() => {
    window.__workScrollDebug = { events: 0, lastY: window.scrollY };
    window.addEventListener("scroll", () => {
      window.__workScrollDebug.events += 1;
      window.__workScrollDebug.lastY = window.scrollY;
    }, { passive: true });
  });

  const initialIntro = await introState();
  assert.ok(initialIntro.height >= 620, "the complete Work hero is present on entry");
  assert.equal(initialIntro.opacity, 1, "the Selected Work title starts fully visible");
  assert.ok(initialIntro.headingTop >= 0 && initialIntro.headingBottom <= initialIntro.introBottom + 1,
    "the title is not clipped on initial entry");

  const collapseDistance = Math.max(126, Math.min(page.viewportSize().height * 0.18, 170));
  const endHeight = Math.max(148, Math.min(page.viewportSize().height * 0.20, 190));
  const middleHeight = initialIntro.height - (initialIntro.height - endHeight) / 2;
  await page.evaluate(y => {
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, y);
  }, collapseDistance / 2);
  await page.waitForFunction(expected => {
    const value = parseFloat(getComputedStyle(document.querySelector("#work-intro"))
      .getPropertyValue("--work-intro-height"));
    return Math.abs(value - expected) < 1;
  }, middleHeight);
  const middleIntro = await introState();
  assert.ok(middleIntro.height < initialIntro.height - 100,
    "the intro physically contracts during the transition");
  assert.ok(middleIntro.opacity > 0.35 && middleIntro.opacity < 0.65,
    "the title fades in step with the section height");

  await page.evaluate(y => window.scrollTo(0, y), collapseDistance);
  await page.waitForFunction(() => {
    const heading = document.querySelector("#work-intro h1");
    return Number(getComputedStyle(heading).opacity) < 0.01;
  }, { timeout: 1500 });
  const collapsedIntro = await introState();
  const scrollDebug = await page.evaluate(() => window.__workScrollDebug);
  assert.ok(collapsedIntro.opacity < 0.01, "the Selected Work title has faded out");
  assert.ok(Math.abs(scrollDebug.lastY - collapsedIntro.scrollY) < 1,
    "scroll events and viewport position remain synchronized during collapse");
  assert.ok(collapsedIntro.repoTitleTop > collapsedIntro.headerBottom + 4,
    "the repository heading clears the fixed navigation");
  assert.ok(collapsedIntro.repoTitleTop < page.viewportSize().height * 0.5,
    "the repository heading rises into the upper half of the viewport");

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(() => {
    const intro = document.querySelector("#work-intro");
    return Number(getComputedStyle(intro.querySelector("h1")).opacity) > 0.99;
  });
  const restoredIntro = await introState();
  assert.ok(Math.abs(restoredIntro.height - initialIntro.height) < 1,
    "scrolling back restores the original hero height");

  await page.locator("#repo-grid").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelectorAll("#repo-grid [data-repo-card]").length === 2);

  const cards = page.locator("#repo-grid [data-repo-card]");
  assert.equal(await cards.count(), 2, "only public non-fork repositories render");
  assert.deepEqual(await page.locator(".repo-card__name").allTextContents(), ["beta","alpha"]);
  assert.equal(await page.locator(".repo-card-wrap").count(), 2, "each repository renders one comic card");
  assert.equal(await page.locator(".repo-card").count(), 2, "each repository has one clickable card");
  assert.equal(await page.locator(".repo-head").count(), 1, "original repository heading is preserved");
  assert.equal(await page.locator(".repo-title").innerText(), "MY REPOS", "original heading copy is preserved");
  const sectionBackground = await page.locator(".repo-showcase").evaluate(el => getComputedStyle(el).backgroundImage);
  assert.ok(sectionBackground.includes("radial-gradient") && sectionBackground.includes("linear-gradient"), "midnight blue section background is preserved");
  const desktopCard = page.locator(".repo-card").first();
  assert.ok(await desktopCard.evaluate(el => el.scrollHeight <= el.clientHeight + 1), "repository card content fits without vertical clipping");

  const details = await desktopCard.locator(".repo-card__stats").innerText();
  for (const token of ["★","⑂"]) assert.ok(details.includes(token), "card includes "+token+" statistic");
  const alphaCard = page.locator(".repo-card").nth(1);
  const alphaDescription = await alphaCard.locator(".repo-card__description").textContent();
  const alphaTopics = await alphaCard.locator(".repo-card__topics").textContent();
  assert.ok(alphaDescription.includes("JavaScript experiment"));
  assert.ok(alphaTopics.includes("experiment"));

  const before = await desktopCard.evaluate(el => getComputedStyle(el).transform);
  await desktopCard.hover();
  await page.waitForTimeout(350);
  const after = await desktopCard.evaluate(el => getComputedStyle(el).transform);
  assert.notEqual(after, before, "comic card lifts on hover");

  await page.locator("#repo-sort").selectOption("name");
  assert.deepEqual(await page.locator(".repo-card__name").allTextContents(), ["alpha","beta"]);
  await page.locator("#repo-sort").selectOption("stars");
  assert.deepEqual(await page.locator(".repo-card__name").allTextContents(), ["beta","alpha"]);
  await page.locator("#repo-search").fill("TypeScript");
  await page.waitForFunction(() => document.querySelectorAll("#repo-grid [data-repo-card]").length === 1);
  assert.deepEqual(await page.locator(".repo-card__name").allTextContents(), ["beta"]);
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
  await mobile.waitForFunction(() => document.querySelector("#work-intro")?.classList.contains("work-intro-scroll"));
  const mobileInitialHeight = await mobile.locator("#work-intro").evaluate(el => el.getBoundingClientRect().height);
  assert.ok(mobileInitialHeight >= 620, "mobile Work hero starts fully expanded");
  assert.equal(await mobile.locator("#work-intro h1").evaluate(el => Number(getComputedStyle(el).opacity)), 1,
    "mobile Selected Work title starts visible");
  const mobileDistance = Math.max(126, Math.min(844 * 0.18, 170));
  const mobileEndHeight = Math.max(148, Math.min(844 * 0.20, 190));
  await mobile.evaluate(y => {
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, y);
  }, mobileDistance);
  await mobile.waitForFunction(expected => {
    const value = parseFloat(getComputedStyle(document.querySelector("#work-intro"))
      .getPropertyValue("--work-intro-height"));
    return Math.abs(value - expected) < 1;
  }, mobileEndHeight);
  const mobilePosition = await mobile.evaluate(() => ({
    scrollY: window.scrollY,
    repoTitleTop: document.querySelector("#repo-title").getBoundingClientRect().top,
    headerBottom: document.querySelector(".site-header").getBoundingClientRect().bottom,
    opacity: Number(getComputedStyle(document.querySelector("#work-intro h1")).opacity)
  }));
  assert.ok(Math.abs(mobilePosition.scrollY - mobileDistance) < 1,
    "mobile scroll position remains stable while the intro collapses");
  assert.ok(mobilePosition.opacity < 0.01, "mobile title fades out at the end of the collapse");
  assert.ok(mobilePosition.repoTitleTop > mobilePosition.headerBottom + 4,
    "mobile repository heading clears the navigation");
  assert.ok(mobilePosition.repoTitleTop < 844 * 0.5,
    "mobile repository heading rises into view");

  await mobile.locator("#repo-grid").scrollIntoViewIfNeeded();
  await mobile.waitForFunction(() => document.querySelectorAll("#repo-grid [data-repo-card]").length === 2);
  const mobileCards = mobile.locator(".repo-card");
  assert.equal(await mobileCards.count(), 2, "touch layout renders every repository card");
  for (let i = 0; i < await mobileCards.count(); i += 1) {
    const card = mobileCards.nth(i);
    assert.ok(await card.evaluate(el => el.scrollHeight <= el.clientHeight + 1), "touch card "+i+" has no clipped content");
    assert.ok(await card.isVisible(), "touch card "+i+" remains visible without hover");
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
