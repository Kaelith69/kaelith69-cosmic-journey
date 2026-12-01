(() => {
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const lerp = (from, to, amount) => from + (to - from) * amount;
  const easeInOut = value => {
    const t = clamp(value, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  const markup = [
    "<svg class='repo-loading-svg' viewBox='0 0 120 74' role='img' aria-label='Loading progress'>",
    "<g data-digits transform='translate(56, 31)'>",
    "<text data-hundreds x='-34' y='0' text-anchor='middle' dominant-baseline='central' fill='#EAF0FF' font-family=\"'JetBrains Mono',monospace\" font-weight='800' font-size='34' opacity='0'>1</text>",
    "<g transform='translate(-12, 0)'><text data-tens x='0' y='0' text-anchor='middle' dominant-baseline='central' fill='#F2F0E6' font-family=\"'JetBrains Mono',monospace\" font-weight='800' font-size='34'>0</text></g>",
    "<g data-right-eye transform='translate(12, 0)'><text data-ones x='0' y='0' text-anchor='middle' dominant-baseline='central' fill='#F2F0E6' font-family=\"'JetBrains Mono',monospace\" font-weight='800' font-size='34'>0</text></g>",
    "<text data-percent x='33' y='-6' text-anchor='middle' dominant-baseline='central' fill='#35D6E8' font-family=\"'JetBrains Mono',monospace\" font-weight='700' font-size='14'>%</text>",
    "</g><path data-smile d='M 56 56 Q 60 56 64 56' fill='none' stroke='#35D6E8' stroke-width='3' stroke-linecap='square'/>",
    "</svg>",
    "<span class='repo-loading-caption' data-caption>CONNECTING TO GITHUB</span>"
  ].join("");

  function create(container, options = {}) {
    if (!container) throw new TypeError("A progress loader container is required.");

    container.innerHTML = markup;
    container.setAttribute("role", "progressbar");
    container.setAttribute("aria-valuemin", "0");
    container.setAttribute("aria-valuemax", "100");
    container.setAttribute("aria-valuenow", "0");
    container.setAttribute("aria-label", options.ariaLabel || "Loading progress");

    const query = selector => container.querySelector(selector);
    const hundreds = query("[data-hundreds]");
    const tens = query("[data-tens]");
    const ones = query("[data-ones]");
    const percent = query("[data-percent]");
    const digits = query("[data-digits]");
    const rightEye = query("[data-right-eye]");
    const smile = query("[data-smile]");
    const caption = query("[data-caption]");

    let target = 0;
    let current = 0;
    let morph = 0;
    let animation = null;
    let blinked = false;
    let blinkActive = false;
    let blinkTime = 0;
    let blinkDelay = null;
    let frameId = 0;
    let lastFrame = performance.now();
    let lastReported = -1;
    let completed = false;
    let destroyed = false;

    const schedule = () => {
      if (!destroyed && !frameId) frameId = requestAnimationFrame(frame);
    };

    const report = number => {
      if (number === lastReported) return;
      lastReported = number;
      if (typeof options.onUpdate === "function") options.onUpdate(number, current);
    };

    const set = value => {
      target = clamp(Number(value) / 100 || 0, 0, 1);
      animation = null;
      if (target < 0.992) completed = false;
      schedule();
    };

    const animateTo = (value, duration = 2400) => {
      target = clamp(Number(value) / 100 || 0, 0, 1);
      completed = false;
      animation = {
        from: current,
        to: target,
        startedAt: performance.now(),
        duration: Math.max(1, Number(duration) || 1)
      };
      schedule();
    };

    const setCaption = value => {
      if (typeof value === "string") caption.textContent = value;
    };

    function frame(now) {
      frameId = 0;
      if (destroyed) return;

      const dt = Math.min(now - lastFrame, 50);
      lastFrame = now;

      if (animation) {
        const elapsed = now - animation.startedAt;
        const t = clamp(elapsed / animation.duration, 0, 1);
        current = lerp(animation.from, animation.to, easeInOut(t));
        if (t >= 1) {
          current = animation.to;
          animation = null;
        }
      } else {
        current = Math.abs(target - current) < 0.0002
          ? target
          : lerp(current, target, 0.14);
      }

      const number = Math.round(current * 100);
      container.setAttribute("aria-valuenow", String(number));
      report(number);

      const targetMorph = number === 100 && target > 0.992 ? 1 : 0;
      morph = lerp(morph, targetMorph, 0.13);
      if (Math.abs(targetMorph - morph) < 0.001) morph = targetMorph;

      if (morph > 0.94 && !blinked && blinkDelay === null) {
        blinkDelay = window.setTimeout(() => {
          blinkDelay = null;
          if (morph > 0.92 && !blinked && !destroyed) {
            blinked = true;
            blinkActive = true;
            blinkTime = 0;
            schedule();
          }
        }, 320);
      }

      if (morph < 0.65) {
        if (blinkDelay !== null) window.clearTimeout(blinkDelay);
        blinkDelay = null;
        blinked = false;
        blinkActive = false;
        blinkTime = 0;
        rightEye.setAttribute("transform", "translate(12, 0) scale(1, 1)");
      }

      if (number < 100) {
        const value = String(number).padStart(2, "0");
        tens.textContent = value[0];
        ones.textContent = value[1];
        hundreds.setAttribute("opacity", "0");
        percent.setAttribute("opacity", String(1 - morph));
      } else {
        tens.textContent = "0";
        ones.textContent = "0";
        hundreds.setAttribute("opacity", String(clamp(1 - morph * 1.4, 0, 1)));
        hundreds.setAttribute("x", String(lerp(-34, -22, morph)));
        percent.setAttribute("opacity", String(clamp(1 - morph * 1.6, 0, 1)));
      }

      digits.setAttribute("transform", "translate(" + lerp(56, 60, morph) + ", 31)");

      // The smile is computed from the exact same progress value as the digits.
      // No second spring or independent animation loop can leave it behind.
      const ease = 1 - (1 - current) * (1 - current);
      const half = lerp(4, 22, current) + morph * 3;
      const anchorY = lerp(56, 52, ease);
      const dip = lerp(0, 14, Math.pow(current, 1.15)) + morph * 4;
      const controlY = anchorY + dip;
      smile.setAttribute(
        "d",
        "M " + (60 - half) + " " + anchorY +
        " Q 60 " + controlY + " " + (60 + half) + " " + anchorY
      );
      smile.setAttribute("stroke-width", String(lerp(2.5, 3.8, current)));

      if (blinkActive) {
        blinkTime += dt;
        const t = clamp(blinkTime / 240, 0, 1);
        rightEye.setAttribute(
          "transform",
          "translate(12, 0) scale(1, " + (1 - 0.92 * Math.sin(Math.PI * t)) + ")"
        );
        if (t >= 1) {
          blinkActive = false;
          rightEye.setAttribute("transform", "translate(12, 0) scale(1, 1)");
        }
      }

      if (targetMorph === 1 && morph === 1 && blinked && !blinkActive && !completed) {
        completed = true;
        if (typeof options.onComplete === "function") options.onComplete();
      }

      const needsFrame =
        animation !== null ||
        Math.abs(target - current) >= 0.0002 ||
        Math.abs(targetMorph - morph) >= 0.001 ||
        blinkActive;

      if (needsFrame) schedule();
    }

    setCaption(options.caption || "CONNECTING TO GITHUB");

    return {
      set,
      animateTo,
      setCaption,
      destroy() {
        destroyed = true;
        if (frameId) cancelAnimationFrame(frameId);
        if (blinkDelay !== null) window.clearTimeout(blinkDelay);
        frameId = 0;
        blinkDelay = null;
      }
    };
  }

  window.KaelithProgressFace = Object.freeze({ create });
})();