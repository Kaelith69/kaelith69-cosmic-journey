/* Cosmic interaction controller. Native navigation remains the fallback. */
(() => {
  "use strict";
  const nav = document.querySelector(".site-header .nav");
  if (!nav || nav.dataset.cjInteractions === "ready") return;
  nav.dataset.cjInteractions = "ready";
  const routes = [
    {label:"Home",href:"index.html"},
    {label:"Work",href:"work.html"},
    {label:"About",href:"about.html"},
    {label:"Contact",href:"contact.html"}
  ];
  const ns = "http://www.w3.org/2000/svg";
  const svg = (paths) => {
    const icon=document.createElementNS(ns,"svg");
    icon.setAttribute("viewBox","0 0 24 24");
    icon.setAttribute("fill","none");
    icon.setAttribute("stroke","currentColor");
    icon.setAttribute("stroke-width","1.8");
    icon.setAttribute("stroke-linecap","round");
    icon.setAttribute("stroke-linejoin","round");
    paths.forEach(d=>{const p=document.createElementNS(ns,"path");p.setAttribute("d",d);icon.appendChild(p);});
    return icon;
  };
  const button=(label,paths,cls="cj-icon-button")=>{
    const b=document.createElement("button");b.type="button";b.className=cls;b.setAttribute("aria-label",label);b.title=label;b.appendChild(svg(paths));return b;
  };
  const tools=document.createElement("div");tools.className="cj-nav-tools";
  const menuButton=button("Open quick navigation",["M4 6h16","M4 12h16","M4 18h16"]);
  menuButton.setAttribute("aria-expanded","false");
  const search=document.createElement("form");search.className="cj-search";search.setAttribute("role","search");
  const searchButton=document.createElement("button");searchButton.type="button";searchButton.setAttribute("aria-label","Expand search");searchButton.appendChild(svg(["M20 20l-4.5-4.5","M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0"]));
  const searchInput=document.createElement("input");searchInput.type="search";searchInput.placeholder="Find a page";searchInput.setAttribute("aria-label","Search site pages");searchInput.autocomplete="off";
  search.append(searchButton,searchInput);tools.append(menuButton,search);nav.appendChild(tools);
  const radial=document.createElement("div");radial.className="cj-origin-menu";radial.setAttribute("role","group");radial.setAttribute("aria-label","Quick navigation");radial.dataset.open="false";
  routes.forEach(route=>{const b=document.createElement("button");b.type="button";b.textContent=route.label;b.dataset.href=route.href;b.addEventListener("click",()=>{window.location.href=route.href;});radial.appendChild(b);});
  const close=document.createElement("button");close.type="button";close.textContent="×";close.setAttribute("aria-label","Close quick navigation");close.addEventListener("click",()=>setMenu(false));radial.appendChild(close);
  document.body.appendChild(radial);
  let origin={x:0,y:0};
  function setMenu(open){
    radial.dataset.open=String(open);menuButton.setAttribute("aria-expanded",String(open));
    if(open){radial.style.left=origin.x+"px";radial.style.top=origin.y+"px";radial.querySelector("button")?.focus();}
    else {menuButton.focus();}
  }
  function openMenu(x,y){
    const rect=nav.getBoundingClientRect();origin={x:Math.max(92,Math.min(innerWidth-92,x)),y:Math.max(110,Math.min(innerHeight-110,y))};
    nav.style.setProperty("--cj-origin-x",((origin.x-rect.left)/Math.max(1,rect.width)*100)+"%");
    nav.style.setProperty("--cj-origin-y",((origin.y-rect.top)/Math.max(1,rect.height)*100)+"%");
    nav.dataset.cjOrigin="true";requestAnimationFrame(()=>delete nav.dataset.cjOrigin);setMenu(true);
  }
  menuButton.addEventListener("click",()=>{if(radial.dataset.open==="true")setMenu(false);else{const r=menuButton.getBoundingClientRect();openMenu(r.left+r.width/2,r.top+r.height/2);}});
  document.addEventListener("pointerdown",event=>{if(radial.dataset.open==="true"&&!radial.contains(event.target)&&!menuButton.contains(event.target))radial.dataset.open="false";});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&radial.dataset.open==="true"){radial.dataset.open="false";menuButton.setAttribute("aria-expanded","false");menuButton.focus();}});
  searchButton.addEventListener("click",()=>{search.classList.toggle("is-open");if(search.classList.contains("is-open"))searchInput.focus();else searchInput.value="";});
  search.addEventListener("submit",event=>event.preventDefault());
  searchInput.addEventListener("input",()=>{
    const q=searchInput.value.trim().toLowerCase();
    const match=routes.find(route=>route.label.toLowerCase().includes(q));
    searchInput.setAttribute("aria-description",q?(match?"Press Enter to open "+match.label:"No matching page"):"");
  });
  searchInput.addEventListener("keydown",event=>{
    if(event.key==="Enter"){event.preventDefault();const q=searchInput.value.trim().toLowerCase();const match=routes.find(route=>route.label.toLowerCase().includes(q));if(match)window.location.href=match.href;}
    if(event.key==="Escape"){search.classList.remove("is-open");searchInput.value="";searchButton.focus();}
  });
  // Origin-aware context menu: long press on nav anchor opens near the finger.
  let holdTimer=0,holdAnchor=null,holdStart=null,holdHint=null;
  const hint=document.createElement("div");hint.className="cj-hold-confirm";hint.textContent="Release to open quick navigation";document.body.appendChild(hint);
  nav.querySelectorAll("a[data-nav-tab]").forEach(anchor=>{
    anchor.classList.add("cj-squash","cj-hold");
    anchor.addEventListener("pointerdown",event=>{
      if(event.button!==0)return;holdAnchor=anchor;holdStart={x:event.clientX,y:event.clientY};
      clearTimeout(holdTimer);
      holdTimer=setTimeout(()=>{
        if(!holdAnchor)return;
        holdAnchor.dataset.cjHoldReady="true";holdAnchor.style.setProperty("--cj-hold-progress","1");
        hint.dataset.visible="true";holdHint={x:holdStart.x,y:holdStart.y};anchor.dataset.cjSuppressClick="true";
      },520);
    });
    anchor.addEventListener("pointermove",event=>{
      if(!holdStart||!holdAnchor)return;
      if(Math.hypot(event.clientX-holdStart.x,event.clientY-holdStart.y)>12){clearTimeout(holdTimer);holdTimer=0;holdStart=null;holdAnchor=null;}
    });
    const clearHold=event=>{
      if(holdTimer)clearTimeout(holdTimer);
      holdTimer=0;
      if(holdAnchor&&holdAnchor.dataset.cjHoldReady==="true"){
        event.preventDefault();delete holdAnchor.dataset.cjHoldReady;delete holdAnchor.dataset.cjSuppressClick;
        hint.dataset.visible="false";openMenu(holdHint?.x??event.clientX,holdHint?.y??event.clientY);
      }
      if(holdAnchor)holdAnchor.style.removeProperty("--cj-hold-progress");
      holdAnchor=null;holdStart=null;holdHint=null;
    };
    anchor.addEventListener("pointerup",clearHold);
    anchor.addEventListener("pointercancel",clearHold);
    anchor.addEventListener("click",event=>{if(anchor.dataset.cjSuppressClick==="true"){event.preventDefault();delete anchor.dataset.cjSuppressClick;}});
  });
  // All prominent actions compress briefly on activation, then spring back.
  document.querySelectorAll(".hero-link,.project-arrow,.more-work").forEach(el=>{
    el.classList.add("cj-squash");el.addEventListener("pointerdown",()=>el.classList.add("is-squashed"));
    ["pointerup","pointercancel","pointerleave"].forEach(type=>el.addEventListener(type,()=>el.classList.remove("is-squashed")));
  });
  // Card tilt is owned by the shared content motion controller.
  // Liquid heart is a local, persistent-in-view appreciation toggle, not a network action.
  const heart=button("Like this portfolio",["M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6l1.2 1.2L12 21l7.6-7.6 1.2-1.2a5.4 5.4 0 0 0 0-7.6Z"],"cj-heart");
  let liked=false;
  try{liked=window.localStorage.getItem("cj-portfolio-liked")==="true";}catch(_){}
  heart.setAttribute("aria-pressed",String(liked));
  heart.setAttribute("aria-label",liked?"Unlike this portfolio":"Like this portfolio");
  heart.addEventListener("click",()=>{
    liked=!liked;
    heart.setAttribute("aria-pressed",String(liked));
    heart.setAttribute("aria-label",liked?"Unlike this portfolio":"Like this portfolio");
    try{window.localStorage.setItem("cj-portfolio-liked",String(liked));}catch(_){}
  });
  document.body.appendChild(heart);
  // Click outside and the Escape key close floating layers without trapping navigation.
})();

