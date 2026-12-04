(() => {
  const root = document.documentElement;
  const SKIP_KEY = "cj-skip-entry-loader";
  const COUNT_DURATION = 2400;
  const SMILE_HOLD = 620;
  const FADE_DURATION = 460;

  let mode = null;
  let destination = null;
  let removeTimer = 0;
  let holdTimer = 0;
  let running = false;
  let progressFace = null;

  const announcePageRevealed = () => {
    window.dispatchEvent(new Event("kaelith:page-revealed"));
  };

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
      onComplete: handleFaceComplete
    });
  };

  const clearTimers = () => {
    if (removeTimer) clearTimeout(removeTimer);
    if (holdTimer) clearTimeout(holdTimer);
    removeTimer = 0;
    holdTimer = 0;
  };

  const finish = () => {
    running = false;
    setBusy(false);

    if (mode === "navigation" && destination) {
      try {
        sessionStorage.setItem(SKIP_KEY, "1");
      } catch (_) {}
      window.location.assign(destination);
      return;
    }

    root.classList.add("cj-loading-dismiss");
    removeTimer = window.setTimeout(() => {
      root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
      if (progressFace) progressFace.destroy();
      if (loader.isConnected) loader.remove();
      progressFace = null;
      mode = null;
      announcePageRevealed();
    }, FADE_DURATION);
  };

  function handleFaceComplete() {
    if (!running) return;
    if (mode === "navigation") {
      holdTimer = window.setTimeout(finish, SMILE_HOLD);
    } else {
      finish();
    }
  }

  const start = (nextMode, nextDestination = null) => {
    mount();
    if (!progressFace) {
      announcePageRevealed();
      return;
    }

    clearTimers();
    mode = nextMode;
    destination = nextDestination;
    running = true;

    root.classList.remove("cj-loading-dismiss");
    root.classList.add("cj-loading-visible");
    loader.getBoundingClientRect();
    setBusy(true);

    progressFace.setCaption("LOADING PAGE");
    progressFace.animateTo(100, COUNT_DURATION);
  };

  const shouldTransition = (event, anchor) => {
    if (!anchor || event.defaultPrevented) return false;
    if (
      (typeof event.button === "number" && event.button !== 0) ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
    ) return false;
    if (anchor.target && anchor.target.toLowerCase() !== "_self") return false;
    if (anchor.hasAttribute("download")) return false;

    let url;
    try {
      url = new URL(anchor.href, window.location.href);
    } catch (_) {
      return false;
    }

    if (url.origin !== window.location.origin) return false;
    if (url.pathname === window.location.pathname && url.search === window.location.search) return false;
    return true;
  };

  window.addEventListener("click", event => {
    const path = typeof event.composedPath === "function" ? event.composedPath() : [];
    const fromPath = path.find(node => node && node.tagName === "A" && node.href);
    const target = event.target;
    const element = target && target.nodeType === 3 ? target.parentElement : target;
    const anchor = fromPath || (element && element.closest ? element.closest("a[href]") : null);

    if (!shouldTransition(event, anchor)) return;
    event.preventDefault();
    if (mode === "navigation" && running) return;
    start("navigation", anchor.href);
  }, true);

  const consumeNavigationSkip = () => {
    try {
      const skip = sessionStorage.getItem(SKIP_KEY) === "1";
      if (skip) sessionStorage.removeItem(SKIP_KEY);
      return skip;
    } catch (_) {
      return false;
    }
  };

  const skipEntryLoader = consumeNavigationSkip();

  window.addEventListener("pageshow", event => {
    if (!event.persisted) {
      // Internal navigation deliberately skips the entry loader. Reveal the
      // page on its first frame so page animations can still synchronize.
      if (skipEntryLoader) requestAnimationFrame(announcePageRevealed);
      return;
    }

    running = false;
    clearTimers();
    if (progressFace) progressFace.destroy();
    progressFace = null;
    root.classList.remove("cj-loading-visible", "cj-loading-dismiss");
    setBusy(false);
    if (loader.isConnected) loader.remove();
    mode = null;
    destination = null;
    requestAnimationFrame(announcePageRevealed);
  });

  if (!skipEntryLoader) {
    const startEntryLoader = () => start("entry");
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", startEntryLoader, { once: true });
    } else {
      startEntryLoader();
    }
  }
})();