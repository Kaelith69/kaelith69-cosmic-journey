
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,stat} from "node:fs/promises";
import {extname,resolve,sep} from "node:path";
import {chromium} from "playwright";
const root=process.cwd(),mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"};
const repos=[{name:"alpha",description:"A JavaScript interface project",html_url:"https://github.com/Kaelith69/alpha",owner:{login:"Kaelith69"},fork:false,private:false,language:"JavaScript",stargazers_count:2,forks_count:1,topics:["web"],created_at:"2026-01-01T00:00:00Z",updated_at:"2026-11-01T00:00:00Z"},{name:"beta",description:"A Python experiment",html_url:"https://github.com/Kaelith69/beta",owner:{login:"Kaelith69"},fork:false,private:false,language:"Python",stargazers_count:5,forks_count:2,topics:["experiment"],created_at:"2026-02-01T00:00:00Z",updated_at:"2026-11-15T00:00:00Z"}];
const server=createServer(async(req,res)=>{try{const p=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname),f=resolve(root,p==="/"?"index.html":p.slice(1));if(f!==root&&!f.startsWith(root+sep))return res.writeHead(403).end();const st=await stat(f);if(!st.isFile())return res.writeHead(404).end();res.writeHead(200,{"content-type":mime[extname(f)]||"application/octet-stream","cache-control":"no-store"});res.end(await readFile(f));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage"],...(process.env.PLAYWRIGHT_BROWSER_CHANNEL?{channel:process.env.PLAYWRIGHT_BROWSER_CHANNEL}:{})});
try{const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:"no-preference"});await ctx.addInitScript(()=>{try{sessionStorage.setItem("cj-home-entry-loader-shown","1")}catch(_){}});const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(String(e)));await p.route("https://api.github.com/users/Kaelith69/repos*",r=>r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(repos)}));
await p.goto(base+"/index.html",{waitUntil:"domcontentloaded"});await p.locator(".home-intro").scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector(".home-intro")?.classList.contains("cm-revealed"));await p.locator(".home-focus").scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector(".home-focus")?.classList.contains("cm-revealed"));assert.equal(await p.locator(".home-focus-card[tabindex='0']").count(),3);await p.locator("#repository-library").scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector("#repository-library")?.classList.contains("cm-revealed"));assert.equal(await p.locator("#repository-library .stage").count(),1);
await p.goto(base+"/about.html",{waitUntil:"domcontentloaded"});await p.waitForFunction(()=>document.querySelector(".about-intro")?.classList.contains("cm-revealed"));assert.equal(await p.locator(".about-intro h1 .cm-line-clip").count(),2);assert.ok(await p.locator(".about-intro .intro-copy .cm-word").count()>3);await p.locator(".about-story").scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector(".about-story")?.classList.contains("cm-revealed"));assert.ok(await p.locator(".story-copy .cm-line-clip").count()>3);await p.locator(".toolkit").scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector(".toolkit")?.classList.contains("cm-revealed"));assert.equal(await p.locator(".toolkit-item[tabindex='0']").count(),8);
await p.goto(base+"/work.html",{waitUntil:"domcontentloaded"});
await p.waitForFunction(()=>document.querySelector(".repo-showcase")?.classList.contains("cm-revealed"),null,{timeout:12000});
await p.waitForFunction(()=>document.querySelectorAll("#repo-grid [data-project-panel]").length===36,null,{timeout:12000});
assert.equal(await p.locator("#repo-grid [data-project-panel]").count(),36,"all curated project planes are rendered");
assert.equal(await p.locator("#repo-grid [data-project-panel].is-current").count(),1,"the gallery marks one foreground project");
assert.equal(await p.locator(".train-showcase").count(),1,"the retained railway showcase remains on the Work route");
const train=p.locator(".train-showcase");
await train.evaluate(el=>{
 const scroller=document.scrollingElement||document.documentElement;
 const top=el.getBoundingClientRect().top+scroller.scrollTop;
 scroller.scrollTop=Math.max(0,Math.min(scroller.scrollHeight-window.innerHeight,top-240));
});
try{
 await p.waitForFunction(()=>document.querySelector(".train-showcase")?.classList.contains("cm-revealed"),null,{timeout:12000});
}catch(error){
 console.error("TRAIN REVEAL DEBUG",await train.evaluate(el=>({classes:el.className,observed:el.dataset.cmObserved,top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,height:el.getBoundingClientRect().height,scrollY:window.scrollY,viewport:innerHeight,scrollHeight:document.scrollingElement.scrollHeight,scrollTop:document.scrollingElement.scrollTop,scroller:document.scrollingElement.tagName,htmlOverflow:getComputedStyle(document.documentElement).overflowY,bodyOverflow:getComputedStyle(document.body).overflowY,sectionMinHeight:getComputedStyle(el).minHeight,sectionDisplay:getComputedStyle(el).display,observerMargin:"IntersectionObserver"in window})));
 throw error;
}
assert.equal(await p.locator("#s").count(),1);
assert.deepEqual(errors,[],"home, about, Work gallery and train content motion have no uncaught errors");
await p.goto(base+"/contact.html",{waitUntil:"domcontentloaded"});await p.waitForFunction(()=>document.querySelector(".contact")?.classList.contains("is-visible"),null,{timeout:10000});assert.ok(await p.locator(".contact-letter").count()>8);assert.equal(await p.locator(".contact-link-shine").count(),3);assert.ok(await p.locator(".contact-link").first().evaluate(e=>getComputedStyle(e).backdropFilter.includes("blur")));assert.equal(await p.locator(".contact-link-email").getAttribute("href"),"mailto:sayanthtm9090@gmail.com");
const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});await mobile.goto(base+"/about.html",{waitUntil:"domcontentloaded"});const reduced=await mobile.evaluate(()=>({pending:document.querySelectorAll(".cm-pending").length,hidden:[...document.querySelectorAll(".toolkit-item")].filter(e=>Number(getComputedStyle(e).opacity)<1).length,width:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));assert.equal(reduced.pending,0);assert.equal(reduced.hidden,0);assert.ok(reduced.width<=reduced.client);assert.deepEqual(errors,[]);console.log(JSON.stringify({result:"passed",browser:await browser.version(),pages:["home","about","work","contact"],reducedMotion:reduced,errors},null,2));await ctx.close();await mobile.close();
}finally{await browser.close();await new Promise(r=>server.close(r));}
