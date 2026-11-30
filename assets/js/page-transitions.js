/* Shared KAELITH69 transition controller */
(() => {
  const overlay = document.getElementById("page-transition");
  const main = document.querySelector("main");
  if (!overlay) return;
  const introPending = document.documentElement.classList.contains("transition-intro-pending");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finish = () => {
    overlay.classList.remove("is-active");
    overlay.setAttribute("aria-hidden","true");
    document.documentElement.classList.remove("transition-intro-pending");
    if (main) main.removeAttribute("aria-busy");
    if (window.startKaelithFall) window.startKaelithFall();
  };
  if (!introPending) {
    finish();
    return;
  }
  overlay.classList.add("is-active");
  overlay.setAttribute("aria-hidden","false");
  if (main) main.setAttribute("aria-busy","true");
  let done = false;
  const complete = () => {
    if (done) return;
    done = true;
    try { sessionStorage.setItem("kaelith69-intro-seen","1"); } catch (_) {}
    finish();
  };
  window.setTimeout(complete, reducedMotion ? 80 : 1050);
  window.addEventListener("pageshow", event => { if (event.persisted) complete(); }, {once:true});
})();
