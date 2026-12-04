/* Small entrance controller. The shared transition announces when the route is ready. */
(() => {
  const section = document.querySelector(".contact");
  if (!section) return;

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
