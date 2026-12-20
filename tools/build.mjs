// Genera el sitio estático en dist/ a partir de src/index.html, src/404.html y src/i18n.mjs:
//   dist/index.html     español (idioma por defecto)
//   dist/en/index.html  inglés
//   dist/404.html       página de error bilingüe (Vercel la sirve con estado 404)
// Sin dependencias: node tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { translations } from '../src/i18n.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
const SITE = 'https://patricio-hernandez.vercel.app';

const PAGES = {
    es: { path: '/', ogLocale: 'es_CL', flag: 'https://flagcdn.com/w40/cl.png' },
    en: { path: '/en/', ogLocale: 'en_US', flag: 'https://flagcdn.com/w40/us.png' }
};

const escapeAttr = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// {{clave}} inserta el texto tal cual (puede llevar <br>); {{attr:clave}} lo escapa para atributos;
// {{es:clave}} / {{en:clave}} toman un idioma fijo (página 404 bilingüe)
function render(template, lang, extra, file) {
    return template.replace(/\{\{(attr:)?(?:(es|en):)?([\w]+)\}\}/g, (m, attr, fixedLang, key) => {
        const dict = { ...translations[fixedLang || lang], ...extra };
        if (!(key in dict)) throw new Error(`${file}: falta la clave "${key}" (${fixedLang || lang})`);
        return attr ? escapeAttr(dict[key]) : dict[key];
    });
}

function seoLinks(lang) {
    const lines = [`    <link rel="canonical" href="${SITE}${PAGES[lang].path}">`];
    for (const [code, page] of Object.entries(PAGES)) {
        lines.push(`    <link rel="alternate" hreflang="${code}" href="${SITE}${page.path}">`);
    }
    lines.push(`    <link rel="alternate" hreflang="x-default" href="${SITE}${PAGES.es.path}">`);
    return lines.join('\n');
}

function jsonLd(lang) {
    const data = {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: 'Patricio Hernández Vergara',
        jobTitle: translations[lang].title,
        url: SITE + PAGES[lang].path,
        sameAs: [
            'https://github.com/PytricioPUCV',
            'https://www.linkedin.com/in/patricio-elias-hernandez'
        ],
        alumniOf: {
            '@type': 'CollegeOrUniversity',
            name: 'Pontificia Universidad Católica de Valparaíso',
            sameAs: 'https://www.pucv.cl'
        },
        address: {
            '@type': 'PostalAddress',
            addressLocality: 'Viña del Mar',
            addressCountry: 'CL'
        }
    };
    return JSON.stringify(data, null, 4).replace(/^/gm, '    ');
}

function write(rel, content) {
    const file = path.join(out, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
}

// Archivos públicos: assets/originals y assets/projects/Planilla son privados y no se copian
const COPY = ['styles', 'scripts/main.js', 'robots.txt', 'sitemap.xml', 'assets'];
const PRIVATE = [path.join('assets', 'originals'), path.join('assets', 'projects', 'Planilla')];

fs.rmSync(out, { recursive: true, force: true });
for (const rel of COPY) {
    fs.cpSync(path.join(root, rel), path.join(out, rel), {
        recursive: true,
        filter: src => !PRIVATE.some(p => path.relative(root, src).startsWith(p))
    });
}

const indexTemplate = fs.readFileSync(path.join(root, 'src', 'index.html'), 'utf8');
for (const [lang, page] of Object.entries(PAGES)) {
    const alt = lang === 'es' ? 'en' : 'es';
    const html = render(indexTemplate, lang, {
        page_lang: lang,
        page_url: SITE + page.path,
        page_alt_path: PAGES[alt].path,
        page_alt_lang: alt,
        page_flag: page.flag,
        page_og_locale: page.ogLocale,
        page_og_locale_alt: PAGES[alt].ogLocale,
        page_seo_links: seoLinks(lang),
        page_json_ld: jsonLd(lang)
    }, 'src/index.html');
    write(path.join(page.path, 'index.html'), html);
}

write('404.html', render(fs.readFileSync(path.join(root, 'src', '404.html'), 'utf8'), 'es', {}, 'src/404.html'));

console.log('dist/ generado: index.html, en/index.html, 404.html');
