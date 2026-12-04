<div align="center">
  <img src="assets/cosmic-banner.svg" alt="KAELITH69" width="100%">
</div>

# KAELITH69

A personal portfolio for selected software projects, digital experiments and contact links.

**[View the live site](https://kaelith69.github.io/kaelith69-cosmic-journey/)**

## Pages

- **Home:** Project overview and the main visual introduction in [index.html](index.html).
- **Work:** Project links and the animated Indian Railways consist in [work.html](work.html).
- **About:** Background and selected interests in [about.html](about.html).
- **Contact:** Contact and profile links in [contact.html](contact.html).

## Projects

The portfolio features selected software projects including PickMe, Prism, GodView, Medic, Emo and WRDLiNK. Each project links to its source repository.

## Built with

- HTML, CSS and vanilla JavaScript.
- Inline SVG for the train illustration and its animation.
- Shared JavaScript assets for the progress face, page transitions and navigation indicator.

The site is static. It has no application framework, backend, package manifest or build step. Google Fonts are loaded from the Google Fonts CDN.

## Run locally

A local HTTP server is sufficient.

```bash
git clone https://github.com/Kaelith69/kaelith69-cosmic-journey.git
cd kaelith69-cosmic-journey
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000).

## Animation validation

The work page has a Chromium and Playwright regression suite. The GitHub Actions workflow installs Playwright temporarily and runs:

```bash
node tests/train-animation-stability.mjs
```

To run it locally, install Playwright and a compatible Chromium browser first:

```bash
npm install --no-save playwright
npx playwright install chromium
node tests/train-animation-stability.mjs
```

The test checks train geometry, coach and wheel counts, viewport culling, frame pacing, SVG update counts, loop continuity, scrolling, resizing, pausing, resuming and long duration pattern precision.

## Deployment

GitHub Actions deploys the repository root to GitHub Pages when changes are pushed to `main`. The deployment workflow is [pages.yml](.github/workflows/pages.yml). Train animation checks run for relevant pull requests and pushes to `main` through [train-animation-validation.yml](.github/workflows/train-animation-validation.yml).

## Repository structure

```text
.
├── .github/
│   └── workflows/
│       ├── pages.yml
│       └── train-animation-validation.yml
├── assets/
│   ├── cosmic-banner.svg
│   ├── css/
│   │   └── page-transition.css
│   └── js/
│       ├── nav-indicator.js
│       ├── page-transition.js
│       └── progress-face.js
├── tests/
│   └── train-animation-stability.mjs
├── index.html
├── work.html
├── about.html
├── contact.html
├── QA_REPORT.md
└── README.md
```

## Notes

- The portfolio links to selected public repositories and profile pages. It does not embed those projects.
- There is no contact form or backend.
- No licence file is currently present in the repository.
