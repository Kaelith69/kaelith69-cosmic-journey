(() => {
  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;

  // A deliberate sequence: count, complete, morph, hold, then fade.
  const COUNT_DURATION = 2100;
  const FINAL_COUNT_DURATION = 600;
  const SMILE_DURATION = 900;
  const SMILE_HOLD = 620;
  const FADE_DURATION = 460;

  let pageReady = document.readyState === "complete";
  let shown = false;
  let startedAt = 0;
  let loadedAt = pageReady ? 0 : null;
  let frameId = 0;
  let blinkTimer = 0;
  let removeTimer = 0;
  let blinked = false;
  let blinking = false;
  let blinkElapsed = 0;
  let lastFrame = 0;
  let smileFinishedAt = null;

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const easeInOut = value => {
    const t = clamp(value, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };
  const lerp = (a, b, amount) => a + (b - a) * amount;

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
    <span class="cj-progress-caption">CONNECTING</span>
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

  const mountAndShow = () => {
    if (shown || pageReady && document.readyState === "complete" && !startedAt) {
      // A page that was already complete before this script ran needs no loader.
      if (!shown) return;
    }
    if (!document.body) {
      document.addEventListener("DOMContentLoaded", mountAndShow, { once: true });
      return;
    }

    shown = true;
    startedAt = performance.now();
    document.body.appendChild(loader);
    root.classList.add("cj-loading-visible");

    const main = document.querySelector("main");
    if (main) main.setAttribute("aria-busy", "true");

    caption.textContent = "LOADING PAGE";
    frameId = requestAnimationFrame(render);
  };

  const clearLoader = () => {
    root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
    const main = document.querySelector("main");
    if (main) main.removeAttribute("aria-busy");
    if (loader.isConnected) loader.remove();
    shown = false;
  };

  const render = now => {
    frameId = 0;
    if (!shown) return;

    const elapsed = now - startedAt;
    const dt = lastFrame ? Math.min(now - lastFrame, 50) : 16;
    lastFrame = now;

    // Count steadily to 92. If the page is still loading, hold there.
    const countProgress = 92 * easeInOut(elapsed / COUNT_DURATION);
    let progress = Math.min(92, countProgress);
    let smileProgress = 0;

    if (pageReady) {
      const finishStart = Math.max(startedAt + COUNT_DURATION, loadedAt || now);
      const finishProgress = easeInOut((now - finishStart) / FINAL_COUNT_DURATION);
      progress = 92 + 8 * finishProgress;
      smileProgress = easeInOut(
        (now - (finishStart + FINAL_COUNT_DURATION)) / SMILE_DURATION
      );
    }

    const number = Math.round(progress);
    loader.setAttribute("aria-label", "Loading page, " + number + " percent");
    fill.style.width = number + "%";

    if (!pageReady && elapsed >= COUNT_DURATION) {
      caption.textContent = "ALMOST THERE";
    } else if (number >= 100) {
      caption.textContent = "READY";
    } else {
      caption.textContent = "LOADING PAGE";
    }

    if (number < 100) {
      const pair = String(number).padStart(2, "0");
      tens.textContent = pair[0];
      ones.textContent = pair[1];
      hundreds.setAttribute("opacity", "0");
      percent.setAttribute("opacity", "1");
    } else {
      tens.textContent = "0";
      ones.textContent = "0";
      hundreds.setAttribute("opacity", String(clamp(1 - smileProgress * 1.4, 0, 1)));
      hundreds.setAttribute("x", String(lerp(-34, -22, smileProgress)));
      percent.setAttribute("opacity", String(clamp(1 - smileProgress * 1.6, 0, 1)));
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
        if (shown && pageReady) {
          blinked = true;
          blinking = true;
          blinkElapsed = 0;
        }
      }, 260);
    }

    if (blinking) {
      blinkElapsed += dt;
      const t = clamp(blinkElapsed / 260, 0, 1);
      rightEye.setAttribute(
        "transform",
        "translate(12,0) scale(1," + (1 - 0.92 * Math.sin(Math.PI * t)) + ")"
      );
      if (t >= 1) {
        blinking = false;
        rightEye.setAttribute("transform", "translate(12,0)");
      }
    }

    if (smileProgress >= 1) {
      if (smileFinishedAt === null) smileFinishedAt = now;
      if (now - smileFinishedAt >= SMILE_HOLD) {
        root.classList.add("cj-loading-dismiss");
        const main = document.querySelector("main");
        if (main) main.removeAttribute("aria-busy");
        removeTimer = window.setTimeout(clearLoader, FADE_DURATION);
        return;
      }
    }

    frameId = requestAnimationFrame(render);
  };

  const finishPageLoad = () => {
    if (pageReady) return;
    pageReady = true;
    loadedAt = performance.now();
    if (shown && !frameId) frameId = requestAnimationFrame(render);
  };

  // Show on every document entry so the complete sequence is actually visible.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountAndShow, { once: true });
  } else if (!pageReady) {
    mountAndShow();
  }

  if (!pageReady) {
    window.addEventListener("load", finishPageLoad, { once: true });
  } else if (document.readyState !== "complete") {
    // A rare readyState edge case: begin the animation and wait for load.
    pageReady = false;
    window.addEventListener("load", finishPageLoad, { once: true });
    if (document.readyState === "interactive") {
      document.addEventListener("DOMContentLoaded", mountAndShow, { once: true });
    }
  }

  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      window.clearTimeout(blinkTimer);
      window.clearTimeout(removeTimer);
      if (frameId) cancelAnimationFrame(frameId);
      pageReady = true;
      clearLoader();
    }
  });
})();