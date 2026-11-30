(() => {
  const root = document.documentElement;
  const SHOW_AFTER_MS = 180;
  const FADE_OUT_MS = 380;

  let finished = document.readyState === "complete";
  let showTimer = 0;
  let removeTimer = 0;

  const setMainBusy = busy => {
    const main = document.querySelector("main");
    if (!main) return;
    if (busy) main.setAttribute("aria-busy", "true");
    else main.removeAttribute("aria-busy");
  };

  const clearLoadingState = () => {
    root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
    setMainBusy(false);
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(showTimer);

    if (!root.classList.contains("cj-loading-visible")) {
      clearLoadingState();
      return;
    }

    root.classList.add("cj-loading-dismiss");
    setMainBusy(false);

    removeTimer = window.setTimeout(() => {
      clearLoadingState();
      window.clearTimeout(removeTimer);
    }, FADE_OUT_MS);
  };

  if (!finished) {
    showTimer = window.setTimeout(() => {
      if (finished) return;
      root.classList.add("cj-loading-visible");
      setMainBusy(true);
    }, SHOW_AFTER_MS);

    window.addEventListener("load", finish, { once: true });
  }

  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      window.clearTimeout(showTimer);
      window.clearTimeout(removeTimer);
      finished = true;
      clearLoadingState();
    }
  }, { once: true });
})();
