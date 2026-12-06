/* Dynamic Liquid Glass navigation.
   The full capsule retains its convex-lens displacement and adaptive scene response.
   Active navigation state is communicated through label colour only. */
(() => {
  const nav = document.querySelector(".nav");
  if (!nav) return;

  const glass = nav.querySelector(".nav__glass");
  const tabs = Array.from(nav.querySelectorAll("[data-nav-tab]"));
  if (!glass || !tabs.length) return;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smoothstep = (edge0, edge1, value) => {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const hasChromiumBackdropRefraction = () => {
    const brands = navigator.userAgentData && Array.isArray(navigator.userAgentData.brands)
      ? navigator.userAgentData.brands.map(item => item.brand)
      : [];
    const chromiumBrand = brands.some(name => /Chromium|Google Chrome|Microsoft Edge|Opera/i.test(name));
    const ua = navigator.userAgent || "";
    const chromiumUA = /(?:Chrome|Chromium|Edg|OPR)\//.test(ua) && !/(?:CriOS|FxiOS|EdgiOS)\//.test(ua);
    return Boolean((chromiumBrand || chromiumUA) &&
      window.CSS &&
      CSS.supports("backdrop-filter", 'url("#cj-liquid-glass-nav-filter") blur(1px)'));
  };

  let filterImage = null;
  let refractionFilter = null;

  const installRefractionFilter = () => {
    const svgNS = "http://www.w3.org/2000/svg";
    const filterSvg = document.createElementNS(svgNS, "svg");
    filterSvg.setAttribute("aria-hidden", "true");
    filterSvg.setAttribute("width", "1");
    filterSvg.setAttribute("height", "1");
    filterSvg.setAttribute("focusable", "false");
    filterSvg.style.cssText = "position:fixed;left:-2px;top:-2px;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";

    const defs = document.createElementNS(svgNS, "defs");
    refractionFilter = document.createElementNS(svgNS, "filter");
    refractionFilter.setAttribute("id", "cj-liquid-glass-nav-filter");
    refractionFilter.setAttribute("filterUnits", "userSpaceOnUse");
    refractionFilter.setAttribute("primitiveUnits", "userSpaceOnUse");
    refractionFilter.setAttribute("color-interpolation-filters", "sRGB");

    filterImage = document.createElementNS(svgNS, "feImage");
    filterImage.setAttribute("x", "0");
    filterImage.setAttribute("y", "0");
    filterImage.setAttribute("width", "1");
    filterImage.setAttribute("height", "1");
    filterImage.setAttribute("preserveAspectRatio", "none");
    filterImage.setAttribute("result", "cj-refraction-map");

    const displacement = document.createElementNS(svgNS, "feDisplacementMap");
    displacement.setAttribute("in", "SourceGraphic");
    displacement.setAttribute("in2", "cj-refraction-map");
    displacement.setAttribute("scale", "18");
    displacement.setAttribute("xChannelSelector", "R");
    displacement.setAttribute("yChannelSelector", "G");
    displacement.setAttribute("result", "cj-refracted-backdrop");

    refractionFilter.append(filterImage, displacement);
    defs.appendChild(refractionFilter);
    filterSvg.appendChild(defs);
    document.body.appendChild(filterSvg);
  };

  // Build a full-nav convex lens map, independent of the active-tab fluid.
  // A spherical-cap thickness profile gives a spatially varying optical path.
  // The thin-lens approximation maps its thickness gradient to lateral ray shift.
  const bakeRefractionMap = () => {
    if (!filterImage || !refractionFilter) return;
    const rect = nav.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;

    const bleedX = rect.width * .08;
    const bleedY = rect.height * .24;
    refractionFilter.setAttribute("x", (-bleedX).toFixed(2));
    refractionFilter.setAttribute("y", (-bleedY).toFixed(2));
    refractionFilter.setAttribute("width", (rect.width + bleedX * 2).toFixed(2));
    refractionFilter.setAttribute("height", (rect.height + bleedY * 2).toFixed(2));
    filterImage.setAttribute("x", "0");
    filterImage.setAttribute("y", "0");
    filterImage.setAttribute("width", rect.width.toFixed(2));
    filterImage.setAttribute("height", rect.height.toFixed(2));

    const mapWidth = Math.round(clamp(rect.width * 1.5, 320, 768));
    const mapHeight = Math.round(clamp(mapWidth * rect.height / rect.width, 72, 192));
    const map = document.createElement("canvas");
    map.width = mapWidth;
    map.height = mapHeight;
    const mapContext = map.getContext("2d", { alpha: false });
    if (!mapContext) return;

    const image = mapContext.createImageData(mapWidth, mapHeight);
    const radius = Math.max(1, rect.height * .5);
    const halfStraight = Math.max(0, rect.width * .5 - radius);
    const ior = 1.50;
    const centreThickness = rect.height * .30;
    const maxOffset = Math.min(13, rect.height * .24);
    const edgeSoftness = .035;

    for (let py = 0; py < mapHeight; py++) {
      const y = ((py + .5) / mapHeight - .5) * rect.height;
      for (let px = 0; px < mapWidth; px++) {
        const x = ((px + .5) / mapWidth - .5) * rect.width;
        const axisX = clamp(x, -halfStraight, halfStraight);
        const dx = x - axisX;
        const dy = y;
        const radial = Math.hypot(dx, dy) / radius;
        const index = (py * mapWidth + px) * 4;
        let offsetX = 0;
        let offsetY = 0;

        if (radial < 1 - edgeSoftness && radial > .0001) {
          const radialSquared = radial * radial;
          const profile = Math.sqrt(Math.max(.0001, 1 - radialSquared));
          // Thickness t(r) = t0 * sqrt(1 - r^2). Its gradient is
          // dt/dr = -t0*r/(R*sqrt(1-r^2)).
          // Apparent depth and local slope determine lateral image shift.
          // Thickness is in CSS pixels; slope and index terms are dimensionless.
          const apparentDepthFactor = (ior - 1) / ior;
          offsetX = clamp(-centreThickness * apparentDepthFactor * (dx / radius) / profile, -maxOffset, maxOffset);
          offsetY = clamp(-centreThickness * apparentDepthFactor * (dy / radius) / profile, -maxOffset, maxOffset);
          const edgeFade = smoothstep(1, 1 - edgeSoftness, radial);
          offsetX *= edgeFade;
          offsetY *= edgeFade;
        }

        // feDisplacementMap samples R/G around 0.5. Encode pixel offsets
        // against its configured scale, retaining a neutral 128/128 field.
        const scale = maxOffset * 2;
        image.data[index] = Math.round(clamp(128 + offsetX / scale * 255, 0, 255));
        image.data[index + 1] = Math.round(clamp(128 + offsetY / scale * 255, 0, 255));
        image.data[index + 2] = 128;
        image.data[index + 3] = 255;
      }
    }

    mapContext.putImageData(image, 0, 0);
    const url = map.toDataURL("image/png");
    filterImage.setAttribute("href", url);
    filterImage.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", url);
    const displacement = refractionFilter.querySelector("feDisplacementMap");
    if (displacement) displacement.setAttribute("scale", (maxOffset * 2).toFixed(2));
  };

  const refractionAvailable = hasChromiumBackdropRefraction();
  if (refractionAvailable) {
    installRefractionFilter();
    glass.style.setProperty(
      "backdrop-filter",
      'url("#cj-liquid-glass-nav-filter") blur(1.15px) saturate(1.42)'
    );
    glass.style.setProperty(
      "-webkit-backdrop-filter",
      'url("#cj-liquid-glass-nav-filter") blur(1.15px) saturate(1.42)'
    );
  }
  nav.dataset.liquidGlass = refractionAvailable ? "refraction" : "frosted";
  // The browser does not expose arbitrary composited backdrop pixels to JavaScript.
  // This samples rendered DOM colors and same-origin image pixels as a safe approximation.
  const adaptiveCanvas = document.createElement("canvas");
  adaptiveCanvas.width = adaptiveCanvas.height = 1;
  const adaptiveContext = adaptiveCanvas.getContext("2d", { willReadFrequently: true });
  const parseRgb = value => {
    const match = String(value).match(/rgba?\(([^)]+)\)/);
    if (!match) return null;
    const values = match[1].split(/[, ]+/).map(Number);
    return values.length >= 3 && values.slice(0, 3).every(Number.isFinite) && (values.length < 4 || values[3] > .03) ? values.slice(0, 3) : null;
  };
  const luminance = rgb => {
    const linear = rgb.map(channel => { const value = channel / 255; return value <= .04045 ? value / 12.92 : Math.pow((value + .055) / 1.055, 2.4); });
    return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  };
  const sceneColor = element => {
    let node = element;
    while (node && node !== document.documentElement) {
      const value = getComputedStyle(node).backgroundColor;
      const color = parseRgb(value);
      if (color) return color;
      node = node.parentElement;
    }
    return parseRgb(getComputedStyle(document.body).backgroundColor) || [7, 19, 41];
  };
  const imageColor = element => {
    if (!adaptiveContext || element?.tagName !== "IMG" || !element.complete || !element.naturalWidth) return null;
    try { adaptiveContext.clearRect(0, 0, 1, 1); adaptiveContext.drawImage(element, element.naturalWidth / 2, element.naturalHeight / 2, 1, 1, 0, 0, 1, 1); const p = adaptiveContext.getImageData(0, 0, 1, 1).data; return [p[0], p[1], p[2]]; } catch { return null; }
  };
  let adaptiveFrame = 0;
  const updateAdaptiveMaterial = () => {
    adaptiveFrame = 0;
    if (!nav.isConnected) return;
    const visibility = nav.style.visibility;
    nav.style.visibility = "hidden";
    const rect = nav.getBoundingClientRect();
    const colors = [];
    let textSamples = 0;
    for (let i = 0; i < 9; i++) {
      const element = document.elementsFromPoint(rect.left + rect.width * ((i + .5) / 9), rect.top + rect.height / 2).find(item => !nav.contains(item));
      if (!element) continue;
      if (/^(P|H[1-6]|SPAN|A|BUTTON|LI|LABEL|SMALL|STRONG|EM)$/.test(element.tagName) && element.textContent?.trim()) textSamples++;
      colors.push(imageColor(element) || sceneColor(element));
    }
    nav.style.visibility = visibility;
    if (!colors.length) return;
    const ambient = [0,1,2].map(k => Math.round(colors.reduce((sum, rgb) => sum + rgb[k], 0) / colors.length));
    const light = luminance(ambient) > .42;
    const busy = textSamples >= 2;
    const foreground = light ? "13, 22, 39" : "245, 248, 255";
    const activeForeground = light ? "28, 91, 190" : "143, 197, 255";
    nav.dataset.tone = light ? "light" : "dark";
    nav.dataset.backdropText = busy ? "true" : "false";
    nav.style.setProperty("--nav-ambient-rgb", ambient.join(", "));
    nav.style.setProperty("--nav-surface-rgb", light ? "255, 255, 255" : "225, 236, 255");
    nav.style.setProperty("--nav-shadow-rgb", light ? "15, 25, 42" : "0, 5, 18");
    nav.style.setProperty("--nav-foreground", `rgb(${foreground})`);
    nav.style.setProperty("--nav-label", `rgba(${foreground}, .94)`);
    nav.style.setProperty("--nav-label-active", `rgb(${activeForeground})`);
    nav.style.setProperty("--nav-border-alpha", light ? ".34" : ".25");
    nav.style.setProperty("--nav-ambient-strength", light ? ".15" : ".24");
    nav.style.setProperty("--nav-surface-alpha", light ? ".24" : ".13");
    nav.style.setProperty("--nav-lower-alpha", light ? ".17" : ".30");
    nav.style.setProperty("--nav-shadow-alpha", busy ? ".34" : ".20");
    nav.style.setProperty("--nav-shadow-depth", busy ? "5" : "2");
  };
  const scheduleAdaptiveMaterial = () => { if (!adaptiveFrame) adaptiveFrame = requestAnimationFrame(updateAdaptiveMaterial); };
  window.addEventListener("scroll", scheduleAdaptiveMaterial, { passive: true });
  window.addEventListener("resize", scheduleAdaptiveMaterial, { passive: true });
  window.addEventListener("pageshow", scheduleAdaptiveMaterial);
  document.addEventListener("load", scheduleAdaptiveMaterial, true);
  scheduleAdaptiveMaterial();

  // Keep the outer capsule optics in sync with responsive geometry.
  window.addEventListener("resize", bakeRefractionMap, { passive: true });
  window.addEventListener("pageshow", bakeRefractionMap);
  if (window.ResizeObserver) {
    const navResizeObserver = new ResizeObserver(bakeRefractionMap);
    navResizeObserver.observe(nav);
  }
  if (document.fonts?.ready) document.fonts.ready.then(bakeRefractionMap);
  bakeRefractionMap();
})();
