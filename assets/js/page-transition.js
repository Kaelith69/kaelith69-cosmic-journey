(() => {
  const root = document.documentElement;
  const HOME_LOADER_KEY = "cj-home-entry-loader-shown";
  const COUNT_DURATION = 2400;
  const FADE_DURATION = 460;

  let removeTimer = 0;
  let running = false;
  let progressFace = null;

  const announcePageRevealed = () => {
    window.dispatchEvent(new Event("kaelith:page-revealed"));
  };

  const isHomePage = () => {
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    return path === "/" || path.endsWith("/index.html");
  };

  const claimHomeEntryLoader = () => {
    if (!isHomePage()) return false;
    try {
      if (sessionStorage.getItem(HOME_LOADER_KEY) === "1") return false;
      sessionStorage.setItem(HOME_LOADER_KEY, "1");
    } catch (_) {
      // If session storage is unavailable, preserve the first home visit loader.
    }
    return true;
  };

  const showEntryLoader = claimHomeEntryLoader();

  const loader = document.createElement("div");
  loader.className = "cj-progress-loader";
  loader.setAttribute("aria-live", "polite");

  const setBusy = busy => {
    const main = document.querySelector("main");
    if (!main) return;
    if (busy) main.setAttribute("aria-busy", "true");
    else main.removeAttribute("aria-busy");
  };

  const mount = () => {
    if (loader.isConnected) return;
    document.documentElement.appendChild(loader);
    progressFace = window.KaelithProgressFace.create(loader, {
      ariaLabel: "Loading page",
      caption: "LOADING PAGE",
      onUpdate: value => {
        if (progressFace) {
          progressFace.setCaption(value >= 100 ? "READY" : value >= 92 ? "ALMOST THERE" : "LOADING PAGE");
        }
      },
      onComplete: finish
    });
  };

  const finish = () => {
    if (!running) return;
    running = false;
    setBusy(false);
    root.classList.add("cj-loading-dismiss");
    removeTimer = window.setTimeout(() => {
      root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
      if (progressFace) progressFace.destroy();
      if (loader.isConnected) loader.remove();
      progressFace = null;
      announcePageRevealed();
    }, FADE_DURATION);
  };

  const startEntryLoader = () => {
    mount();
    if (!progressFace) {
      announcePageRevealed();
      return;
    }

    running = true;
    root.classList.remove("cj-loading-dismiss");
    root.classList.add("cj-loading-visible");
    loader.getBoundingClientRect();
    setBusy(true);
    progressFace.setCaption("LOADING PAGE");
    progressFace.animateTo(100, COUNT_DURATION);
  };

  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      running = false;
      if (removeTimer) clearTimeout(removeTimer);
      removeTimer = 0;
      if (progressFace) progressFace.destroy();
      progressFace = null;
      root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
      setBusy(false);
      if (loader.isConnected) loader.remove();
    }
    // The first home visit must wait for the entry loader to finish.
    // Every other native navigation can reveal immediately on its first frame.
    if (event.persisted || !showEntryLoader) {
      requestAnimationFrame(announcePageRevealed);
    }
  });

  if (showEntryLoader) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", startEntryLoader, { once: true });
    } else {
      startEntryLoader();
    }
  }
})();