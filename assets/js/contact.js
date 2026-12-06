/* Small entrance controller. The shared transition announces when the route is ready. */
(() => {
  const section = document.querySelector(".contact");
  if (!section) return;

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
