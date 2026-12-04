/* Liquid Glass navigation indicator. The initial state is placed without animation. */
(() => {
  const nav = document.querySelector('.nav');
  if (!nav) return;

  const pill = nav.querySelector('.nav__pill');
  const tabs = [...nav.querySelectorAll('[data-nav-tab]')];
  if (!pill || !tabs.length) return;

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let hoverTab = null;
  let target = null;
  let x = 0;
  let width = 0;
  let vx = 0;
  let vw = 0;
  let raf = 0;
  let initialized = false;

  const activeTab = () =>
    hoverTab || tabs.find(tab => tab.hasAttribute('aria-current')) || tabs[0];

  const applyPosition = () => {
    pill.style.width = Math.max(1, width) + 'px';
    pill.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
    pill.setAttribute('data-ready', '');
  };

  const animate = () => {
    raf = 0;
    if (!target) return;

    const dx = target.x - x;
    const dw = target.width - width;

    vx = (vx + dx * 0.20) * 0.70;
    vw = (vw + dw * 0.20) * 0.70;
    x += vx;
    width += vw;
    applyPosition();

    if (
      Math.abs(dx) > 0.12 ||
      Math.abs(dw) > 0.12 ||
      Math.abs(vx) > 0.12 ||
      Math.abs(vw) > 0.12
    ) {
      raf = requestAnimationFrame(animate);
      return;
    }

    x = target.x;
    width = target.width;
    vx = 0;
    vw = 0;
    applyPosition();
  };

  const measure = (instant = false) => {
    const item = activeTab();
    const navRect = nav.getBoundingClientRect();
    const rect = item.getBoundingClientRect();

    target = {
      x: rect.left - navRect.left,
      width: rect.width
    };

    if (!initialized || instant || motionQuery.matches) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      x = target.x;
      width = target.width;
      vx = 0;
      vw = 0;
      initialized = true;
      applyPosition();
      return;
    }

    if (!raf) raf = requestAnimationFrame(animate);
  };

  tabs.forEach(tab => {
    tab.addEventListener('mouseenter', () => {
      hoverTab = tab;
      measure();
    });
    tab.addEventListener('focus', () => {
      hoverTab = tab;
      measure();
    });
  });

  nav.addEventListener('mouseleave', () => {
    hoverTab = null;
    measure();
  });

  nav.addEventListener('focusout', event => {
    if (!nav.contains(event.relatedTarget)) {
      hoverTab = null;
      measure();
    }
  });

  nav.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;

    const rect = nav.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    nav.style.setProperty('--mx', ((event.clientX - rect.left) / rect.width * 100).toFixed(1) + '%');
    nav.style.setProperty('--my', ((event.clientY - rect.top) / rect.height * 100).toFixed(1) + '%');
    nav.style.setProperty('--spec', '.8');
    nav.style.setProperty(
      '--ang',
      (Math.atan2(
        event.clientY - rect.top - rect.height / 2,
        event.clientX - rect.left - rect.width / 2
      ) * 180 / Math.PI + 90).toFixed(1) + 'deg'
    );
  }, { passive: true });

  nav.addEventListener('pointerleave', () => {
    nav.style.setProperty('--spec', '.55');
    nav.style.setProperty('--ang', '135deg');
  }, { passive: true });

  window.addEventListener('resize', () => measure(true), { passive: true });
  window.addEventListener('pageshow', () => measure(true));

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => measure(true));
  }

  if (motionQuery.addEventListener) {
    motionQuery.addEventListener('change', () => measure(true));
  } else if (motionQuery.addListener) {
    motionQuery.addListener(() => measure(true));
  }

  measure(true);
})();