/* Physical magnetic pull, skeleton handoff and scroll progress control. */
(() => {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover:hover) and (pointer:fine)").matches;

  // Magnetic attraction is bounded, follows the pointer, and always resets cleanly.
  if (!reduce && finePointer) {
    document.querySelectorAll(".hero-link,.project-arrow,.more-work,.cj-icon-button").forEach(el => {
      if (el.classList.contains("cj-magnetic")) return;
      el.classList.add("cj-magnetic");
      const strength = 7;
      el.addEventListener("pointermove", event => {
        const r = el.getBoundingClientRect();
        const dx = (event.clientX - (r.left + r.width / 2)) / Math.max(1, r.width / 2);
        const dy = (event.clientY - (r.top + r.height / 2)) / Math.max(1, r.height / 2);
        el.style.setProperty("--cj-mx", (dx * strength) + "px");
        el.style.setProperty("--cj-my", (dy * strength) + "px");
        el.style.setProperty("--cj-tilt", (dx * 2.2) + "deg");
      });
      el.addEventListener("pointerleave", () => {
        el.style.removeProperty("--cj-mx");
        el.style.removeProperty("--cj-my");
        el.style.removeProperty("--cj-tilt");
      });
      el.addEventListener("pointerdown", () => el.classList.add("cj-magnetic-pressed"));
      ["pointerup","pointercancel"].forEach(type => el.addEventListener(type, () => el.classList.remove("cj-magnetic-pressed")));
    });
  }

  // Scroll progress is both a readout and a working return-to-top control.
  const progress = document.createElement("button");
  progress.type = "button";
  progress.className = "cj-progress-button";
  progress.setAttribute("aria-label","Reading progress 0 percent. Return to top");
  progress.title = "Reading progress";
  progress.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><circle class="cj-progress-track" cx="22" cy="22" r="18"></circle><circle class="cj-progress-value" cx="22" cy="22" r="18"></circle><path d="M22 29V15m-6 6 6-6 6 6"></path></svg>';
  document.body.appendChild(progress);
  const ring = progress.querySelector(".cj-progress-value");
  const circumference = 2 * Math.PI * 18;
  ring.style.strokeDasharray = String(circumference);
  ring.style.strokeDashoffset = String(circumference);
  let progressFrame = 0;
  const updateProgress = () => {
    progressFrame = 0;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const amount = Math.min(1, Math.max(0, window.scrollY / max));
    ring.style.strokeDashoffset = String(circumference * (1 - amount));
    progress.setAttribute("aria-label","Reading progress " + Math.round(amount * 100) + " percent. Return to top");
    progress.dataset.scrolled = String(amount > 0.03);
  };
  const scheduleProgress = () => { if (!progressFrame) progressFrame = requestAnimationFrame(updateProgress); };
  window.addEventListener("scroll",scheduleProgress,{passive:true});
  window.addEventListener("resize",scheduleProgress,{passive:true});
  progress.addEventListener("click",() => window.scrollTo({top:0,behavior:reduce?"auto":"smooth"}));
  updateProgress();
})();
