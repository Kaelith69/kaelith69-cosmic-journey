/* Live GitHub repository gallery and optical Liquid Glass surface */
(() => {
  'use strict';

  const section = document.getElementById('repositories');
  const grid = document.getElementById('repo-grid');
  const search = document.getElementById('repo-search');
  const sort = document.getElementById('repo-sort');
  const count = document.getElementById('repo-count');
  if (!section || !grid || !search || !sort || !count) return;

  const API = 'https://api.github.com/users/Kaelith69/repos';
  const PAGE_SIZE = 100;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smoothstep = (edge0, edge1, value) => {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  let repositories = [];
  let alignFrame = 0;
  let opticsReady = false;

  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  const compact = value => new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(Number(value) || 0);

  const dateLabel = value => {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) return 'Update date unavailable';
    return 'Updated ' + new Intl.DateTimeFormat(undefined, {
      day: 'numeric', month: 'short', year: 'numeric'
    }).format(date);
  };

  const icons = {
    star: '<path d="m8 1.4 2.05 4.16 4.59.67-3.32 3.23.78 4.57L8 11.88l-4.1 2.15.78-4.57L1.36 6.23l4.59-.67L8 1.4Z"/>',
    fork: '<circle cx="5" cy="3" r="1.6"/><circle cx="11" cy="13" r="1.6"/><circle cx="11" cy="3" r="1.6"/><path d="M5 4.6v3.1a3 3 0 0 0 3 3h1.4M11 4.6v6.8"/>',
    eye: '<path d="M1.2 8s2.45-4.1 6.8-4.1S14.8 8 14.8 8s-2.45 4.1-6.8 4.1S1.2 8 1.2 8Z"/><circle cx="8" cy="8" r="1.75"/>',
    issue: '<circle cx="8" cy="8" r="6.2"/><path d="M8 4.5v3.8M8 11.1h.01"/>'
  };

  function stat(name, label, value) {
    return '<span class="repo-stat" title="' + label + '">' +
      '<svg viewBox="0 0 16 16" aria-hidden="true">' + icons[name] + '</svg>' +
      '<strong>' + compact(value) + '</strong></span>';
  }

  function card(repo, index) {
    const topics = (repo.topics || []).slice(0, 3).map(topic =>
      '<span class="repo-topic">' + escapeHTML(topic) + '</span>'
    ).join('');
    const description = repo.description
      ? escapeHTML(repo.description)
      : 'No description has been added yet.';
    const language = repo.language
      ? '<span class="repo-language"><i class="repo-language-dot" aria-hidden="true"></i>' + escapeHTML(repo.language) + '</span>'
      : '<span class="repo-language">Language not specified</span>';
    const license = repo.license && repo.license.spdx_id
      ? escapeHTML(repo.license.spdx_id)
      : 'No license listed';
    const issues = Number(repo.open_issues_count) || 0;

    return '<article class="repo-card" data-repo-card>' +
      '<div class="repo-card__glass" aria-hidden="true"><span class="repo-card__sample"></span></div>' +
      '<div class="repo-card__content">' +
        '<div class="repo-card__topline"><span class="repo-card__number">PROJECT ' + String(index + 1).padStart(2, '0') + '</span><span class="repo-card__visibility">PUBLIC REPOSITORY</span></div>' +
        '<div class="repo-card__title-row"><h3 class="repo-card__title">' + escapeHTML(repo.name) + '</h3><span class="repo-card__arrow" aria-hidden="true">↗</span></div>' +
        '<p class="repo-card__description' + (repo.description ? '' : ' is-empty') + '">' + description + '</p>' +
        (topics ? '<div class="repo-card__topics">' + topics + '</div>' : '<div class="repo-card__topics" aria-hidden="true"></div>') +
        '<div class="repo-card__footer">' +
          language +
          stat('star', 'Stars', repo.stargazers_count) +
          stat('fork', 'Forks', repo.forks_count) +
          stat('eye', 'Watchers', repo.subscribers_count) +
          stat('issue', 'Open issues and pull requests', issues) +
        '</div>' +
        '<div class="repo-card__fineprint"><span>' + license + '</span><span>' + dateLabel(repo.updated_at) + '</span></div>' +
      '</div>' +
      '<a class="repo-card__hit" href="' + escapeHTML(repo.html_url) + '" target="_blank" rel="noopener noreferrer" aria-label="Open ' + escapeHTML(repo.name) + ' on GitHub"></a>' +
    '</article>';
  }

  function render() {
    const term = search.value.trim().toLowerCase();
    const mode = sort.value;
    const visible = repositories.filter(repo => {
      const searchable = [
        repo.name, repo.description, repo.language, repo.license?.spdx_id,
        ...(repo.topics || [])
      ].join(' ').toLowerCase();
      return searchable.includes(term);
    });

    visible.sort((a, b) => {
      if (mode === 'stars') return (b.stargazers_count || 0) - (a.stargazers_count || 0);
      if (mode === 'name') return a.name.localeCompare(b.name);
      if (mode === 'created') return new Date(b.created_at) - new Date(a.created_at);
      return new Date(b.updated_at) - new Date(a.updated_at);
    });

    count.textContent = visible.length + ' of ' + repositories.length + ' repositories';
    if (!visible.length) {
      grid.innerHTML = '<div class="repo-state">No repositories match that search. Try a different name, language or topic.</div>';
      return;
    }

    grid.innerHTML = visible.map(card).join('');
    initialiseCardOptics();
    scheduleSceneAlignment();
  }

  async function fetchAllRepositories() {
    const all = [];
    let page = 1;

    while (page <= 20) {
      const url = new URL(API);
      url.search = new URLSearchParams({
        type: 'owner',
        sort: 'updated',
        per_page: String(PAGE_SIZE),
        page: String(page)
      }).toString();

      const response = await fetch(url.toString(), {
        headers: { Accept: 'application/vnd.github+json' }
      });
      if (!response.ok) throw new Error('GitHub API returned HTTP ' + response.status);

      const batch = await response.json();
      if (!Array.isArray(batch)) throw new Error('Unexpected GitHub API response');
      all.push(...batch);

      if (batch.length < PAGE_SIZE) break;
      page += 1;
    }

    return all.filter(repo =>
      repo &&
      repo.owner &&
      repo.owner.login.toLowerCase() === 'kaelith69' &&
      repo.fork !== true &&
      repo.private !== true
    );
  }

  async function load() {
    try {
      repositories = await fetchAllRepositories();
      if (!repositories.length) {
        count.textContent = '0 repositories';
        grid.innerHTML = '<div class="repo-state">No public, non-fork repositories were found.</div>';
        return;
      }
      render();
    } catch (error) {
      console.error('Repository gallery could not load:', error);
      count.textContent = 'GitHub unavailable';
      grid.innerHTML = '<div class="repo-state">GitHub could not be reached right now. <a href="https://github.com/Kaelith69?tab=repositories" target="_blank" rel="noopener noreferrer">Browse the repositories on GitHub</a>.</div>';
    }
  }

  /* The displacement map models a rounded, convex lens. The centre remains
     nearly unchanged; displacement rises sharply at the curved perimeter. */
  function createDisplacementMap(ratio) {
    const width = 320;
    const height = clamp(Math.round(width / ratio), 120, 320);
    const canvas = document.createElement('canvas');
    const specularCanvas = document.createElement('canvas');
    canvas.width = specularCanvas.width = width;
    canvas.height = specularCanvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    const specularContext = specularCanvas.getContext('2d');
    if (!context || !specularContext) return null;

    const image = context.createImageData(width, height);
    const specularImage = specularContext.createImageData(width, height);
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const radius = 18;
    const bevel = 14;

    for (let py = 0; py < height; py += 1) {
      const y = py + .5 - halfHeight;
      for (let px = 0; px < width; px += 1) {
        const x = px + .5 - halfWidth;
        const nearestX = clamp(x, -halfWidth + radius, halfWidth - radius);
        const nearestY = clamp(y, -halfHeight + radius, halfHeight - radius);
        const dx = x - nearestX;
        const dy = y - nearestY;
        const distance = Math.hypot(dx, dy);
        const depth = radius - distance;
        const intensity = depth >= 0 && depth < bevel
          ? 1 - smoothstep(0, bevel, depth)
          : 0;
        const inverseDistance = distance > .001 ? 1 / distance : 0;
        const offset = (py * width + px) * 4;
        const bend = intensity * 126;

        image.data[offset] = Math.round(clamp(128 - dx * inverseDistance * bend, 0, 255));
        image.data[offset + 1] = Math.round(clamp(128 - dy * inverseDistance * bend, 0, 255));
        image.data[offset + 2] = 128;
        image.data[offset + 3] = 255;

        /* A separate alpha height map feeds SVG specular lighting. */
        specularImage.data[offset] = 255;
        specularImage.data[offset + 1] = 255;
        specularImage.data[offset + 2] = 255;
        specularImage.data[offset + 3] = Math.round(intensity * 255);
      }
    }

    context.putImageData(image, 0, 0);
    specularContext.putImageData(specularImage, 0, 0);
    const result = {
      displacement: canvas.toDataURL('image/png'),
      specular: specularCanvas.toDataURL('image/png')
    };
    canvas.width = canvas.height = 0;
    specularCanvas.width = specularCanvas.height = 0;
    return result;
  }

  function createFilterHost() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('width', '1');
    svg.setAttribute('height', '1');
    svg.style.cssText = 'position:fixed;left:-2px;top:-2px;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';

    const defs = document.createElementNS(SVG_NS, 'defs');
    svg.appendChild(defs);
    document.body.appendChild(svg);
    return defs;
  }

  function supportsNativeBackdropRefraction() {
    const deniedEngines = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(navigator.userAgent || '');
    const brands = navigator.userAgentData && Array.isArray(navigator.userAgentData.brands)
      ? navigator.userAgentData.brands.map(item => item.brand)
      : [];
    const chromiumBrand = brands.some(name => /Chromium|Google Chrome|Microsoft Edge|Opera/i.test(name));
    const chromiumUA = /(?:Chrome|Chromium|Edg|OPR)\//.test(navigator.userAgent || '');
    return !deniedEngines &&
      (chromiumBrand || chromiumUA) &&
      window.CSS &&
      CSS.supports('backdrop-filter', 'url("#repo-liquid-probe") blur(1px)');
  }

  let filterDefs = null;
  const filterCache = new Map();

  function filterForRatio(ratio) {
    const bucket = (Math.round(ratio * 5) / 5).toFixed(2);
    if (filterCache.has(bucket)) return filterCache.get(bucket);
    const map = createDisplacementMap(Number(bucket));
    if (!map || !filterDefs) return null;

    const id = 'repo-liquid-' + bucket.replace('.', '-');
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', id);
    filter.setAttribute('filterUnits', 'objectBoundingBox');
    filter.setAttribute('primitiveUnits', 'objectBoundingBox');
    filter.setAttribute('x', '-0.12');
    filter.setAttribute('y', '-0.12');
    filter.setAttribute('width', '1.24');
    filter.setAttribute('height', '1.24');
    filter.setAttribute('color-interpolation-filters', 'sRGB');

    const makeImage = (uri, result) => {
      const image = document.createElementNS(SVG_NS, 'feImage');
      image.setAttribute('x', '0');
      image.setAttribute('y', '0');
      image.setAttribute('width', '1');
      image.setAttribute('height', '1');
      image.setAttribute('preserveAspectRatio', 'none');
      image.setAttribute('href', uri);
      image.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', uri);
      image.setAttribute('result', result);
      return image;
    };

    const displacementImage = makeImage(map.displacement, 'repo-displacement-map');
    const displacement = document.createElementNS(SVG_NS, 'feDisplacementMap');
    displacement.setAttribute('in', 'SourceGraphic');
    displacement.setAttribute('in2', 'repo-displacement-map');
    displacement.setAttribute('scale', '0.075');
    displacement.setAttribute('xChannelSelector', 'R');
    displacement.setAttribute('yChannelSelector', 'G');
    displacement.setAttribute('result', 'repo-refracted-surface');

    const specularImage = makeImage(map.specular, 'repo-specular-height');
    const specular = document.createElementNS(SVG_NS, 'feSpecularLighting');
    specular.setAttribute('in', 'repo-specular-height');
    specular.setAttribute('surfaceScale', '0.028');
    specular.setAttribute('specularConstant', '0.68');
    specular.setAttribute('specularExponent', '24');
    specular.setAttribute('lighting-color', '#e8f3ff');
    specular.setAttribute('result', 'repo-specular-light');
    const light = document.createElementNS(SVG_NS, 'feDistantLight');
    light.setAttribute('azimuth', '225');
    light.setAttribute('elevation', '54');
    specular.appendChild(light);

    const specularEdge = document.createElementNS(SVG_NS, 'feComposite');
    specularEdge.setAttribute('in', 'repo-specular-light');
    specularEdge.setAttribute('in2', 'repo-specular-height');
    specularEdge.setAttribute('operator', 'in');
    specularEdge.setAttribute('result', 'repo-specular-edge');

    const finish = document.createElementNS(SVG_NS, 'feBlend');
    finish.setAttribute('in', 'repo-refracted-surface');
    finish.setAttribute('in2', 'repo-specular-edge');
    finish.setAttribute('mode', 'screen');
    finish.setAttribute('result', 'repo-glass-finish');

    filter.append(displacementImage, displacement, specularImage, specular, specularEdge, finish);
    filterDefs.appendChild(filter);
    filterCache.set(bucket, id);
    return id;
  }

  function initialiseCardOptics() {
    if (!filterDefs) filterDefs = createFilterHost();
    const native = supportsNativeBackdropRefraction();
    section.dataset.optics = native ? 'native' : 'sampled';

    grid.querySelectorAll('[data-repo-card]').forEach(cardElement => {
      const glass = cardElement.querySelector('.repo-card__glass');
      const sample = cardElement.querySelector('.repo-card__sample');
      if (!glass || !sample) return;

      const rect = cardElement.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const ratio = rect.width / rect.height;
      const id = filterForRatio(ratio);
      if (!id) return;

      cardElement.dataset.refractionFilter = id;
      const filterUrl = 'url("#' + id + '")';

      if (native) {
        glass.style.setProperty('backdrop-filter', filterUrl + ' blur(.65px) saturate(1.3) brightness(1.035)');
        glass.style.setProperty('-webkit-backdrop-filter', filterUrl + ' blur(.65px) saturate(1.3) brightness(1.035)');
      } else {
        sample.style.setProperty('filter', filterUrl);
        sample.style.setProperty('-webkit-filter', filterUrl);
      }
    });

    opticsReady = true;
    scheduleSceneAlignment();
  }

  function alignSceneToCards() {
    alignFrame = 0;
    if (!section.isConnected) return;

    const sectionRect = section.getBoundingClientRect();
    const sceneWidth = section.clientWidth;
    const sceneHeight = section.clientHeight;
    section.style.setProperty('--repo-scene-width', sceneWidth + 'px');
    section.style.setProperty('--repo-scene-height', sceneHeight + 'px');

    if (section.dataset.optics === 'native') return;

    grid.querySelectorAll('[data-repo-card]').forEach(cardElement => {
      const rect = cardElement.getBoundingClientRect();
      cardElement.style.setProperty('--repo-card-x', (rect.left - sectionRect.left) + 'px');
      cardElement.style.setProperty('--repo-card-y', (rect.top - sectionRect.top) + 'px');
    });
  }

  function scheduleSceneAlignment() {
    if (alignFrame) return;
    alignFrame = requestAnimationFrame(alignSceneToCards);
  }

  function trackPointer(event) {
    const cardElement = event.target.closest('[data-repo-card]');
    if (!cardElement || event.pointerType === 'touch') return;
    const rect = cardElement.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    cardElement.style.setProperty('--repo-light-x', (x * 100).toFixed(1) + '%');
    cardElement.style.setProperty('--repo-light-y', (y * 100).toFixed(1) + '%');
    cardElement.style.setProperty('--repo-light-angle', (Math.atan2(y - .5, x - .5) * 180 / Math.PI + 90).toFixed(1) + 'deg');
  }

  function resetPointer(event) {
    const cardElement = event.target.closest('[data-repo-card]');
    if (!cardElement) return;
    cardElement.style.setProperty('--repo-light-x', '48%');
    cardElement.style.setProperty('--repo-light-y', '0%');
    cardElement.style.setProperty('--repo-light-angle', '145deg');
  }

  search.addEventListener('input', render);
  sort.addEventListener('change', render);
  grid.addEventListener('pointermove', trackPointer, { passive: true });
  grid.addEventListener('pointerleave', resetPointer, { passive: true });
  grid.addEventListener('pointerout', event => {
    const cardElement = event.target.closest('[data-repo-card]');
    if (cardElement && !cardElement.contains(event.relatedTarget)) resetPointer(event);
  }, { passive: true });
  grid.addEventListener('pointerdown', event => {
    const cardElement = event.target.closest('[data-repo-card]');
    if (cardElement) cardElement.dataset.pressed = 'true';
  });
  window.addEventListener('pointerup', () => {
    grid.querySelectorAll('[data-pressed]').forEach(cardElement => delete cardElement.dataset.pressed);
  });
  window.addEventListener('resize', () => {
    initialiseCardOptics();
    scheduleSceneAlignment();
  }, { passive: true });

  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => {
      if (opticsReady) {
        initialiseCardOptics();
        scheduleSceneAlignment();
      }
    });
    observer.observe(section);
    observer.observe(grid);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      initialiseCardOptics();
      scheduleSceneAlignment();
    });
  }

  /* Keep network, DOM construction and filter rasterisation out of the
     critical path for the page's other animations. The gallery wakes shortly
     before it is actually needed, and only once. */
  let loadStarted = false;
  const startLoading = () => {
    if (loadStarted) return;
    loadStarted = true;
    load();
  };

  if ('IntersectionObserver' in window) {
    const galleryObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        galleryObserver.disconnect();
        startLoading();
      }
    }, { rootMargin: '0px', threshold: 0 });
    galleryObserver.observe(section);
  } else {
    startLoading();
  }
})();