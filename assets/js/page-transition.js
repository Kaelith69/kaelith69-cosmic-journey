(() => {
  const root = document.documentElement;
  const SKIP_KEY = "cj-skip-entry-loader";

  const COUNT_DURATION = 2400;
  const FINAL_COUNT_DURATION = 620;
  const SMILE_DURATION = 1000;
  const SMILE_HOLD = 620;
  const FADE_DURATION = 460;

  let pageReady = document.readyState === "complete";
  let mode = null;
  let destination = null;
  let startedAt = 0;
  let lastFrame = 0;
  let frameId = 0;
  let removeTimer = 0;
  let running = false;
  let smileCompletedAt = null;
  let blinkTriggered = false;
  let blinkStartedAt = null;
  let blinkFinished = false;

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const lerp = (a, b, amount) => a + (b - a) * amount;
  const easeInOut = value => {
    const t = clamp(value, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  const loader = document.createElement("div");
  loader.className = "cj-progress-loader";
  loader.setAttribute("role", "status");
  loader.setAttribute("aria-live", "polite");
  loader.innerHTML = `
    <svg class="cj-progress-face" viewBox="0 0 120 74" role="img" aria-label="Page loading progress">
      <g data-digits transform="translate(56,31)">
        <text data-hundreds x="-34" y="0" text-anchor="middle" dominant-baseline="central" fill="#EAF0FF" font-family="'JetBrains Mono',monospace" font-weight="800" font-size="34" opacity="0">1</text>
        <text data-tens x="-12" y="0" text-anchor="middle" dominant-baseline="central" fill="#F2F0E6" font-family="'JetBrains Mono',monospace" font-weight="800" font-size="34">0</text>
        <g data-right-eye transform="translate(12,0)">
          <text data-ones x="0" y="0" text-anchor="middle" dominant-baseline="central" fill="#F2F0E6" font-family="'JetBrains Mono',monospace" font-weight="800" font-size="34">0</text>
        </g>
        <text data-percent x="33" y="-6" text-anchor="middle" dominant-baseline="central" fill="#35D6E8" font-family="'JetBrains Mono',monospace" font-weight="700" font-size="14">%</text>
      </g>
      <path data-smile d="M 56 56 Q 60 56 64 56" fill="none" stroke="#35D6E8" stroke-width="3" stroke-linecap="square"/>
    </svg>
    <div class="cj-progress-track" aria-hidden="true"><span class="cj-progress-fill"></span></div>
    <span class="cj-progress-caption">LOADING PAGE</span>
  `;

  const query = selector => loader.querySelector(selector);
  const digits = query("[data-digits]");
  const hundreds = query("[data-hundreds]");
  const tens = query("[data-tens]");
  const ones = query("[data-ones]");
  const percent = query("[data-percent]");
  const rightEye = query("[data-right-eye]");
  const smile = query("[data-smile]");
  const fill = query(".cj-progress-fill");
  const caption = query(".cj-progress-caption");

  let leftX = 56;
  let rightX = 64;
  let smileY = 56;
  let smileControlY = 56;

  const mount = () => {
    if (loader.isConnected) return;
    const styles = {
      position: "fixed",
      inset: "0",
      zIndex: "2147483647",
      display: "grid",
      placeContent: "center",
      justifyItems: "center",
      gap: "18px",
      padding: "24px",
      background: "#0C162A",
      color: "#F2F0E6",
      opacity: "0",
      visibility: "hidden",
      pointerEvents: "none",
      transition: "opacity 460ms cubic-bezier(.22,.61,.36,1)"
    };
    Object.assign(loader.style, styles);
    document.documentElement.appendChild(loader);
  };

  const setBusy = busy => {
    const main = document.querySelector("main");
    if (!main) return;
    if (busy) main.setAttribute("aria-busy", "true");
    else main.removeAttribute("aria-busy");
  };

  const resetAnimation = () => {
    if (frameId) cancelAnimationFrame(frameId);
    if (removeTimer) clearTimeout(removeTimer);
    frameId = 0;
    removeTimer = 0;
    lastFrame = 0;
    smileCompletedAt = null;
    blinkTriggered = false;
    blinkStartedAt = null;
    blinkFinished = false;
    leftX = 56;
    rightX = 64;
    smileY = 56;
    smileControlY = 56;

    fill.style.width = "0%";
    hundreds.setAttribute("opacity", "0");
    hundreds.setAttribute("x", "-34");
    tens.textContent = "0";
    ones.textContent = "0";
    percent.setAttribute("opacity", "1");
    digits.setAttribute("transform", "translate(56,31)");
    rightEye.setAttribute("transform", "translate(12,0)");
    smile.setAttribute("d", "M 56 56 Q 60 56 64 56");
    smile.setAttribute("stroke-width", "2.5");
  };

  const start = (nextMode, nextDestination = null) => {
    mount();
    if (!loader.isConnected) return;

    resetAnimation();
    mode = nextMode;
    destination = nextDestination;
    startedAt = performance.now();
    running = true;

    root.classList.remove("cj-loading-dismiss");
    root.classList.add("cj-loading-visible");
    loader.style.visibility = "visible";
    loader.style.opacity = "1";
    loader.style.pointerEvents = "auto";
    loader.style.transitionDelay = "0s";
    loader.getBoundingClientRect();
    setBusy(true);
    caption.textContent = "LOADING PAGE";
    frameId = requestAnimationFrame(render);
  };

  const finish = () => {
    running = false;
    frameId = 0;
    setBusy(false);

    if (mode === "navigation" && destination) {
      try {
        sessionStorage.setItem(SKIP_KEY, "1");
      } catch (_) {}
      window.location.assign(destination);
      return;
    }

    root.classList.add("cj-loading-dismiss");
    loader.style.opacity = "0";
    loader.style.pointerEvents = "none";
    removeTimer = window.setTimeout(() => {
      root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
      if (loader.isConnected) loader.remove();
      mode = null;
    }, FADE_DURATION);
  };

  function render(now) {
    frameId = 0;
    if (!running) return;

    const elapsed = now - startedAt;
    const dt = lastFrame ? Math.min(now - lastFrame, 50) : 16;
    lastFrame = now;

    let progress;
    let smileProgress = 0;

    if (mode === "navigation") {
      progress = 100 * easeInOut(elapsed / COUNT_DURATION);
      smileProgress = easeInOut((elapsed - COUNT_DURATION) / SMILE_DURATION);
    } else {
      progress = Math.min(92, 92 * easeInOut(elapsed / COUNT_DURATION));
      if (pageReady && elapsed >= COUNT_DURATION) {
        const finishElapsed = elapsed - COUNT_DURATION;
        progress = 92 + 8 * easeInOut(finishElapsed / FINAL_COUNT_DURATION);
        smileProgress = easeInOut((finishElapsed - FINAL_COUNT_DURATION) / SMILE_DURATION);
      }
    }

    const count = Math.round(progress);
    fill.style.width = count + "%";
    loader.setAttribute("aria-label", "Loading page, " + count + " percent");

    if (count < 100) {
      const value = String(count).padStart(2, "0");
      tens.textContent = value[0];
      ones.textContent = value[1];
      hundreds.setAttribute("opacity", "0");
      percent.setAttribute("opacity", "1");
      caption.textContent = count >= 92 ? "ALMOST THERE" : "LOADING PAGE";
    } else {
      tens.textContent = "0";
      ones.textContent = "0";
      hundreds.setAttribute("opacity", String(clamp(1 - smileProgress * 1.4, 0, 1)));
      hundreds.setAttribute("x", String(lerp(-34, -22, smileProgress)));
      percent.setAttribute("opacity", String(clamp(1 - smileProgress * 1.6, 0, 1)));
      caption.textContent = "READY";
    }

    digits.setAttribute("transform", "translate(" + lerp(56, 60, smileProgress) + ",31)");

    const half = lerp(4, 22, progress / 100) + smileProgress * 3;
    const anchorY = lerp(56, 52, progress / 100);
    const dip = lerp(0, 18, progress / 100) + smileProgress * 4;
    leftX = lerp(leftX, 60 - half, 0.18);
    rightX = lerp(rightX, 60 + half, 0.18);
    smileY = lerp(smileY, anchorY, 0.18);
    smileControlY = lerp(smileControlY, anchorY + dip, 0.18);
    smile.setAttribute(
      "d",
      "M " + leftX + " " + smileY + " Q 60 " + smileControlY + " " + rightX + " " + smileY
    );
    smile.setAttribute("stroke-width", String(lerp(2.5, 3.8, progress / 100)));

    if (smileProgress >= 1) {
      if (smileCompletedAt === null) smileCompletedAt = now;

      if (!blinkTriggered) {
        blinkTriggered = true;
        blinkStartedAt = now + 260;
      }

      if (blinkStartedAt !== null && now >= blinkStartedAt && !blinkFinished) {
        const blinkProgress = clamp((now - blinkStartedAt) / 260, 0, 1);
        rightEye.setAttribute(
          "transform",
          "translate(12,0) scale(1," + (1 - 0.92 * Math.sin(Math.PI * blinkProgress)) + ")"
        );
        if (blinkProgress >= 1) {
          blinkFinished = true;
          rightEye.setAttribute("transform", "translate(12,0)");
        }
      }

      if (now - smileCompletedAt >= SMILE_HOLD && blinkFinished) {
        finish();
        return;
      }
    }

    frameId = requestAnimationFrame(render);
  }

  const shouldTransition = (event, anchor) => {
    if (!anchor || event.defaultPrevented) return false;
    if ((typeof event.button === "number" && event.button !== 0) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    if (anchor.target && anchor.target.toLowerCase() !== "_self") return false;
    if (anchor.hasAttribute("download")) return false;

    let url;
    try {
      url = new URL(anchor.href, window.location.href);
    } catch (_) {
      return false;
    }

    if (url.origin !== window.location.origin) return false;
    if (url.pathname === window.location.pathname && url.search === window.location.search) return false;
    return true;
  };

  // Capture phase prevents native navigation before other page handlers run.
  window.addEventListener("click", event => {
    const path = typeof event.composedPath === "function" ? event.composedPath() : [];
    const fromPath = path.find(node => node && node.tagName === "A" && node.href);
    const target = event.target;
    const element = target && target.nodeType === 3 ? target.parentElement : target;
    const anchor = fromPath || (element && element.closest ? element.closest("a[href]") : null);

    if (!shouldTransition(event, anchor)) return;

    event.preventDefault();
    if (mode === "navigation" && running) return;
    start("navigation", anchor.href);
  }, true);

  const consumeNavigationSkip = () => {
    try {
      const skip = sessionStorage.getItem(SKIP_KEY) === "1";
      if (skip) sessionStorage.removeItem(SKIP_KEY);
      return skip;
    } catch (_) {
      return false;
    }
  };

  const skipEntryLoader = consumeNavigationSkip();

  window.addEventListener("load", () => {
    pageReady = true;
  }, { once: true });

  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    running = false;
    if (frameId) cancelAnimationFrame(frameId);
    if (removeTimer) clearTimeout(removeTimer);
    root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
    setBusy(false);
    if (loader.isConnected) loader.remove();
    mode = null;
    destination = null;
  });

  if (!skipEntryLoader) {
    const startEntryLoader = () => start("entry");
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", startEntryLoader, { once: true });
    } else {
      startEntryLoader();
    }
  }
})();