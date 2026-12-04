/* Dynamic Liquid Glass navigation for the shared site header.
   Chromium gets live backdrop refraction from a baked SVG displacement map.
   Other engines retain the translucent material, adaptive lighting and rim. */
(() => {
  const nav = document.querySelector(".nav");
  if (!nav) return;

  const pill = nav.querySelector(".nav__pill");
  const glass = nav.querySelector(".nav__glass");
  const tabs = Array.from(nav.querySelectorAll("[data-nav-tab]"));
  if (!pill || !glass || !tabs.length) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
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
  let filterSvg = null;
  let refractionFilter = null;

  const installRefractionFilter = () => {
    const svgNS = "http://www.w3.org/2000/svg";
    filterSvg = document.createElementNS(svgNS, "svg");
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

  const bakeRefractionMap = () => {
    if (!filterImage) return;

    const rect = nav.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;

    const filterBleedX = rect.width * .12;
    const filterBleedY = rect.height * .35;
    refractionFilter.setAttribute("x", (-filterBleedX).toFixed(2));
    refractionFilter.setAttribute("y", (-filterBleedY).toFixed(2));
    refractionFilter.setAttribute("width", (rect.width + filterBleedX * 2).toFixed(2));
    refractionFilter.setAttribute("height", (rect.height + filterBleedY * 2).toFixed(2));
    filterImage.setAttribute("x", "0");
    filterImage.setAttribute("y", "0");
    filterImage.setAttribute("width", rect.width.toFixed(2));
    filterImage.setAttribute("height", rect.height.toFixed(2));

    const mapWidth = Math.round(clamp(rect.width * 1.2, 256, 512));
    const mapHeight = Math.round(clamp(mapWidth * rect.height / rect.width, 64, 160));
    const canvas = document.createElement("canvas");
    canvas.width = mapWidth;
    canvas.height = mapHeight;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return;

    const pixels = context.createImageData(mapWidth, mapHeight);
    const halfWidth = rect.width / 2;
    const halfHeight = rect.height / 2;
    const radius = Math.max(1, halfHeight - .8);
    const halfStraight = Math.max(0, halfWidth - radius);
    const edgeDepth = clamp(rect.height * .19, 6, 13);

    for (let py = 0; py < mapHeight; py++) {
      const y = ((py + .5) / mapHeight - .5) * rect.height;
      for (let px = 0; px < mapWidth; px++) {
        const x = ((px + .5) / mapWidth - .5) * rect.width;
        const closestX = clamp(x, -halfStraight, halfStraight);
        const dx = x - closestX;
        const dy = y;
        const distance = Math.hypot(dx, dy);
        const depth = radius - distance;
        const offset = (py * mapWidth + px) * 4;

        let red = 128;
        let green = 128;
        if (depth > 0 && distance > .001) {
          const intensity = 1 - smoothstep(0, edgeDepth, depth);
          const inwardX = -dx / distance;
          const inwardY = -dy / distance;
          const strength = 112 * intensity;
          red = Math.round(clamp(128 + inwardX * strength, 0, 255));
          green = Math.round(clamp(128 + inwardY * strength, 0, 255));
        }

        pixels.data[offset] = red;
        pixels.data[offset + 1] = green;
        pixels.data[offset + 2] = 128;
        pixels.data[offset + 3] = 255;
      }
    }

    context.putImageData(pixels, 0, 0);
    const dataUrl = canvas.toDataURL("image/png");
    filterImage.setAttribute("href", dataUrl);
    filterImage.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", dataUrl);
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

  let hoverTab = null;
  let focusTab = null;
  let target = null;
  let x = 0;
  let width = 0;
  let filteredVelocityX = 0;
  let animationFrame = 0;
  let lastFrameTime = 0;
  let initialized = false;
  let baseWidth = 1;

  // Viscous fluid tracking. Exponential drag replaces spring force entirely.
  // The surface stretches along its direction of travel and relaxes through
  // surface tension as its momentum dissipates.
  const fluidResponse = .082;
  const velocitySmoothing = .16;
  const maxStretch = 19;
  const maxVerticalCompression = .045;

  const activeTab = () =>
    focusTab ||
    hoverTab ||
    tabs.find(tab => tab.hasAttribute("aria-current")) ||
    tabs[0];

  const applyPill = () => {
    const direction = Math.sign(filteredVelocityX);
    const stretch = clamp(Math.abs(filteredVelocityX) * .026, 0, maxStretch);
    const verticalCompression = clamp(Math.abs(filteredVelocityX) * .000065, 0, maxVerticalCompression);
    const visualX = x - (direction < 0 ? stretch : 0);
    const visualWidth = Math.max(1, width + stretch);
    const scaleX = baseWidth > 0 ? visualWidth / baseWidth : 1;
    const scaleY = 1 - verticalCompression;

    pill.style.transform = "translate3d(" + visualX.toFixed(3) + "px,0,0) scale(" + scaleX.toFixed(5) + "," + scaleY.toFixed(5) + ")";
    pill.style.setProperty("--liquid-leading-radius", direction < 0 ? "32%" : "50%");
    pill.style.setProperty("--liquid-trailing-radius", direction > 0 ? "32%" : "50%");
    pill.setAttribute("data-ready", "");
  };

  const stopFluid = () => {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrameTime = 0;
  };

  const fluidFrame = timestamp => {
    animationFrame = 0;
    if (!target) return;

    const elapsed = lastFrameTime ? Math.max(0, (timestamp - lastFrameTime) / 1000) : 1 / 60;
    lastFrameTime = timestamp;

    if (elapsed > .12) {
      x = target.x;
      width = target.width;
      filteredVelocityX = 0;
      applyPill();
      lastFrameTime = 0;
      return;
    }

    const alpha = 1 - Math.exp(-elapsed / fluidResponse);
    const previousX = x;
    const previousWidth = width;
    x += (target.x - x) * alpha;
    width += (target.width - width) * alpha;

    const instantaneousVelocityX = elapsed > 0 ? (x - previousX) / elapsed : 0;
    const velocityAlpha = 1 - Math.exp(-elapsed / velocitySmoothing);
    filteredVelocityX += (instantaneousVelocityX - filteredVelocityX) * velocityAlpha;
    applyPill();

    if (
      Math.abs(target.x - x) > .035 ||
      Math.abs(target.width - width) > .035 ||
      Math.abs(filteredVelocityX) > .5
    ) {
      animationFrame = requestAnimationFrame(fluidFrame);
      return;
    }

    x = target.x;
    width = target.width;
    filteredVelocityX = 0;
    lastFrameTime = 0;
    applyPill();
  };

  const measure = (instant = false, focusedTab = null) => {
    const item = focusedTab || activeTab();
    if (!item) return;

    const navRect = nav.getBoundingClientRect();
    const tabRect = item.getBoundingClientRect();
    target = {
      x: tabRect.left - navRect.left - nav.clientLeft,
      width: tabRect.width
    };

    // Width is changed only when the destination changes. The visible width
    // itself is animated with scaleX, keeping every animation frame on the
    // compositor friendly transform path.
    if (Math.abs(baseWidth - target.width) > .01) {
      baseWidth = target.width;
      pill.style.width = baseWidth.toFixed(3) + "px";
    }

    if (!initialized || instant || reducedMotion.matches) {
      stopFluid();
      x = target.x;
      width = target.width;
      velocityX = 0;
      velocityWidth = 0;
      initialized = true;
      applyPill();
      return;
    }

    if (!animationFrame) animationFrame = requestAnimationFrame(fluidFrame);
  };

  tabs.forEach(tab => {
    tab.addEventListener("pointerenter", event => {
      if (event.pointerType === "touch") return;
      focusTab = null;
      hoverTab = tab;
      measure();
    });

    tab.addEventListener("focus", () => {
      hoverTab = null;
      focusTab = tab;
      measure(false, tab);
    });
  });

  nav.addEventListener("pointerleave", () => {
    hoverTab = null;
    measure();
    nav.style.setProperty("--cj-light-x", "50%");
    nav.style.setProperty("--cj-light-y", "18%");
    nav.style.setProperty("--cj-light-strength", ".48");
    nav.style.setProperty("--cj-rim-angle", "135deg");
  });

  window.addEventListener("focus", event => {
    const focusedTab = tabs.find(tab => tab === event.target);
    if (!focusedTab) return;
    hoverTab = null;
    focusTab = focusedTab;
    measure(false, focusedTab);
  }, true);

  nav.addEventListener("focusout", event => {
    if (!nav.contains(event.relatedTarget)) {
      focusTab = null;
      measure();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopFluid();
      return;
    }
    measure(true);
  });

  let pointerFrame = 0;
  let pointerEvent = null;
  nav.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    pointerEvent = event;
    if (pointerFrame) return;

    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      if (!pointerEvent) return;
      const rect = nav.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const px = pointerEvent.clientX - rect.left;
      const py = pointerEvent.clientY - rect.top;
      nav.style.setProperty("--cj-light-x", (px / rect.width * 100).toFixed(1) + "%");
      nav.style.setProperty("--cj-light-y", (py / rect.height * 100).toFixed(1) + "%");
      nav.style.setProperty("--cj-light-strength", ".92");
      nav.style.setProperty(
        "--cj-rim-angle",
        (Math.atan2(py - rect.height / 2, px - rect.width / 2) * 180 / Math.PI + 90).toFixed(1) + "deg"
      );
      pointerEvent = null;
    });
  }, { passive: true });

  window.addEventListener("resize", () => {
    measure(true);
    bakeRefractionMap();
  }, { passive: true });

  window.addEventListener("pageshow", () => {
    measure(true);
    bakeRefractionMap();
  });

  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => {
      measure(true);
      bakeRefractionMap();
    });
    observer.observe(nav);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      measure(true);
      bakeRefractionMap();
    });
  }

  const onMotionPreferenceChange = () => measure(true);
  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener("change", onMotionPreferenceChange);
  } else if (reducedMotion.addListener) {
    reducedMotion.addListener(onMotionPreferenceChange);
  }

  measure(true);
  bakeRefractionMap();
})();
