/* Public GitHub repositories displayed as clean comic folder cards. */
(() => {
  'use strict';

  const grid = document.getElementById('repo-grid');
  const search = document.getElementById('repo-search');
  const sort = document.getElementById('repo-sort');
  if (!grid || !search || !sort) return;

  const API = 'https://api.github.com/users/Kaelith69/repos';
  const PAGE_SIZE = 100;
  const MAX_PAGES = 100;
  const numberFormat = new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: 1
  });
  let repositories = [];
  let hasRenderedCards = false;

  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  const number = value => numberFormat.format(Number(value) || 0);
  const timestamp = value => {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const repositoryURL = value => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === 'github.com'
        ? url.href : 'https://github.com/Kaelith69';
    } catch {
      return 'https://github.com/Kaelith69';
    }
  };

  function folder(repo) {
    const topics = Array.isArray(repo.topics) ? repo.topics.slice(0, 3) : [];
    const topicMarkup = topics.map(topic =>
      '<span class="repo-topic">' + escapeHTML(topic) + '</span>'
    ).join('');
    const description = repo.description
      ? '<p class="repo-card__description">' + escapeHTML(repo.description) + '</p>'
      : '';
    const language = repo.language
      ? '<span class="repo-card__language">' + escapeHTML(repo.language) + '</span>'
      : '';
    const stars = Number(repo.stargazers_count) || 0;
    const forks = Number(repo.forks_count) || 0;
    const name = escapeHTML(repo.name);

    return '<article class="repo-card-wrap" data-repo-card>' +
      '<a class="repo-card" href="' + escapeHTML(repositoryURL(repo.html_url)) +
        '" target="_blank" rel="noopener noreferrer" aria-label="Open ' +
        name + ' repository on GitHub">' +
        '<span class="repo-card__shine" aria-hidden="true"></span>' +
        '<h3 class="repo-card__name">' + name + '</h3>' +
        description +
        '<div class="repo-card__bottom">' +
          language +
          '<span class="repo-card__stats" aria-label="' + number(stars) +
            ' stars and ' + number(forks) + ' forks">' +
            '<span title="Stars">★ ' + number(stars) + '</span>' +
            '<span title="Forks">⑂ ' + number(forks) + '</span>' +
          '</span>' +
        '</div>' +
        (topicMarkup ? '<div class="repo-card__topics">' + topicMarkup + '</div>' : '') +
      '</a>' +
    '</article>';
  }

  function render() {
    const term = search.value.trim().toLocaleLowerCase();
    const mode = sort.value;
    const visible = repositories.filter(repo => {
      const searchable = [
        repo.name, repo.description, repo.language,
        ...(Array.isArray(repo.topics) ? repo.topics : [])
      ].join(' ').toLocaleLowerCase();
      return searchable.includes(term);
    });

    visible.sort((a, b) => {
      if (mode === 'stars') {
        return (Number(b.stargazers_count) || 0) - (Number(a.stargazers_count) || 0)
          || a.name.localeCompare(b.name);
      }
      if (mode === 'name') return a.name.localeCompare(b.name);
      if (mode === 'created') {
        return timestamp(b.created_at) - timestamp(a.created_at)
          || a.name.localeCompare(b.name);
      }
      return timestamp(b.updated_at) - timestamp(a.updated_at)
        || a.name.localeCompare(b.name);
    });

    if (!visible.length) {
      grid.innerHTML = '<div class="repo-state">No matching projects</div>';
      return;
    }
    grid.innerHTML = visible.map(folder).join('');
    if (window.KaelithContentMotion && typeof window.KaelithContentMotion.observeRepositoryCards === "function") {
      window.KaelithContentMotion.observeRepositoryCards(grid, !hasRenderedCards);
    }
    hasRenderedCards = true;
  }

  async function fetchRepositories() {
    const all = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const url = new URL(API);
      url.search = new URLSearchParams({
        type: 'owner', sort: 'updated',
        per_page: String(PAGE_SIZE), page: String(page)
      }).toString();

      const response = await fetch(url, {
        headers: { Accept: 'application/vnd.github+json' }
      });
      if (!response.ok) throw new Error('GitHub API returned HTTP ' + response.status);
      const batch = await response.json();
      if (!Array.isArray(batch)) throw new Error('Unexpected GitHub API response');
      all.push(...batch);
      if (batch.length < PAGE_SIZE) break;
    }

    return all.filter(repo =>
      repo &&
      typeof repo.name === 'string' &&
      typeof repo.html_url === 'string' &&
      typeof repo.owner?.login === 'string' &&
      repo.owner.login.toLowerCase() === 'kaelith69' &&
      repo.fork !== true &&
      repo.private !== true
    );
  }

  async function load() {
    grid.setAttribute('aria-busy', 'true');
    try {
      repositories = await fetchRepositories();
      if (!repositories.length) {
        grid.innerHTML = '<div class="repo-state">No public projects found</div>';
        return;
      }
      render();
    } catch (error) {
      console.error('Repository gallery could not load:', error);
      grid.innerHTML = '<div class="repo-state">Could not load projects. <a href="https://github.com/Kaelith69?tab=repositories" target="_blank" rel="noopener noreferrer">View GitHub repositories</a></div>';
    } finally {
      grid.setAttribute('aria-busy', 'false');
    }
  }

  search.addEventListener('input', render);
  sort.addEventListener('change', render);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      load();
    }, { rootMargin: '160px 0px', threshold: 0 });
    observer.observe(grid);
  } else {
    load();
  }
})();
