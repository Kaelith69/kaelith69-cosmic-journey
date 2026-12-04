/* Public GitHub repositories displayed as comic folder and sliding file cards. */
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
  const MAX_PAGES = 100;
  const numberFormat = new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: 1
  });
  let repositories = [];

  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

  const number = value => numberFormat.format(Number(value) || 0);

  const timestamp = value => {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const dateLabel = value => {
    const time = timestamp(value);
    if (!time) return 'Date unavailable';
    return new Intl.DateTimeFormat(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(time);
  };

  const repositoryURL = value => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === 'github.com'
        ? url.href
        : 'https://github.com/Kaelith69';
    } catch {
      return 'https://github.com/Kaelith69';
    }
  };

  function detail(label, value) {
    return '<span class="repo-detail"><b>' + label + '</b> ' + escapeHTML(value) + '</span>';
  }

  function folder(repo, index) {
    const topics = Array.isArray(repo.topics) ? repo.topics.slice(0, 4) : [];
    const topicMarkup = topics.map(topic =>
      '<span class="repo-topic">' + escapeHTML(topic) + '</span>'
    ).join('');
    const description = repo.description
      ? escapeHTML(repo.description)
      : 'No description added yet';
    const language = repo.language || 'Unspecified';
    const license = repo.license?.spdx_id || 'No license';
    const stars = Number(repo.stargazers_count) || 0;
    const forks = Number(repo.forks_count) || 0;
    const watchers = Number(repo.subscribers_count) || 0;
    const issues = Number(repo.open_issues_count) || 0;
    const name = escapeHTML(repo.name);

    return '<article class="repo-folder" data-repo-card>' +
      '<span class="repo-folder__tab" aria-hidden="true"></span>' +
      '<div class="repo-folder__back" aria-hidden="true"></div>' +
      '<a class="repo-file" href="' + escapeHTML(repositoryURL(repo.html_url)) +
        '" target="_blank" rel="noopener noreferrer" aria-label="Open ' +
        name + ' repository on GitHub">' +
        '<div class="repo-file__top"><span>FILE ' + String(index + 1).padStart(2, '0') +
          '</span><span class="repo-file__type">GITHUB</span></div>' +
        '<h3 class="repo-file__name">' + name + '</h3>' +
        '<p class="repo-file__description">' + description + '</p>' +
        '<div class="repo-file__details">' +
          detail('★', number(stars)) +
          detail('⑂', number(forks)) +
          detail('◉', number(watchers)) +
          detail('!', number(issues)) +
        '</div>' +
        '<div class="repo-file__bottom">' +
          '<span class="repo-file__language">' + escapeHTML(language) + '</span>' +
          '<span>' + escapeHTML(license) + '</span>' +
        '</div>' +
        (topicMarkup ? '<div class="repo-file__topics">' + topicMarkup + '</div>' : '') +
        '<span class="repo-file__updated">UPDATED ' + dateLabel(repo.updated_at) + '</span>' +
      '</a>' +
      '<span class="repo-folder__label" aria-hidden="true">OPEN FOLDER ↗</span>' +
    '</article>';
  }

  function render() {
    const term = search.value.trim().toLocaleLowerCase();
    const mode = sort.value;
    const visible = repositories.filter(repo => {
      const searchable = [
        repo.name,
        repo.description,
        repo.language,
        repo.license?.spdx_id,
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

    count.textContent = visible.length + ' / ' + repositories.length + ' FILES';
    if (!visible.length) {
      grid.innerHTML = '<div class="repo-state">NOTHING IN THIS FOLDER. TRY ANOTHER SEARCH!</div>';
      return;
    }
    grid.innerHTML = visible.map(folder).join('');
  }

  async function fetchRepositories() {
    const all = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const url = new URL(API);
      url.search = new URLSearchParams({
        type: 'owner',
        sort: 'updated',
        per_page: String(PAGE_SIZE),
        page: String(page)
      }).toString();

      const response = await fetch(url, {
        headers: { Accept: 'application/vnd.github+json' }
      });
      if (!response.ok) {
        throw new Error('GitHub API returned HTTP ' + response.status);
      }

      const batch = await response.json();
      if (!Array.isArray(batch)) {
        throw new Error('Unexpected GitHub API response');
      }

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
        count.textContent = '0 FILES';
        grid.innerHTML = '<div class="repo-state">NO PUBLIC PROJECT FOLDERS FOUND</div>';
        return;
      }
      render();
    } catch (error) {
      console.error('Repository gallery could not load:', error);
      count.textContent = 'GITHUB OFFLINE';
      grid.innerHTML = '<div class="repo-state">COULD NOT OPEN THE GITHUB DRAWER. <a href="https://github.com/Kaelith69?tab=repositories" target="_blank" rel="noopener noreferrer">BROWSE REPOSITORIES ON GITHUB</a></div>';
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
