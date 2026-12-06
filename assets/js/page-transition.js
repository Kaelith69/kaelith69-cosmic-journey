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
      // Continue without session persistence when storage is unavailable.
    }

    return true;
  };

  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Claim the first home visit even when reduced motion skips the visual loader.
  const firstHomeVisit = claimHomeEntryLoader();
  const showEntryLoader = firstHomeVisit && !prefersReducedMotion;

  const historyTransitionType = activation => {
    if (!activation || activation.navigationType !== "traverse") return null;

    const fromIndex = activation.from && activation.from.index;
    const toIndex = activation.entry && activation.entry.index;

    if (!Number.isFinite(fromIndex) || !Number.isFinite(toIndex) || fromIndex === toIndex) {
      return null;
    }

    return toIndex < fromIndex ? "cj-history-back" : "cj-history-forward";
  };

  const applyHistoryTransitionType = (event, activation) => {
    const transition = event && event.viewTransition;
    const fallbackActivation = window.navigation && window.navigation.activation;
    const type = historyTransitionType(activation) || historyTransitionType(fallbackActivation);
    const diagnostic = {
      type,
      eventNavigationType: activation && activation.navigationType,
      eventFromIndex: activation && activation.from && activation.from.index,
      eventEntryIndex: activation && activation.entry && activation.entry.index,
      fallbackNavigationType: fallbackActivation && fallbackActivation.navigationType,
      fallbackFromIndex: fallbackActivation && fallbackActivation.from && fallbackActivation.from.index,
      fallbackEntryIndex: fallbackActivation && fallbackActivation.entry && fallbackActivation.entry.index,
      transitionAvailable: Boolean(transition),
      addAvailable: Boolean(transition && transition.types && typeof transition.types.add === "function")
    };
    (window.__cjHistoryTransitionDiagnostics ||= []).push(diagnostic);
    if (transition && transition.types && typeof transition.types.add === "function" && type) {
      transition.types.add(type);
    }
    return type;
  };

  // These handlers run in the head before the browser's first destination render.
  const rememberHistoryTransitionType = type => {
    if (!type) return;
    try { sessionStorage.setItem("cj-history-transition-type", type); } catch (_) {}
  };

  const restoreHistoryTransitionType = event => {
    const transition = event && event.viewTransition;
    if (!transition || !transition.types || typeof transition.types.add !== "function") return;
    try {
      const type = sessionStorage.getItem("cj-history-transition-type");
      if (type === "cj-history-back" || type === "cj-history-forward") {
        transition.types.add(type);
        sessionStorage.removeItem("cj-history-transition-type");
      }
    } catch (_) {}
  };

  window.addEventListener("pageswap", event => {
    const apply = () => {
      const activation = event.activation ||
        (window.navigation && window.navigation.activation);
      const type = applyHistoryTransitionType(event, activation);
      rememberHistoryTransitionType(type);
    };
    apply();
    queueMicrotask(apply);
  }, { capture: true });

  window.addEventListener("pagereveal", event => {
    const apply = () => {
      const activation = event.activation ||
        (window.navigation && window.navigation.activation);
      applyHistoryTransitionType(event, activation);
      restoreHistoryTransitionType(event);
    };
    apply();
    queueMicrotask(apply);
  }, { capture: true });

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
    if (!window.KaelithProgressFace || typeof window.KaelithProgressFace.create !== "function") {
      return false;
    }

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
    } catch (error) {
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
    }

    // The first home visit waits for its loader. Other pages reveal immediately.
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
