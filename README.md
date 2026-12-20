# Patricio Hernández Vergara · Portfolio

Personal portfolio of Patricio Hernández Vergara, a full-stack developer from Viña del Mar, Chile, focused on PHP and Python back-end development, process automation, web scraping and AI projects with RAG.

**Live site:** https://patricio-hernandez.vercel.app

## Features

- Single-page site built with plain **HTML, CSS and JavaScript**: no frameworks and no dependencies.
- **Two languages, one URL each**: Spanish at `/` and English at `/en/`. A small build step (`tools/build.mjs`) generates both pages from one template and one set of texts, so each URL ships its content already translated (no client-side translation), with its own `lang`, title, description, canonical and `hreflang` links.
- **Dark and light themes** driven by CSS custom properties, applied before first paint to avoid flashing.
- Animated star-field background on `<canvas>` that respects `prefers-reduced-motion` and pauses when the tab is hidden.
- Responsive layout with a mobile menu and collapsible text on small screens.
- Downloadable CV in each language.
- SEO metadata: Open Graph, Twitter card, JSON-LD `Person`, `robots.txt` and `sitemap.xml` with language alternates.
- Custom 404 page (served with a 404 status by Vercel).

## Project structure

```
src/index.html    Page template ({{key}} placeholders)
src/404.html      404 page template (Spanish and English)
src/i18n.mjs      Spanish and English texts
tools/build.mjs   Generates dist/ (index.html, en/index.html, 404.html) and copies the public files
tools/serve.mjs   Local server that behaves like Vercel (404 status for unknown paths)
styles/main.css   Styles and theme variables
scripts/main.js   Theme, language link, mobile menu, copy-email button and canvas animation
assets/           Images, CVs, certificates and Open Graph image
vercel.json       Build command and output directory for Vercel
```

## Run locally

Requires Node.js 18 or newer (no packages to install):

```bash
npm run dev      # build into dist/ and serve it at http://localhost:8000
```

`npm run build` only generates `dist/`.

## Contact

- GitHub: [PytricioPUCV](https://github.com/PytricioPUCV)
- LinkedIn: [patricio-elias-hernandez](https://www.linkedin.com/in/patricio-elias-hernandez)
