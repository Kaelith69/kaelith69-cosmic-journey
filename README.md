<div align="center">
  <img src="assets/cosmic-banner.svg" alt="KAELITH69" width="100%">
</div>

# KAELITH69

A static personal portfolio for selected software projects, digital experiments and contact links.

**[View the live site](https://kaelith69.github.io/kaelith69-cosmic-journey/)**

## Pages

- **Home:** Project overview and visual introduction in [index.html](index.html).
- **Work:** Project gallery and animated Indian Railways consist in [work.html](work.html).
- **About:** Background and selected interests in [about.html](about.html).
- **Contact:** Contact and profile links in [contact.html](contact.html).

## Built with

- Semantic HTML, CSS and vanilla JavaScript.
- Inline SVG for the railway illustration and animation.
- Shared controllers for navigation, page transitions, content reveals and portfolio interactions.
- Playwright and Chromium for browser regression checks.

The site is static. It has no application framework, backend, package manifest or build step. Google Fonts and the work page's Markdown and sanitization libraries are loaded from CDNs.

## Run locally

A local HTTP server is sufficient.

```bash
git clone https://github.com/Kaelith69/kaelith69-cosmic-journey.git
cd kaelith69-cosmic-journey
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000).

## Validation

Install Playwright and Chromium:

```bash
npm install --no-save playwright
npx playwright install chromium
```

Run the consolidated portfolio checks:

```bash
node tests/content-motion-validation.mjs
node tests/repo-gallery-validation.mjs
node tests/train-animation-stability.mjs
node tests/page-transition-validation.mjs
node tests/home-hero-animation.mjs
node tests/home-hero-visibility.mjs
node tests/liquid-glass-nav-validation.mjs
node tests/cosmic-interactions-validation.mjs
```

The consolidated portfolio workflow runs the shared navigation and home hero checks together, avoiding duplicate Playwright installations. The responsive viewport audit and work page viewport regression remain separate because they cover distinct checks.

## Deployment

GitHub Actions deploys the repository root to GitHub Pages through [pages.yml](.github/workflows/pages.yml).

## Repository structure

```text
.
├── .github/workflows/
│   ├── pages.yml
│   ├── portfolio-validation.yml
│   ├── responsive-audit.yml
│   └── work-page-viewport.yml
├── assets/
│   ├── cosmic-banner.svg
│   ├── css/
│   └── js/
├── tests/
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
- No licence file is currently present.
