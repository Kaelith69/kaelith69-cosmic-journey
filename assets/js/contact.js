/* Small entrance controller. The shared transition announces when the route is ready. */
(() => {
  const section = document.querySelector(".contact");
  if (!section) return;

  const chromiumBrand = navigator.userAgentData?.brands?.some(({ brand }) => /Chromium/i.test(brand));
  const chromiumFallback = /Chrome\/|Chromium\/|Edg\/|OPR\/|SamsungBrowser\//.test(navigator.userAgent)
    && !/iPhone|iPad|iPod/.test(navigator.userAgent);
  if (chromiumBrand || (!navigator.userAgentData && chromiumFallback)) {
    document.documentElement.classList.add("contact-has-refraction");
  }

  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const motionReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const heading = section.querySelector(".contact-heading");
  if (heading && !motionReduced.matches) {
    heading.querySelectorAll(".contact-line").forEach((line, lineIndex) => {
      const original = line.textContent;
      line.replaceChildren();
      Array.from(original).forEach((character, index) => {
        const letter = document.createElement("span");
        letter.className = "contact-letter";
        letter.textContent = character === " " ? "\u00a0" : character;
        letter.style.setProperty("--contact-letter-delay", (lineIndex * 120 + index * 18) + "ms");
        line.appendChild(letter);
      });
    });
  }
  const copy = section.querySelector(".contact-copy");
  if (copy && window.KaelithContentMotion && typeof window.KaelithContentMotion.prepareParagraph === "function" && !motionReduced.matches) {
    window.KaelithContentMotion.prepareParagraph(copy, {lineClip:true,wordStagger:true,baseDelay:120,wordDelay:26});
  }
  section.querySelectorAll(".contact-link").forEach((link) => {
    link.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const rect = link.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      link.style.setProperty("--glass-x", x.toFixed(1) + "%");
      link.style.setProperty("--glass-y", y.toFixed(1) + "%");
      if (finePointer.matches && !motionReduced.matches) {
        const dx = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
        const dy = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);
        link.style.setProperty("--magnet-x", (dx * 2.4).toFixed(2) + "px");
        link.style.setProperty("--magnet-y", (dy * 2.4).toFixed(2) + "px");
        link.style.setProperty("--icon-x", (dx * 3.2).toFixed(2) + "px");
        link.style.setProperty("--icon-y", (dy * 3.2).toFixed(2) + "px");
      }
    }, { passive: true });
    link.addEventListener("pointerleave", () => {
      link.style.setProperty("--glass-x", "50%");
      link.style.setProperty("--glass-y", "12%");
      link.style.setProperty("--magnet-x", "0px");
      link.style.setProperty("--magnet-y", "0px");
      link.style.setProperty("--icon-x", "0px");
      link.style.setProperty("--icon-y", "0px");
    }, { passive: true });
  });

  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    section.classList.add("is-visible");
    const footer = document.querySelector(".footer");
    if (footer) footer.classList.add("is-visible");
    window.removeEventListener("kaelith:page-revealed", reveal);
  };

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    reveal();
    return;
  }

  document.documentElement.classList.add("contact-motion-ready");
  window.addEventListener("kaelith:page-revealed", reveal, { once: true });
  window.addEventListener("pageshow", () => requestAnimationFrame(reveal), { once: true });

  if (document.readyState !== "loading") {
    requestAnimationFrame(reveal);
  } else {
    document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(reveal), { once: true });
  }
})();
