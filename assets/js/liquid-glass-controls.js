/* Liquid Glass optical treatment for the full-width project controls.
   A convex capsule lens is modelled as two refracting interfaces. The ray direction
   at each interface follows vector Snell refraction, not a blur or alpha trick. */
(() => {
  "use strict";
  const bar = document.querySelector(".detail .meta>.nav");
  if (!bar) return;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const smoothstep = (a, b, x) => { const t = clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
  const normalize = v => { const m=Math.hypot(v[0],v[1],v[2])||1; return [v[0]/m,v[1]/m,v[2]/m]; };
  // Vector Snell law. N points into the incident medium; eta=n1/n2.
  const refract = (incident, normal, eta) => {
    const cosI=-(incident[0]*normal[0]+incident[1]*normal[1]+incident[2]*normal[2]);
    const k=1-eta*eta*(1-cosI*cosI);
    if(k<0)return null;
    return normalize([
      eta*incident[0]+(eta*cosI-Math.sqrt(k))*normal[0],
      eta*incident[1]+(eta*cosI-Math.sqrt(k))*normal[1],
      eta*incident[2]+(eta*cosI-Math.sqrt(k))*normal[2]
    ]);
  };
  let filter=null,mapImage=null,mapFrame=0;
  const installFilter=()=>{
    const existing=document.getElementById("cj-controls-optics-defs");
    if(existing){
      filter=existing.querySelector("#cj-controls-liquid-lens");
      mapImage=existing.querySelector("#cj-controls-liquid-lens feImage");
      return;
    }
    const ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg");
    svg.id="cj-controls-optics-defs";
    svg.setAttribute("aria-hidden","true");
    svg.setAttribute("width","0");svg.setAttribute("height","0");
    svg.style.cssText="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    const defs=document.createElementNS(ns,"defs");
    filter=document.createElementNS(ns,"filter");
    filter.id="cj-controls-liquid-lens";
    filter.setAttribute("filterUnits","userSpaceOnUse");
    filter.setAttribute("primitiveUnits","userSpaceOnUse");
    filter.setAttribute("x","-24");
    filter.setAttribute("y","-24");
    filter.setAttribute("width","2000");
    filter.setAttribute("height","256");
    filter.setAttribute("color-interpolation-filters","sRGB");
    mapImage=document.createElementNS(ns,"feImage");
    mapImage.setAttribute("x","0");mapImage.setAttribute("y","0");
    mapImage.setAttribute("width","1");mapImage.setAttribute("height","1");
    mapImage.setAttribute("preserveAspectRatio","none");
    mapImage.setAttribute("result","lens-map");
    const displacement=document.createElementNS(ns,"feDisplacementMap");
    displacement.setAttribute("in","SourceGraphic");
    displacement.setAttribute("in2","lens-map");
    displacement.setAttribute("xChannelSelector","R");
    displacement.setAttribute("yChannelSelector","G");
    displacement.setAttribute("scale","1");
    filter.append(mapImage,displacement);defs.appendChild(filter);svg.appendChild(defs);document.body.appendChild(svg);
  };
  const bakeLens=()=>{
    mapFrame=0;
    if(!filter||!mapImage||!bar.isConnected)return;
    const rect=bar.getBoundingClientRect(),width=rect.width,height=rect.height;
    if(width<4||height<4)return;
    const mapWidth=Math.round(clamp(width*1.15,384,768));
    const mapHeight=Math.round(clamp(mapWidth*height/width,48,128));
    const canvas=document.createElement("canvas");canvas.width=mapWidth;canvas.height=mapHeight;
    const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)return;
    const pixels=ctx.createImageData(mapWidth,mapHeight);
    const radius=Math.max(1,height*.5);
    const straightHalf=Math.max(0,width*.5-radius);
    const refractiveIndex=1.47;
    const sagAtCentre=height*.22;
    const edgeThickness=height*.075;
    const sceneDistance=height*.72;
    const maxDisplacement=Math.min(18,height*.31);
    const incident=[0,0,-1];
    for(let py=0;py<mapHeight;py++){
      const y=((py+.5)/mapHeight-.5)*height;
      for(let px=0;px<mapWidth;px++){
        const x=((px+.5)/mapWidth-.5)*width;
        const axisX=clamp(x,-straightHalf,straightHalf);
        const dx=x-axisX;
        const radial=Math.hypot(dx,y)/radius;
        const index=(py*mapWidth+px)*4;
        let sourceX=0,sourceY=0;
        if(radial<.985&&radial>.0001){
          const root=Math.sqrt(Math.max(.0004,1-radial*radial));
          const edgeFade=smoothstep(.985,.82,radial);
          // Biconvex sag s(r)=s0*sqrt(1-r²), with analytic surface gradient.
          const gx=-sagAtCentre*dx/(radius*radius*root);
          const gy=-sagAtCentre*y/(radius*radius*root);
          const gxSoft=gx*edgeFade,gySoft=gy*edgeFade;
          const topNormal=normalize([-gxSoft,-gySoft,1]);
          const inside=refract(incident,topNormal,1/refractiveIndex);
          if(inside){
            const thickness=edgeThickness+2*sagAtCentre*root;
            const insideDistance=thickness/Math.max(.25,Math.abs(inside[2]));
            const internalX=inside[0]*insideDistance,internalY=inside[1]*insideDistance;
            const bottomNormal=normalize([gxSoft,gySoft,1]);
            const outgoing=refract(inside,bottomNormal,refractiveIndex);
            if(outgoing&&outgoing[2]<-.0001){
              const externalDistance=sceneDistance/Math.max(.2,-outgoing[2]);
              sourceX=internalX+outgoing[0]*externalDistance;
              sourceY=internalY+outgoing[1]*externalDistance;
            }
          }
          sourceX=clamp(sourceX,-maxDisplacement,maxDisplacement);
          sourceY=clamp(sourceY,-maxDisplacement,maxDisplacement);
        }
        // SVG samples P(x+scale*(channel-.5)); R/G encode signed ray offsets.
        const encode=value=>Math.round(clamp(128+value/(2*maxDisplacement)*255,0,255));
        pixels.data[index]=encode(sourceX);pixels.data[index+1]=encode(sourceY);
        pixels.data[index+2]=128;pixels.data[index+3]=255;
      }
    }
    ctx.putImageData(pixels,0,0);
    const url=canvas.toDataURL("image/png");
    mapImage.setAttribute("href",url);
    mapImage.setAttributeNS("http://www.w3.org/1999/xlink","xlink:href",url);
    mapImage.setAttribute("x","0");mapImage.setAttribute("y","0");
    mapImage.setAttribute("width",width.toFixed(2));mapImage.setAttribute("height",height.toFixed(2));
    filter.setAttribute("x",(-width*.12).toFixed(2));
    filter.setAttribute("y",(-height*.42).toFixed(2));
    filter.setAttribute("width",(width*1.24).toFixed(2));
    filter.setAttribute("height",(height*1.84).toFixed(2));
    const displacement=filter.querySelector("feDisplacementMap");
    if(displacement)displacement.setAttribute("scale",(maxDisplacement*2).toFixed(2));
    bar.dataset.optics="refraction";
  };
  const scheduleBake=()=>{if(!mapFrame)mapFrame=requestAnimationFrame(bakeLens);};
  const sampleTone=()=>{
    if(!bar.isConnected)return;
    const rect=bar.getBoundingClientRect(),oldVisibility=bar.style.visibility;
    bar.style.visibility="hidden";
    const samples=[];
    for(let i=0;i<7;i++){
      const element=document.elementsFromPoint(rect.left+rect.width*((i+.5)/7),rect.top+rect.height*.5).find(node=>!bar.contains(node));
      if(!element)continue;
      let node=element,color=null;
      while(node&&node!==document.documentElement){
        const match=getComputedStyle(node).backgroundColor.match(/rgba?\(([^)]+)\)/);
        if(match){const channels=match[1].split(/[, ]+/).map(Number);if(channels.length>=3&&channels.slice(0,3).every(Number.isFinite)&&(channels[3]===undefined||channels[3]>.03)){color=channels.slice(0,3);break;}}
        node=node.parentElement;
      }
      if(color)samples.push(color);
    }
    bar.style.visibility=oldVisibility;
    if(!samples.length)return;
    const rgb=[0,1,2].map(k=>samples.reduce((sum,sample)=>sum+sample[k],0)/samples.length);
    const linear=rgb.map(v=>{const c=v/255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);});
    const luminance=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];
    bar.dataset.tone=luminance>.42?"light":"dark";
  };
  installFilter();
  const supported=window.CSS&&CSS.supports("backdrop-filter",'url("#cj-controls-liquid-lens") saturate(1.42) contrast(1.045)');
  if(!supported)bar.dataset.optics="frosted";
  scheduleBake();sampleTone();
  if(window.ResizeObserver){const observer=new ResizeObserver(()=>{scheduleBake();sampleTone();});observer.observe(bar);}
  window.addEventListener("resize",scheduleBake,{passive:true});
  window.addEventListener("pageshow",scheduleBake);
  window.addEventListener("scroll",sampleTone,{passive:true});
  let pointerFrame=0;
  bar.addEventListener("pointermove",event=>{
    if(pointerFrame)return;
    pointerFrame=requestAnimationFrame(()=>{
      pointerFrame=0;const rect=bar.getBoundingClientRect();
      bar.style.setProperty("--lg-x",clamp((event.clientX-rect.left)/rect.width,0,1)*100+"%");
      bar.style.setProperty("--lg-y",clamp((event.clientY-rect.top)/rect.height,0,1)*100+"%");
    });
  },{passive:true});
  bar.addEventListener("pointerleave",()=>{bar.style.setProperty("--lg-x","50%");bar.style.setProperty("--lg-y","0%");});
})();
