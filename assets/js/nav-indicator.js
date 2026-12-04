/* Gooey liquid navigation indicator.
   Two independently moving fluid lobes are merged by an SVG metaball filter.
   The leading lobe tracks quickly; the trailing lobe lags through viscous drag.
   This is a deliberate visual fluid model, not a claim of CFD simulation. */
(() => {
  const nav = document.querySelector(".nav");
  if (!nav) return;

  const pill = nav.querySelector(".nav__pill");
  const tabs = Array.from(nav.querySelectorAll("[data-nav-tab]"));
  if (!pill || !tabs.length) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const smoothstep = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const svgNS = "http://www.w3.org/2000/svg";
  const filterId = "cj-nav-goo-filter";
  const defsSvg = document.createElementNS(svgNS, "svg");
  defsSvg.setAttribute("aria-hidden", "true");
  defsSvg.setAttribute("focusable", "false");
  defsSvg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  defsSvg.innerHTML = '<defs><filter id="' + filterId + '" x="-35%" y="-80%" width="170%" height="260%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="4.2" result="goo-blur"/><feColorMatrix in="goo-blur" mode="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 18 -8.2" result="goo-threshold"/><feComposite in="SourceGraphic" in2="goo-threshold" operator="atop"/></filter></defs>';
  document.body.appendChild(defsSvg);

  pill.replaceChildren();
  const makeLobe = className => {
    const node = document.createElement("span");
    node.className = className;
    node.setAttribute("aria-hidden", "true");
    pill.appendChild(node);
    return node;
  };
  const leading = makeLobe("nav__liquid-lobe nav__liquid-lobe--leading");
  const trailing = makeLobe("nav__liquid-lobe nav__liquid-lobe--trailing");
  const droplet = makeLobe("nav__liquid-lobe nav__liquid-lobe--droplet");

  let hoverTab = null;
  let focusTab = null;
  let target = null;
  let frame = 0;
  let lastTime = 0;
  let lead = null;
  let tail = null;
  let drop = null;
  let initialized = false;

  const activeTab = () =>
    focusTab ||
    hoverTab ||
    tabs.find(tab => tab.hasAttribute("aria-current")) ||
    tabs[0];

  const readTarget = item => {
    const navRect = nav.getBoundingClientRect();
    const rect = item.getBoundingClientRect();
    return {
      x: rect.left - navRect.left - nav.clientLeft,
      y: rect.top - navRect.top - nav.clientTop,
      width: rect.width,
      height: rect.height
    };
  };

  const place = (node, state) => {
    node.style.width = state.width.toFixed(2) + "px";
    node.style.height = state.height.toFixed(2) + "px";
    node.style.transform = "translate3d(" + state.x.toFixed(2) + "px," + state.y.toFixed(2) + "px,0)";
  };

  const snap = next => {
    target = next;
    lead = { ...next };
    tail = { ...next };
    drop = { ...next, width: Math.max(7, next.height * .22), x: next.x + next.width * .5 };
    place(leading, lead);
    place(trailing, tail);
    place(droplet, drop);
    pill.dataset.ready = "true";
    initialized = true;
  };

  const stop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
  };

  const response = (state, destination, dt, timeConstant) => {
    const amount = 1 - Math.exp(-dt / timeConstant);
    state.x += (destination.x - state.x) * amount;
    state.y += (destination.y - state.y) * amount;
    state.width += (destination.width - state.width) * amount;
    state.height += (destination.height - state.height) * amount;
  };

  const render = timestamp => {
    frame = 0;
    if (!target || document.hidden || reducedMotion.matches) return;
    const dt = lastTime ? clamp((timestamp - lastTime) / 1000, 0, .05) : 1 / 60;
    lastTime = timestamp;

    // Primary lobe responds quickly. The secondary lobe has greater viscous
    // drag, creating a neck and a trailing mass that merge through the goo field.
    response(lead, target, dt, .075);
    response(tail, target, dt, .205);

    const dx = lead.x - tail.x;
    const dy = lead.y - tail.y;
    const distance = Math.hypot(dx, dy);
    const direction = Math.sign(dx || 1);
    const elongation = clamp(distance * .12, 0, target.height * .42);
    const dropletWidth = Math.max(5, target.height * (.17 + Math.min(.22, distance / Math.max(1, target.width))));

    drop.x = tail.x + tail.width * .5 + direction * Math.min(distance * .52, target.height * .8) - dropletWidth * .5;
    drop.y = tail.y + tail.height * .5 - dropletWidth * .5;
    drop.width = dropletWidth;
    drop.height = dropletWidth;

    // Pull the two lobes apart slightly along their travel axis. The goo filter
    // fuses them into a continuous surface and restores the capsule at rest.
    const leadVisual = { ...lead, width: lead.width + elongation, x: lead.x - (direction < 0 ? elongation : 0) };
    const tailVisual = { ...tail, width: tail.width + elongation * .58, x: tail.x - (direction < 0 ? elongation * .58 : 0) };
    place(leading, leadVisual);
    place(trailing, tailVisual);
    place(droplet, drop);

    const settled =
      Math.abs(target.x - lead.x) < .18 &&
      Math.abs(target.x - tail.x) < .3 &&
      Math.abs(target.width - lead.width) < .18 &&
      Math.abs(target.width - tail.width) < .3 &&
      distance < .35;

    if (!settled) {
      frame = requestAnimationFrame(render);
    } else {
      lead = { ...target };
      tail = { ...target };
      drop = { ...target, width: 0, height: 0 };
      place(leading, lead);
      place(trailing, tail);
      droplet.style.opacity = "0";
      lastTime = 0;
    }
  };

  const measure = (instant = false, item = null) => {
    const selected = item || activeTab();
    if (!selected) return;
    const next = readTarget(selected);
    if (instant || !initialized || reducedMotion.matches) {
      stop();
      snap(next);
      return;
    }
    target = next;
    droplet.style.opacity = "1";
    if (!frame) frame = requestAnimationFrame(render);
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

  nav.addEventListener("focusout", event => {
    if (!nav.contains(event.relatedTarget)) {
      focusTab = null;
      measure();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop();
    } else {
      measure(true);
    }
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
      nav.style.setProperty("--cj-rim-angle", (Math.atan2(py - rect.height / 2, px - rect.width / 2) * 180 / Math.PI + 90).toFixed(1) + "deg");
      pointerEvent = null;
    });
  }, { passive: true });

  window.addEventListener("resize", () => measure(true), { passive: true });
  window.addEventListener("pageshow", () => measure(true));
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => measure(true));
    observer.observe(nav);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => measure(true));
  }
  const onMotionChange = () => measure(true);
  if (reducedMotion.addEventListener) reducedMotion.addEventListener("change", onMotionChange);
  else if (reducedMotion.addListener) reducedMotion.addListener(onMotionChange);

  measure(true);
})();
