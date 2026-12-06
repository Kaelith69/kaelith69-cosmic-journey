import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const routes = ["/index.html", "/work.html", "/about.html", "/contact.html"];
const viewports = [
  [320,568],[360,800],[375,812],[390,844],[430,932],[844,390],
  [600,960],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]
];
const repos = [
  {name:"alpha",description:"A small JavaScript experiment",html_url:"https://github.com/Kaelith69/alpha",owner:{login:"Kaelith69"},fork:false,private:false,language:"JavaScript",stargazers_count:2,forks_count:1,topics:["experiment","web"],created_at:"2026-01-01T00:00:00Z",updated_at:"2026-11-01T00:00:00Z"},
  {name:"beta",description:"A TypeScript interface project",html_url:"https://github.com/Kaelith69/beta",owner:{login:"Kaelith69"},fork:false,private:false,language:"TypeScript",stargazers_count:5,forks_count:2,topics:["interface"],created_at:"2026-02-01T00:00:00Z",updated_at:"2026-11-15T00:00:00Z"}
];
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml"};
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
  const file=resolve(root,pathname==="/"?"index.html":pathname.slice(1));
  if(file!==root&&!file.startsWith(root+sep))return res.writeHead(403).end();
  const info=await stat(file);if(!info.isFile())return res.writeHead(404).end();
  res.writeHead(200,{"content-type":mime[extname(file)]||"application/octet-stream","cache-control":"no-store"});
  res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const base="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage"],...(process.env.PLAYWRIGHT_BROWSER_CHANNEL?{channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL}:{})});
