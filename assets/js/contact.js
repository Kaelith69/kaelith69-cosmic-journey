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

  section.querySelectorAll(".contact-link").forEach((link) => {
    link.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const rect = link.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      link.style.setProperty("--glass-x", `${x.toFixed(1)}%`);
      link.style.setProperty("--glass-y", `${y.toFixed(1)}%`);
    }, { passive: true });
    link.addEventListener("pointerleave", () => {
      link.style.setProperty("--glass-x", "50%");
      link.style.setProperty("--glass-y", "12%");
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
