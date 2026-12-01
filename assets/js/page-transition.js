(() => {
  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SKIP_KEY = "cj-skip-entry-loader";

  const COUNT_DURATION = 2200;
  const FINAL_COUNT_DURATION = 520;
  const SMILE_DURATION = 1000;
  const SMILE_HOLD = 560;
  const FADE_DURATION = 460;

  let pageLoaded = document.readyState === "complete";
  let shown = false;
  let running = false;
  let waitingForLoad = false;
  let navigateAfterAnimation = null;
  let startedAt = 0;
  let lastFrame = 0;
  let progress = 0;
  let morph = 0;
  let smileFinishedAt = null;
  let frameId = 0;
  let blinkTimer = 0;
  let removeTimer = 0;
  let blinked = false;
  let blinking = false;
  let blinkElapsed = 0;
  let leftX = 56;
  let rightX = 64;
  let smileY = 56;
  let smileControlY = 56;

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

  const mount = () => {
    if (!document.body || loader.isConnected) return;
    document.body.appendChild(loader);
  };

  const setBusy = busy => {
    const main = document.querySelector("main");
    if (!main) return;
    if (busy) main.setAttribute("aria-busy", "true");
    else main.removeAttribute("aria-busy");
  };

  const resetAnimation = () => {
    if (frameId) cancelAnimationFrame(frameId);
    if (blinkTimer) clearTimeout(blinkTimer);
    if (removeTimer) clearTimeout(removeTimer);
    frameId = blinkTimer = removeTimer = 0;
    progress = 0;
    morph = 0;
    smileFinishedAt = null;
    lastFrame = 0;
    blinked = blinking = false;
    blinkElapsed = 0;
    leftX = 56;
    rightX = 64;
    smileY = smileControlY = 56;
    fill.style.width = "0%";
    hundreds.setAttribute("opacity", "0");
    hundreds.setAttribute("x", "-34");
    tens.textContent = "0";
    ones.textContent = "0";
    percent.setAttribute("opacity", "1");
    rightEye.setAttribute("transform", "translate(12,0)");
    digits.setAttribute("transform", "translate(56,31)");
    smile.setAttribute("d", "M 56 56 Q 60 56 64 56");
    smile.setAttribute("stroke-width", "2.5");
  };

  const finishAndNavigate = () => {
    running = false;
    waitingForLoad = false;
    setBusy(false);
    try {
      sessionStorage.setItem(SKIP_KEY, "1");
    } catch (_) {}
    const destination = navigateAfterAnimation;
    navigateAfterAnimation = null;
    if (destination) window.location.assign(destination);
  };

  const dismissLoader = () => {
    running = false;
    waitingForLoad = false;
    root.classList.add("cj-loading-dismiss");
    setBusy(false);
    removeTimer = window.setTimeout(() => {
      root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
      if (loader.isConnected) loader.remove();
      shown = false;
    }, FADE_DURATION);
  };

  const render = now => {
    frameId = 0;
    if (!running) return;

    const elapsed = now - startedAt;
    const dt = lastFrame ? Math.min(now - lastFrame, 50) : 16;
    lastFrame = now;

    const countPhase = easeInOut(elapsed / COUNT_DURATION);
    const countTarget = waitingForLoad ? 92 * countPhase : 100 * countPhase;

    if (waitingForLoad) {
      progress = Math.min(92, countTarget);
      if (pageLoaded && elapsed >= COUNT_DURATION) {
        waitingForLoad = false;
        startedAt = now - COUNT_DURATION;
      }
    } else if (pageLoaded || navigateAfterAnimation) {
      const completeAt = COUNT_DURATION;
      const finalPhase = easeInOut((elapsed - completeAt) / FINAL_COUNT_DURATION);
      progress = 92 + 8 * finalPhase;
    }

    const count = Math.round(progress);
    fill.style.width = count + "%";
    loader.setAttribute("aria-label", "Loading page, " + count + " percent");

    let smileProgress = 0;
    if (!waitingForLoad && count >= 100) {
      const morphStartedAt = COUNT_DURATION + FINAL_COUNT_DURATION;
      smileProgress = easeInOut((elapsed - morphStartedAt) / SMILE_DURATION);
    }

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

    if (smileProgress >= 1 && !blinked && !blinkTimer) {
      blinkTimer = window.setTimeout(() => {
        blinkTimer = 0;
        if (!running) return;
        blinked = true;
        blinking = true;
        blinkElapsed = 0;
      }, 280);
    }

    if (blinking) {
      blinkElapsed += dt;
      const phase = clamp(blinkElapsed / 260, 0, 1);
      rightEye.setAttribute(
        "transform",
        "translate(12,0) scale(1," + (1 - 0.92 * Math.sin(Math.PI * phase)) + ")"
      );
      if (phase >= 1) {
        blinking = false;
        rightEye.setAttribute("transform", "translate(12,0)");
      }
    }

    if (smileProgress >= 1) {
      if (smileFinishedAt === null) smileFinishedAt = now;
      if (now - smileFinishedAt >= SMILE_HOLD && !blinking) {
        if (navigateAfterAnimation) {
          finishAndNavigate();
          return;
        }
        dismissLoader();
        return;
      }
    }

    frameId = requestAnimationFrame(render);
  };

  const start = ({ waitForLoad = false, destination = null } = {}) => {
    mount();
    resetAnimation();
    shown = true;
    running = true;
    waitingForLoad = waitForLoad;
    navigateAfterAnimation = destination;
    startedAt = performance.now();
    root.classList.remove("cj-loading-dismiss");
    root.classList.add("cj-loading-visible");
    setBusy(true);
    caption.textContent = "LOADING PAGE";
    frameId = requestAnimationFrame(render);
  };

  const shouldHandleLink = (event, anchor) => {
    if (!anchor || event.defaultPrevented) return false;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    if (anchor.target && anchor.target.toLowerCase() !== "_self") return false;
    if (anchor.hasAttribute("download")) return false;

    const rawHref = anchor.getAttribute("href");
    if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) return false;

    let url;
    try { url = new URL(anchor.href, window.location.href); } catch (_) { return false; }
    if (url.origin !== window.location.origin) return false;
    if (url.pathname === window.location.pathname && url.search === window.location.search) return false;
    if (!/\.html?$/i.test(url.pathname)) return false;
    return true;
  };

  document.addEventListener("click", event => {
    const anchor = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!shouldHandleLink(event, anchor)) return;

    event.preventDefault();
    const destination = anchor.href;
    start({ destination });
  });

  const skipEntryLoader = (() => {
    try {
      const skip = sessionStorage.getItem(SKIP_KEY) === "1";
      if (skip) sessionStorage.removeItem(SKIP_KEY);
      return skip;
    } catch (_) {
      return false;
    }
  })();

  if (!skipEntryLoader) {
    const showEntryLoader = () => start({ waitForLoad: true });
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", showEntryLoader, { once: true });
    } else {
      showEntryLoader();
    }

    if (!pageLoaded) {
      window.addEventListener("load", () => {
        pageLoaded = true;
        if (shown && running && waitingForLoad && !frameId) {
          frameId = requestAnimationFrame(render);
        }
      }, { once: true });
    }
  }

  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    running = false;
    if (frameId) cancelAnimationFrame(frameId);
    if (blinkTimer) clearTimeout(blinkTimer);
    if (removeTimer) clearTimeout(removeTimer);
    root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
    setBusy(false);
    if (loader.isConnected) loader.remove();
    shown = false;
  });

  if (reducedMotion.matches) {
    // Keep navigation functional without forcing a multi second animation.
    document.addEventListener("click", event => {
      const anchor = event.target && event.target.closest ? event.target.closest("a[href]") : null;
      if (!shouldHandleLink(event, anchor)) return;
      event.preventDefault();
      window.location.assign(anchor.href);
    }, true);
  }
})();