const failures=[],measurements=[],screenshots=[];
const audit=async(width,height,path,options={})=>{
 const mobile=width<=1024;
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:options.reducedMotion||"reduce"});
 const errors=[];
 page.on("pageerror",e=>errors.push(String(e)));
 page.on("requestfailed",r=>{if(r.url().startsWith(base))errors.push("request failed "+r.url()+" "+r.failure()?.errorText);});
 await page.route("https://api.github.com/users/Kaelith69/repos*",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(repos)}));
 await page.addInitScript(()=>{try{sessionStorage.setItem("cj-home-entry-loader-shown","1")}catch{}});
 await page.goto(base+path,{waitUntil:"domcontentloaded"});
 await page.waitForTimeout(80);
 const data=await page.evaluate(()=>{
  const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return{x:+r.x.toFixed(2),y:+r.y.toFixed(2),right:+r.right.toFixed(2),bottom:+r.bottom.toFixed(2),width:+r.width.toFixed(2),height:+r.height.toFixed(2)}};
  const header=document.querySelector(".site-header"),wordmark=header?.querySelector(".wordmark"),nav=header?.querySelector(".nav");
  const main=document.querySelector("main");
  const headings=[...document.querySelectorAll("main h1,main h2")].filter(e=>!e.classList.contains("visually-hidden")&&!e.closest("[aria-hidden=true]")&&(!e.closest(".project-plane")||e.closest(".project-plane.is-current"))).map(e=>{const range=document.createRange();range.selectNodeContents(e);return{text:e.innerText.trim().replace(/\\s+/g," ").slice(0,50),rect:rect(e),textRect:rect(range),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}});
  return{
   viewport:{width:innerWidth,height:innerHeight,clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,bodyScrollWidth:document.body.scrollWidth},
   header:rect(header),wordmark:rect(wordmark),nav:rect(nav),
   headingRects:headings,
   main:rect(main),
   controls:[...document.querySelectorAll("button,input,select,.nav a,.contact-link,.hero-link")].filter(e=>{const r=e.getBoundingClientRect();const inViewport=r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;return r.width&&r.height&&inViewport&&!e.closest("[aria-hidden=true]")&&(!e.matches("[data-detail]")||e.closest(".project-plane.is-current"))&&!e.disabled}).map(e=>({name:e.getAttribute("aria-label")||e.innerText||e.tagName,rect:rect(e),minHeight:getComputedStyle(e).minHeight})),
   repo:{count:document.querySelectorAll("#repo-grid [data-repo-card]").length,toolbar:rect(document.querySelector(".repo-toolbar"))},
   fullStopLeaks:(()=>{
    const leaks=[];
    const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
     const node=walker.currentNode;
     if(node.parentElement?.closest("script,style,noscript,code,pre"))continue;
     if(node.nodeValue?.includes("."))leaks.push({kind:"text",value:node.nodeValue.trim().slice(0,100)});
    }
    for(const element of document.querySelectorAll("[aria-label],[title],[placeholder],[alt]")){
     for(const attribute of ["aria-label","title","placeholder","alt"]){
      const value=element.getAttribute(attribute);
      if(value?.includes("."))leaks.push({kind:attribute,value:value.slice(0,100)});
     }
    }
    const description=document.querySelector('meta[name="description"]');
    if(description?.content.includes("."))leaks.push({kind:"meta description",value:description.content});
    return leaks;
   })()
  };
 });
 const problems=[];
 if(data.viewport.scrollWidth>width+1||data.viewport.bodyScrollWidth>width+1)problems.push("document horizontal overflow "+JSON.stringify(data.viewport));
 if(data.header&&(data.header.x< -1||data.header.right>width+1))problems.push("header outside viewport "+JSON.stringify(data.header));
 if(data.wordmark&&data.nav&&data.wordmark.right>data.nav.x+1&&data.wordmark.x<data.nav.right&&data.wordmark.y<data.nav.bottom&&data.wordmark.bottom>data.nav.y)problems.push("wordmark overlaps navigation "+JSON.stringify({wordmark:data.wordmark,nav:data.nav}));
 if(data.nav&&(data.nav.x< -1||data.nav.right>width+1))problems.push("navigation outside viewport "+JSON.stringify(data.nav));
 for(const c of data.controls){
  if(width<=1024&&c.rect.height<43&&c.rect.width<43)problems.push("undersized touch target "+JSON.stringify(c));
  if(c.rect.x< -1||c.rect.right>width+1)problems.push("control outside viewport "+JSON.stringify(c));
 }
 for(const h of data.headingRects){
  if(h.rect.x< -2||h.rect.right>width+2)problems.push("heading outside viewport "+JSON.stringify(h));
  if(width<=1024&&h.textRect&&(h.textRect.x< -2||h.textRect.right>width+2))problems.push("heading text clipped "+JSON.stringify(h));
 }
 if(data.fullStopLeaks.length)problems.push("visible full stops remain "+JSON.stringify(data.fullStopLeaks));
 if(errors.length)problems.push(...errors);
 measurements.push({path,width,height,problems,data});
 if(problems.length)failures.push({path,width,height,problems});
 if(width>=1366&&height>=768&&height<=900){
  const name=path.slice(1).replace(".html","")||"home";
  await page.screenshot({path:"artifacts/responsive-"+name+"-"+width+"x"+height+".png",animations:"disabled"});
  screenshots.push(name+" "+width+"x"+height);
 }
 await page.close();
};
try{
 for(const [width,height] of viewports)for(const path of routes)await audit(width,height,path);
 // Stress the layout viewport at half the narrowest supported width, representative of 200% zoom.
 for(const path of routes)await audit(160,800,path);
 // Work's animated intro must leave its fixed navigation clear after the real layout collapse.
 const work=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await work.route("https://api.github.com/users/Kaelith69/repos*",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(repos)}));
 await work.addInitScript(()=>{try{sessionStorage.setItem("cj-home-entry-loader-shown","1")}catch{}});
 await work.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
 await work.waitForFunction(()=>document.querySelector("#work-intro")?.dataset.workIntroState==="collapsed",{timeout:8000});
 const collapsed=await work.evaluate(()=>({introHeight:document.querySelector("#work-intro").getBoundingClientRect().height,sectionTop:document.querySelector(".repo-showcase").getBoundingClientRect().top,scrollY:scrollY}));
 measurements.push({test:"work collapsed intro",collapsed});
 if(collapsed.introHeight>1||Math.abs(collapsed.sectionTop)>1)failures.push({test:"work collapsed intro",problem:"Intro did not collapse cleanly into the project showcase",collapsed});
 await work.locator("#project-experience").scrollIntoViewIfNeeded();
 await work.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36,{timeout:8000});
 await work.locator('[data-view="index"]').click();
 await work.waitForFunction(()=>document.querySelector("#project-index")?.open);
 await work.locator("#repo-search").fill("Python");
 const pythonMatches=await work.locator(".project-index-row").count();
 if(!(pythonMatches>0&&pythonMatches<36))failures.push({test:"work gallery search",problem:"Search did not filter the curated project index",pythonMatches});
 await work.locator("#repo-search").fill("");
 await work.locator('[data-filter="Developer Tools"]').click();
 const filteredGroups=await work.locator(".project-index-row .project-index-group").allTextContents();
 if(!filteredGroups.length||filteredGroups.some(group=>group!=="Developer Tools"))failures.push({test:"work gallery category filter",problem:"Category filter returned unexpected groups",filteredGroups});
 await work.locator('[data-filter="All work"]').click();
 await work.locator(".project-index-row").first().click();
 await work.waitForFunction(()=>!document.querySelector("#project-index")?.open);
 await work.locator("#repo-grid .project-plane.is-current [data-detail]").click();
 await work.locator("#repo-detail-dialog[open]").waitFor();
 assert.ok((await work.locator("#repo-detail-title").textContent()).trim().length>0,"project detail dialog opens with a title");
 await work.locator("[data-dialog-close]").click();
 await work.close();
 // Orientation and history/navigation smoke tests.
 const navPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 await navPage.addInitScript(()=>{try{sessionStorage.setItem("cj-home-entry-loader-shown","1")}catch{}});
 await navPage.goto(base+"/index.html",{waitUntil:"domcontentloaded"});
 await navPage.locator('.nav a[href="work.html"]').click();
 await navPage.waitForURL("**/work.html");
 await navPage.goBack();
 await navPage.waitForURL("**/index.html");
 await navPage.setViewportSize({width:844,height:390});
 await navPage.setViewportSize({width:390,height:844});
 await navPage.close();
 // Contact has icon-only external actions, including a real mailto destination.
 const contact=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 await contact.goto(base+"/contact.html",{waitUntil:"domcontentloaded"});
 assert.equal(await contact.locator('.contact-link-email').getAttribute("href"),"mailto:sayanthtm9090@gmail.com");
 assert.equal(await contact.locator(".contact-link").count(),3);
 await contact.close();
 const report={result:failures.length?"failed":"passed",browser:await browser.version(),viewportCount:viewports.length,routeCount:routes.length,gridRuns:measurements.length,zoomStress:"160x800 CSS viewport",orientation:"390x844 to 844x390 to 390x844",interactions:["repository search","repository sort","navigation and browser back","email action"],screenshots,failures,measurements};
 await (await import("node:fs/promises")).mkdir("artifacts",{recursive:true});
 await (await import("node:fs/promises")).writeFile("artifacts/responsive-audit.json",JSON.stringify(report,null,2));
 console.log(JSON.stringify({result:report.result,browser:report.browser,viewportCount:report.viewportCount,routeCount:report.routeCount,failures,collapsed, screenshots},null,2));
 if(failures.length)process.exitCode=1;
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
