(() => {
  'use strict';

  const page = document.body;
  const root = document.documentElement;
  if (!page.classList.contains('about-page')) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const entries = [...document.querySelectorAll('.toolkit-item')];

  /* The existing reveal observer owns visibility. This only aligns its cascade. */
  entries.forEach((entry, index) => {
    entry.style.setProperty('--cm-item-delay', (index * 45) + 'ms');
  });

  const revealChrome = () => root.classList.add('about-motion-revealed');
  window.addEventListener('kaelith:page-revealed', revealChrome);
  window.addEventListener('pageshow', revealChrome, { once: true });

  if (reducedMotion.matches || !entries.length) return;

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const liftOmega = 4 / 0.24;
  const tiltOmega = 4 / 0.55;
  const states = entries.map(element => ({
    element,
    hovered: false,
    focused: false,
    pointerActive: false,
    pointerX: 0,
    pointerY: 0,
    lift: 0,
    liftVelocity: 0,
    tiltX: 0,
    tiltXVelocity: 0,
    tiltY: 0,
    tiltYVelocity: 0
  }));

  let frame = 0;
  let previousTime = 0;
  let scrolling = false;
  let scrollTimer = 0;

  /* Exact critically damped solution for a constant target over this frame.
     It preserves position and velocity when a new input retargets the spring. */
  function spring(state, key, target, omega, delta) {
    const velocityKey = key + 'Velocity';
    const displacement = state[key] - target;
    const combined = state[velocityKey] + omega * displacement;
    const decay = Math.exp(-omega * delta);

    state[key] = target + (displacement + combined * delta) * decay;
    state[velocityKey] = (state[velocityKey] - omega * combined * delta) * decay;
  }

  function requestMotion() {
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function animate(now) {
    frame = 0;
    const delta = previousTime ? Math.min(0.064, Math.max(0, (now - previousTime) / 1000)) : 0;
    previousTime = now;
    let unsettled = false;

    states.forEach(state => {
      const active = !scrolling && (state.hovered || state.focused);
      const liftTarget = active ? 1 : 0;
      const tiltXTarget = active && state.hovered && state.pointerActive ? state.pointerY * -1.5 : 0;
      const tiltYTarget = active && state.hovered && state.pointerActive ? state.pointerX * 1.5 : 0;

      if (delta > 0) {
        spring(state, 'lift', liftTarget, liftOmega, delta);
        spring(state, 'tiltX', tiltXTarget, tiltOmega, delta);
        spring(state, 'tiltY', tiltYTarget, tiltOmega, delta);
      }

      state.element.style.setProperty('--about-lift-y', (-state.lift * 3).toFixed(4) + 'px');
      state.element.style.setProperty('--about-tilt-x', state.tiltX.toFixed(4) + 'deg');
      state.element.style.setProperty('--about-tilt-y', state.tiltY.toFixed(4) + 'deg');

      const settled =
        Math.abs(state.lift - liftTarget) < 0.001 && Math.abs(state.liftVelocity) < 0.01 &&
        Math.abs(state.tiltX - tiltXTarget) < 0.001 && Math.abs(state.tiltXVelocity) < 0.01 &&
        Math.abs(state.tiltY - tiltYTarget) < 0.001 && Math.abs(state.tiltYVelocity) < 0.01;

      if (!settled) unsettled = true;
    });

    if (unsettled) frame = requestAnimationFrame(animate);
    else previousTime = 0;
  }

  function pointerPosition(state, event) {
    const bounds = state.element.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    state.pointerX = Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width - 0.5) * 2));
    state.pointerY = Math.max(-1, Math.min(1, ((event.clientY - bounds.top) / bounds.height - 0.5) * 2));
  }

  states.forEach(state => {
    const element = state.element;

    if (finePointer) {
      element.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        state.hovered = true;
        state.pointerActive = true;
        pointerPosition(state, event);
        requestMotion();
      }, { passive: true });

      element.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch' || !state.hovered) return;
        pointerPosition(state, event);
        requestMotion();
      }, { passive: true });

      element.addEventListener('pointerleave', () => {
        state.hovered = false;
        state.pointerActive = false;
        requestMotion();
      }, { passive: true });

      element.addEventListener('pointercancel', () => {
        state.hovered = false;
        state.pointerActive = false;
        requestMotion();
      }, { passive: true });
    }

    element.addEventListener('focus', () => {
      state.focused = true;
      requestMotion();
    });

    element.addEventListener('blur', () => {
      state.focused = false;
      requestMotion();
    });
  });

  window.addEventListener('scroll', () => {
    scrolling = true;
    if (scrollTimer) window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => {
      scrolling = false;
      scrollTimer = 0;
      requestMotion();
    }, 100);
    requestMotion();
  }, { passive: true });

  reducedMotion.addEventListener?.('change', event => {
    if (!event.matches) return;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    states.forEach(state => {
      state.element.style.removeProperty('--about-lift-y');
      state.element.style.removeProperty('--about-tilt-x');
      state.element.style.removeProperty('--about-tilt-y');
    });
  });
})();
