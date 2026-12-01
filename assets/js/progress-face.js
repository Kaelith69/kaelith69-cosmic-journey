(() => {
  const clamp=(v,a,b)=>Math.min(Math.max(v,a),b),lerp=(a,b,t)=>a+(b-a)*t;
  const markup=[
    "<svg class='repo-loading-svg' viewBox='0 0 120 74' role='img' aria-label='Loading progress'>",
    "<g data-digits transform='translate(56, 31)'>",
    "<text data-hundreds x='-34' y='0' text-anchor='middle' dominant-baseline='central' fill='#EAF0FF' font-family=\"'JetBrains Mono',monospace\" font-weight='800' font-size='34' opacity='0'>1</text>",
    "<g transform='translate(-12, 0)'><text data-tens x='0' y='0' text-anchor='middle' dominant-baseline='central' fill='#F2F0E6' font-family=\"'JetBrains Mono',monospace\" font-weight='800' font-size='34'>0</text></g>",
    "<g data-right-eye transform='translate(12, 0)'><text data-ones x='0' y='0' text-anchor='middle' dominant-baseline='central' fill='#F2F0E6' font-family=\"'JetBrains Mono',monospace\" font-weight='800' font-size='34'>0</text></g>",
    "<text data-percent x='33' y='-6' text-anchor='middle' dominant-baseline='central' fill='#35D6E8' font-family=\"'JetBrains Mono',monospace\" font-weight='700' font-size='14'>%</text>",
    "</g><path data-smile d='M 56 56 Q 60 56 64 56' fill='none' stroke='#35D6E8' stroke-width='3' stroke-linecap='square'/></svg>",
    "<span class='repo-loading-caption' data-caption>CONNECTING TO GITHUB</span>"
  ].join("");
  function create(container,options={}){
    if(!container)throw new TypeError("A progress loader container is required.");
    container.innerHTML=markup;
    container.setAttribute("role","progressbar");
    container.setAttribute("aria-valuemin","0");
    container.setAttribute("aria-valuemax","100");
    container.setAttribute("aria-valuenow","0");
    container.setAttribute("aria-label",options.ariaLabel||"Loading progress");
    const q=s=>container.querySelector(s);
    const hundreds=q("[data-hundreds]"),tens=q("[data-tens]"),ones=q("[data-ones]");
    const percent=q("[data-percent]"),digits=q("[data-digits]"),rightEye=q("[data-right-eye]");
    const smile=q("[data-smile]"),caption=q("[data-caption]");
    let target=0,current=0,morph=0,leftX=56,rightX=64,anchorY=56,controlY=56;
    let blinked=false,blinkActive=false,blinkTime=0,blinkDelay=null,frameId=0,last=performance.now();
    let completed=false,destroyed=false;
    const schedule=()=>{if(!destroyed&&!frameId)frameId=requestAnimationFrame(frame)};
    const set=value=>{target=clamp(Number(value)/100||0,0,1);if(target<.992)completed=false;schedule()};
    const setCaption=value=>{if(typeof value==="string")caption.textContent=value};
    function frame(now){
      frameId=0;if(destroyed)return;
      const dt=Math.min(now-last,50);last=now;
      current=Math.abs(target-current)<.0002?target:lerp(current,target,.14);
      const number=Math.round(current*100);
      container.setAttribute("aria-valuenow",String(number));
      const targetMorph=number===100&&target>.992?1:0;
      morph=lerp(morph,targetMorph,.13);
      if(Math.abs(targetMorph-morph)<.001)morph=targetMorph;
      if(morph>.94&&!blinked&&blinkDelay===null){
        blinkDelay=window.setTimeout(()=>{blinkDelay=null;if(morph>.92&&!blinked&&!destroyed){blinked=true;blinkActive=true;blinkTime=0;schedule()}},320);
      }
      if(morph<.65){
        if(blinkDelay!==null)window.clearTimeout(blinkDelay);
        blinkDelay=null;blinked=false;blinkActive=false;blinkTime=0;
        rightEye.setAttribute("transform","translate(12, 0) scale(1, 1)");
      }
      if(number<100){
        const value=String(number).padStart(2,"0");
        tens.textContent=value[0];ones.textContent=value[1];
        hundreds.setAttribute("opacity","0");percent.setAttribute("opacity",String(1-morph));
      }else{
        tens.textContent="0";ones.textContent="0";
        hundreds.setAttribute("opacity",String(clamp(1-morph*1.4,0,1)));
        hundreds.setAttribute("x",String(lerp(-34,-22,morph)));
        percent.setAttribute("opacity",String(clamp(1-morph*1.6,0,1)));
      }
      digits.setAttribute("transform","translate("+lerp(56,60,morph)+", 31)");
      const ease=1-(1-current)*(1-current);
      const half=lerp(4,22,current)+morph*3;
      const y=lerp(56,52,ease),dip=lerp(0,14,Math.pow(current,1.15))+morph*4;
      leftX=lerp(leftX,60-half,.18);rightX=lerp(rightX,60+half,.18);
      anchorY=lerp(anchorY,y,.18);controlY=lerp(controlY,y+dip,.18);
      smile.setAttribute("d","M "+leftX+" "+anchorY+" Q 60 "+controlY+" "+rightX+" "+anchorY);
      smile.setAttribute("stroke-width",String(lerp(2.5,3.8,current)));
      if(blinkActive){
        blinkTime+=dt;const t=clamp(blinkTime/240,0,1);
        rightEye.setAttribute("transform","translate(12, 0) scale(1, "+(1-.92*Math.sin(Math.PI*t))+")");
        if(t>=1){blinkActive=false;rightEye.setAttribute("transform","translate(12, 0) scale(1, 1)")}
      }
      if(targetMorph===1&&morph===1&&blinked&&!blinkActive&&!completed){
        completed=true;if(typeof options.onComplete==="function")options.onComplete();
      }
      if(Math.abs(target-current)>=.0002||Math.abs(targetMorph-morph)>=.001||blinkActive)schedule();
    }
    setCaption(options.caption||"CONNECTING TO GITHUB");
    return {
      set,setCaption,
      destroy(){destroyed=true;if(frameId)cancelAnimationFrame(frameId);if(blinkDelay!==null)window.clearTimeout(blinkDelay);frameId=0;blinkDelay=null}
    };
  }
  window.KaelithProgressFace=Object.freeze({create});
})();