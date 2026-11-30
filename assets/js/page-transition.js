(() => {
  const overlay = document.getElementById("page-transition");
  if (!overlay) return;

  const wipe = overlay.querySelector(".page-transition__wipe");
  const main = document.querySelector("main");
  if (!wipe) return;

  const DURATION_MS = 760;
  const HANDOFF_KEY = "kaelith69:page-transition:v2";
  const MANAGED_PAGES = new Set(["index.html", "work.html", "about.html", "contact.html"]);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let transitioning = false;
  let skipNextPopstate = false;

  const pageKey = () => location.pathname + location.search + location.hash;
  const setBusy = busy => {
    if (main) {
      if (busy) main.setAttribute("aria-busy", "true");
      else main.removeAttribute("aria-busy");
    }
    overlay.setAttribute("aria-hidden", busy ? "false" : "true");
  };

  const setPhase = phase => {
    overlay.classList.remove("is-idle", "is-covering", "is-covered", "is-revealing");
    overlay.classList.add("is-" + phase);
  };

  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const waitForTransform = () => new Promise(resolve => {
    if (reducedMotion.matches) {
      resolve();
      return;
    }

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      wipe.removeEventListener("transitionend", onEnd);
      window.clearTimeout(fallback);
      resolve();
    };
    const onEnd = event => {
      if (event.target === wipe && event.propertyName === "transform") finish();
    };
    const fallback = window.setTimeout(finish, DURATION_MS + 180);
    wipe.addEventListener("transitionend", onEnd);
  });

  const finishReveal = () => {
    setPhase("idle");
    overlay.dataset.loaderFinished = "true";
    setBusy(false);
    if (typeof window.startKaelithFall === "function") {
      window.startKaelithFall();
    }
    transitioning = false;
  };

  const revealCovered = async () => {
    transitioning = true;
    setBusy(true);

    if (reducedMotion.matches) {
      finishReveal();
      return;
    }

    await nextFrame();
    await nextFrame();
    void wipe.offsetWidth;

    const completed = waitForTransform();
    setPhase("revealing");
    await completed;
    finishReveal();
  };

  const coverPage = async () => {
    if (transitioning) return false;
    transitioning = true;
    overlay.dataset.loaderFinished = "false";
    setBusy(true);

    setPhase("idle");
    void wipe.offsetWidth;

    const completed = waitForTransform();
    setPhase("covering");
    await completed;
    setPhase("covered");
    return true;
  };

  const scrollToCurrentHash = () => {
    if (location.hash) {
      let id;
      try {
        id = decodeURIComponent(location.hash.slice(1));
      } catch (_) {
        id = location.hash.slice(1);
      }
      const target = document.getElementById(id);
      if (target) target.scrollIntoView({ behavior: "auto", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  };

  const pageName = url => {
    const parts = url.pathname.split("/");
    return parts[parts.length - 1] || "index.html";
  };

  const isManagedPage = url =>
    url.origin === location.origin && MANAGED_PAGES.has(pageName(url));

  const completeSamePageNavigation = async url => {
    const covered = await coverPage();
    if (!covered) return;

    history.pushState({ pageTransition: true }, "", url.href);
    scrollToCurrentHash();
    await revealCovered();
  };

  document.addEventListener("click", event => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) return;

    const link = event.target.closest("a[href]");
    if (
      !link ||
      link.target === "_blank" ||
      link.hasAttribute("download") ||
      link.hasAttribute("data-no-transition")
    ) return;

    let url;
    try {
      url = new URL(link.href, location.href);
    } catch (_) {
      return;
    }

    if (!isManagedPage(url)) return;
    if (url.href === location.href) return;

    event.preventDefault();
    if (transitioning) return;

    const sameDocument =
      url.pathname === location.pathname &&
      url.search === location.search;

    if (sameDocument) {
      void completeSamePageNavigation(url);
      return;
    }

    void (async () => {
      const covered = await coverPage();
      if (!covered) return;

      try {
        sessionStorage.setItem(HANDOFF_KEY, url.pathname + url.search + url.hash);
      } catch (_) {
        // The destination still starts covered when storage is unavailable.
      }
      location.assign(url.href);
    })();
  });

  window.addEventListener("popstate", () => {
    if (skipNextPopstate || transitioning) return;

    void (async () => {
      const covered = await coverPage();
      if (!covered) return;
      scrollToCurrentHash();
      await revealCovered();
    })();
  });

  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;

    skipNextPopstate = true;
    void revealCovered().finally(() => {
      window.setTimeout(() => { skipNextPopstate = false; }, 0);
    });
  });

  const storedHandoff = (() => {
    try {
      const value = sessionStorage.getItem(HANDOFF_KEY);
      sessionStorage.removeItem(HANDOFF_KEY);
      return value;
    } catch (_) {
      return null;
    }
  })();

  overlay.dataset.handoff = storedHandoff === pageKey() ? "true" : "false";

  // The overlay is rendered fully covered in the HTML, before this script runs.
  // Reveal only after the page has had two frames to establish its layout.
  void revealCovered();
})();
