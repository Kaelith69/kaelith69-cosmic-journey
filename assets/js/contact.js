/* Contact page interactions. One pointer listener and one animation frame
   update keep parallax and magnetic motion inexpensive. */
(() => {
  const section = document.querySelector(".contact");
  if (!section) return;

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const links = Array.from(section.querySelectorAll(".contact-link"));
  let frame = 0;
  let pointerX = 0;
  let pointerY = 0;
  let activeLink = null;
  let pointerClientX = 0;
  let pointerClientY = 0;

  const reveal = () => {
    section.classList.add("is-visible");
    const footer = document.querySelector(".footer");
    if (footer) requestAnimationFrame(() => footer.classList.add("is-visible"));
    window.removeEventListener("kaelith:page-revealed", reveal);
  };

  if (!motionQuery.matches) {
    document.documentElement.classList.add("contact-motion-ready");
    window.addEventListener("kaelith:page-revealed", reveal, { once: true });
    window.addEventListener("pageshow", () => requestAnimationFrame(reveal), { once: true });
    if (document.readyState !== "loading") requestAnimationFrame(reveal);
    else document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(reveal), { once: true });
  } else {
    section.classList.add("is-visible");
  }

  const resetLink = link => {
    link.style.removeProperty("--magnet-x");
    link.style.removeProperty("--magnet-y");
  };

  const update = () => {
    frame = 0;
    section.style.setProperty("--contact-pointer-x", pointerX.toFixed(2) + "px");
    section.style.setProperty("--contact-pointer-y", pointerY.toFixed(2) + "px");

    if (!activeLink) return;
    const rect = activeLink.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const x = (pointerClientX - centerX) / Math.max(rect.width, 1);
    const y = (pointerClientY - centerY) / Math.max(rect.height, 1);
    activeLink.style.setProperty("--magnet-x", (Math.max(-1, Math.min(1, x)) * 4).toFixed(2) + "px");
    activeLink.style.setProperty("--magnet-y", (Math.max(-1, Math.min(1, y)) * 4).toFixed(2) + "px");
  };

  const onPointerMove = event => {
    if (motionQuery.matches || !finePointer.matches) return;
    const rect = section.getBoundingClientRect();
    pointerX = Math.max(-10, Math.min(10, (event.clientX - rect.left - rect.width / 2) * .012));
    pointerY = Math.max(-10, Math.min(10, (event.clientY - rect.top - rect.height / 2) * .012));
    pointerClientX = event.clientX;
    pointerClientY = event.clientY;
    if (!frame) frame = requestAnimationFrame(update);
  };

  const onPointerLeave = () => {
    activeLink = null;
    links.forEach(resetLink);
    pointerX = 0;
    pointerY = 0;
    if (!frame) frame = requestAnimationFrame(update);
  };

  section.addEventListener("pointermove", onPointerMove, { passive: true });
  section.addEventListener("pointerleave", onPointerLeave, { passive: true });
  section.addEventListener("pointerover", event => {
    if (motionQuery.matches || !finePointer.matches) return;
    const link = event.target.closest(".contact-link");
    if (!link || !section.contains(link)) return;
    activeLink = link;
  });
  section.addEventListener("pointerout", event => {
    const link = event.target.closest(".contact-link");
    if (!link || link.contains(event.relatedTarget)) return;
    resetLink(link);
    if (activeLink === link) activeLink = null;
  });

  const onMotionPreferenceChange = () => {
    if (!motionQuery.matches) return;
    section.classList.add("is-visible");
    section.style.removeProperty("--contact-pointer-x");
    section.style.removeProperty("--contact-pointer-y");
    links.forEach(resetLink);
    activeLink = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
  if (typeof motionQuery.addEventListener === "function") {
    motionQuery.addEventListener("change", onMotionPreferenceChange);
  }
})();