(() => {
  const root=document.documentElement;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const loader=document.createElement("div");
  loader.className="cj-progress-loader";
  loader.setAttribute("role","status");
  loader.setAttribute("aria-live","polite");
  loader.innerHTML=`
    <svg class="cj-progress-face" viewBox="0 0 120 74" role="img" aria-label="Page loading progress">
      <g data-digits transform="translate(56,31)">
        <text data-hundreds x="-34" y="0" text-anchor="middle" dominant-baseline="central" fill="#EAF0FF" font-family="'JetBrains Mono',monospace" font-weight="800" font-size="34" opacity="0">1</text>
        <text data-tens x="-12" y="0" text-anchor="middle" dominant-baseline="central" fill="#F2F0E6" font-family="'JetBrains Mono',monospace" font-weight="800" font-size="34">0</text>
        <g data-right-eye transform="translate(12,0)"><text data-ones x="0" y="0" text-anchor="middle" dominant-baseline="central" fill="#F2F0E6" font-family="'JetBrains Mono',monospace" font-weight="800" font-size="34">0</text></g>
        <text data-percent x="33" y="-6" text-anchor="middle" dominant-baseline="central" fill="#35D6E8" font-family="'JetBrains Mono',monospace" font-weight="700" font-size="14">%</text>
      </g>
      <path data-smile d="M 56 56 Q 60 56 64 56" fill="none" stroke="#35D6E8" stroke-width="3" stroke-linecap="square"/>
    </svg>
    <div class="cj-progress-track" aria-hidden="true"><span class="cj-progress-fill"></span></div>
    <span class="cj-progress-caption">CONNECTING</span>`;
  const q=s=>loader.querySelector(s);
  const digits=q("[data-digits]"),hundreds=q("[data-hundreds]"),tens=q("[data-tens]");
  const ones=q("[data-ones]"),percent=q("[data-percent]"),rightEye=q("[data-right-eye]");
  const smile=q("[data-smile]"),fill=q(".cj-progress-fill"),caption=q(".cj-progress-caption");
  const clamp=(v,a,b)=>Math.min(Math.max(v,a),b),lerp=(a,b,t)=>a+(b-a)*t;
  let done=document.readyState==="complete",shown=false,progress=0,morph=0,raf=0;
  let started=0,last=0,left=56,right=64,base=56,control=56,blinkTimer=0,blinked=false,blink=false,blinkTime=0,removeTimer=0,showTimer=0;

  const render=now=>{
    raf=0;if(!shown)return;
    const dt=last?Math.min(now-last,50):16;last=now;
    if(!done) progress=Math.max(progress,Math.min(92,4+88*(1-Math.exp(-(now-started)/5200))));
    else progress=100;
    const value=Math.round(progress);
    const targetMorph=done&&value===100?1:0;
    if(reduced.matches){morph=targetMorph;}
    else morph=lerp(morph,targetMorph,.13);
    const faceValue=reduced.matches?progress:lerp(render.current||0,progress,.14);
    render.current=faceValue;
    const shownValue=Math.round(faceValue);
    loader.setAttribute("aria-label","Loading page, "+shownValue+" percent");
    fill.style.width=shownValue+"%";
    if(morph>.94&&!blinked&&!blinkTimer)blinkTimer=setTimeout(()=>{blinkTimer=0;if(morph>.92&&!blinked){blinked=true;blink=true;blinkTime=0;}},320);
    if(morph<.65){clearTimeout(blinkTimer);blinkTimer=0;blinked=false;blink=false;rightEye.setAttribute("transform","translate(12,0)");}
    if(shownValue<100){
      const pair=String(shownValue).padStart(2,"0");tens.textContent=pair[0];ones.textContent=pair[1];
      hundreds.setAttribute("opacity","0");percent.setAttribute("opacity",String(1-morph));
    }else{
      tens.textContent="0";ones.textContent="0";
      hundreds.setAttribute("opacity",String(clamp(1-morph*1.4,0,1)));
      hundreds.setAttribute("x",String(lerp(-34,-22,morph)));
      percent.setAttribute("opacity",String(clamp(1-morph*1.6,0,1)));
    }
    digits.setAttribute("transform","translate("+lerp(56,60,morph)+",31)");
    const eased=1-(1-faceValue)*(1-faceValue),half=lerp(4,22,faceValue)+morph*3;
    const y=lerp(56,52,eased),dip=lerp(0,14,Math.pow(faceValue,1.15))+morph*4;
    left=lerp(left,60-half,.18);right=lerp(right,60+half,.18);
    base=lerp(base,y,.18);control=lerp(control,y+dip,.18);
    smile.setAttribute("d","M "+left+" "+base+" Q 60 "+control+" "+right+" "+base);
    smile.setAttribute("stroke-width",String(lerp(2.5,3.8,faceValue)));
    if(blink){blinkTime+=dt;const t=clamp(blinkTime/240,0,1);rightEye.setAttribute("transform","translate(12,0) scale(1,"+(1-.92*Math.sin(Math.PI*t))+")");if(t>=1){blink=false;rightEye.setAttribute("transform","translate(12,0)");}}
    if(!done||morph<.999)raf=requestAnimationFrame(render);
  };

  const show=()=>{
    if(done||shown)return;shown=true;started=performance.now();
    if(!loader.isConnected)document.body.appendChild(loader);
    root.classList.add("cj-loading-visible");
    const main=document.querySelector("main");if(main)main.setAttribute("aria-busy","true");
    caption.textContent="LOADING";
    raf=requestAnimationFrame(render);
  };
  const clear=()=>{
    root.classList.remove("cj-loading-visible","cj-loading-dismiss");
    const main=document.querySelector("main");if(main)main.removeAttribute("aria-busy");
    if(loader.isConnected)loader.remove();shown=false;
  };
  const finish=()=>{
    if(done)return;done=true;clearTimeout(showTimer);
    if(!shown){clear();return;}
    progress=100;caption.textContent="PAGE READY";
    if(!raf)raf=requestAnimationFrame(render);
    const dismiss=()=>{
      if(morph<.999&&!reduced.matches){removeTimer=setTimeout(dismiss,40);return;}
      root.classList.add("cj-loading-dismiss");
      const main=document.querySelector("main");if(main)main.removeAttribute("aria-busy");
      removeTimer=setTimeout(clear,380);
    };
    removeTimer=setTimeout(dismiss,reduced.matches?80:180);
  };

  document.addEventListener("DOMContentLoaded",()=>{if(!done&&!loader.isConnected)document.body.appendChild(loader);},{once:true});
  if(!done){showTimer=setTimeout(show,180);window.addEventListener("load",finish,{once:true});}
  window.addEventListener("pageshow",event=>{
    if(event.persisted){clearTimeout(showTimer);clearTimeout(removeTimer);clearTimeout(blinkTimer);if(raf)cancelAnimationFrame(raf);done=true;clear();}
  });
})();