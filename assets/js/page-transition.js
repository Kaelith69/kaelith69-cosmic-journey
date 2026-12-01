(() => {
  const root=document.documentElement,SKIP_KEY="cj-skip-entry-loader";
  const COUNT_DURATION=2400,SMILE_HOLD=620,FADE_DURATION=460;
  let pageReady=document.readyState==="complete",mode=null,destination=null,startedAt=0;
  let frameId=0,removeTimer=0,holdTimer=0,running=false,progressFace=null;
  const clamp=(v,a,b)=>Math.min(Math.max(v,a),b);
  const easeInOut=value=>{const t=clamp(value,0,1);return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2};
  const loader=document.createElement("div");
  loader.className="cj-progress-loader";loader.setAttribute("aria-live","polite");
  const setBusy=busy=>{
    const main=document.querySelector("main");if(!main)return;
    if(busy)main.setAttribute("aria-busy","true");else main.removeAttribute("aria-busy");
  };
  const mount=()=>{
    if(loader.isConnected)return;
    document.documentElement.appendChild(loader);
    progressFace=window.KaelithProgressFace.create(loader,{
      ariaLabel:"Loading page",caption:"LOADING PAGE",onComplete:handleFaceComplete
    });
  };
  const clearTimers=()=>{
    if(frameId)cancelAnimationFrame(frameId);
    if(removeTimer)clearTimeout(removeTimer);
    if(holdTimer)clearTimeout(holdTimer);
    frameId=removeTimer=holdTimer=0;
  };
  const finish=()=>{
    running=false;frameId=0;setBusy(false);
    if(mode==="navigation"&&destination){
      try{sessionStorage.setItem(SKIP_KEY,"1")}catch(_){}
      window.location.assign(destination);return;
    }
    root.classList.add("cj-loading-dismiss");
    removeTimer=window.setTimeout(()=>{
      root.classList.remove("cj-loading-visible","cj-loading-dismiss");
      if(progressFace)progressFace.destroy();
      if(loader.isConnected)loader.remove();
      progressFace=null;mode=null;
    },FADE_DURATION);
  };
  function handleFaceComplete(){
    if(!running)return;
    if(mode==="navigation")holdTimer=window.setTimeout(finish,SMILE_HOLD);
    else finish();
  }
  const start=(nextMode,nextDestination=null)=>{
    mount();if(!progressFace)return;
    clearTimers();mode=nextMode;destination=nextDestination;
    startedAt=performance.now();running=true;
    progressFace.set(0);progressFace.setCaption("LOADING PAGE");
    root.classList.remove("cj-loading-dismiss");
    root.classList.add("cj-loading-visible");
    loader.getBoundingClientRect();setBusy(true);
    frameId=requestAnimationFrame(render);
  };
  function render(now){
    frameId=0;if(!running)return;
    const elapsed=now-startedAt;
    if(mode==="navigation"){
      const value=100*easeInOut(elapsed/COUNT_DURATION);
      progressFace.set(value);progressFace.setCaption(value>=92?"ALMOST THERE":"LOADING PAGE");
      if(value>=100)return;
    }else{
      const value=92*easeInOut(elapsed/COUNT_DURATION);
      progressFace.set(value);progressFace.setCaption(value>=88?"ALMOST THERE":"LOADING PAGE");
      if(elapsed>=COUNT_DURATION&&pageReady){progressFace.set(100);progressFace.setCaption("READY");return}
    }
    frameId=requestAnimationFrame(render);
  }
  const shouldTransition=(event,anchor)=>{
    if(!anchor||event.defaultPrevented)return false;
    if((typeof event.button==="number"&&event.button!==0)||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return false;
    if(anchor.target&&anchor.target.toLowerCase()!=="_self")return false;
    if(anchor.hasAttribute("download"))return false;
    let url;try{url=new URL(anchor.href,window.location.href)}catch(_){return false}
    if(url.origin!==window.location.origin)return false;
    if(url.pathname===window.location.pathname&&url.search===window.location.search)return false;
    return true;
  };
  window.addEventListener("click",event=>{
    const path=typeof event.composedPath==="function"?event.composedPath():[];
    const fromPath=path.find(node=>node&&node.tagName==="A"&&node.href);
    const target=event.target,element=target&&target.nodeType===3?target.parentElement:target;
    const anchor=fromPath||(element&&element.closest?element.closest("a[href]"):null);
    if(!shouldTransition(event,anchor))return;
    event.preventDefault();if(mode==="navigation"&&running)return;
    start("navigation",anchor.href);
  },true);
  const consumeNavigationSkip=()=>{
    try{const skip=sessionStorage.getItem(SKIP_KEY)==="1";if(skip)sessionStorage.removeItem(SKIP_KEY);return skip}
    catch(_){return false}
  };
  const skipEntryLoader=consumeNavigationSkip();
  window.addEventListener("load",()=>{pageReady=true},{once:true});
  window.addEventListener("pageshow",event=>{
    if(!event.persisted)return;
    running=false;clearTimers();if(progressFace)progressFace.destroy();progressFace=null;
    root.classList.remove("cj-loading-visible","cj-loading-dismiss");setBusy(false);
    if(loader.isConnected)loader.remove();mode=null;destination=null;
  });
  if(!skipEntryLoader){
    const startEntryLoader=()=>start("entry");
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startEntryLoader,{once:true});
    else startEntryLoader();
  }
})();