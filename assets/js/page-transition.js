(() => {
  const root = document.documentElement;
  const HOME_LOADER_KEY = "cj-home-entry-loader-shown";
  const COUNT_DURATION = 2400;
  const FADE_DURATION = 460;
  const supportsPageReveal = "onpagereveal" in window;

  let removeTimer = 0;
  let running = false;
  let progressFace = null;
  let revealAnnounced = false;
  let activeRevealTransition = null;

  const announcePageRevealed = () => {
    if (revealAnnounced) return;
    revealAnnounced = true;
    root.dataset.cjPageRevealed = "true";
    window.dispatchEvent(new Event("kaelith:page-revealed"));
  };

  const revealAfterTransition = transition => {
    if (revealAnnounced) return;
    if (!transition || !transition.finished || typeof transition.finished.then !== "function") {
      announcePageRevealed();
      return;
    }
    Promise.resolve(transition.finished).then(announcePageRevealed, announcePageRevealed);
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
    } catch (_) {}
    return true;
  };

  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const firstHomeVisit = claimHomeEntryLoader();
  const showEntryLoader = firstHomeVisit && !prefersReducedMotion;

  const historyTransitionType = activation => {
    if (!activation || activation.navigationType !== "traverse") return null;
    const fromIndex = activation.from && activation.from.index;
    const toIndex = activation.entry && activation.entry.index;
    if (!Number.isFinite(fromIndex) || !Number.isFinite(toIndex) || fromIndex === toIndex) return null;
    return toIndex < fromIndex ? "cj-history-back" : "cj-history-forward";
  };

  const applyHistoryTransitionType = (event, activation) => {
    const transition = event && event.viewTransition;
    if (!transition || !transition.types || typeof transition.types.add !== "function") return;
    const type = historyTransitionType(activation);
    if (type) transition.types.add(type);
  };

  // Register before rendering so history direction is part of the captured state.
  window.addEventListener("pageswap", event => {
    applyHistoryTransitionType(event, event.activation);
  });

  window.addEventListener("pagereveal", event => {
    const activation = event.activation || (window.navigation && window.navigation.activation);
    applyHistoryTransitionType(event, activation);
    activeRevealTransition = event.viewTransition || null;
    if (!showEntryLoader) revealAfterTransition(activeRevealTransition);
  });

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
    if (loader.isConnected) return Boolean(progressFace);
    if (!window.KaelithProgressFace || typeof window.KaelithProgressFace.create !== "function") return false;
    document.documentElement.appendChild(loader);
    try {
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
    } catch (_) {
      loader.remove();
      progressFace = null;
      return false;
    }
    return Boolean(progressFace);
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
    if (!mount()) {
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
      revealAfterTransition(activeRevealTransition || document.activeViewTransition);
      return;
    }
    if (!supportsPageReveal && !showEntryLoader) {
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
