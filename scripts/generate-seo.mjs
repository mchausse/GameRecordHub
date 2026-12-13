import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const config = JSON.parse(await readFile(new URL('../src/app/core/seo/pages.json', import.meta.url), 'utf8'));

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function replaceRequired(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`Missing SEO template element: ${pattern}`);
  return html.replace(pattern, () => replacement);
}

export function renderPage(template, page, qa) {
  const url = `${config.origin}${page.path}`;
  let html = replaceRequired(template, /<title>[^<]*<\/title>/, `<title>${escapeHtml(page.title)}</title>`);
  const tags = [
    ['name', 'description', page.description],
    ['name', 'robots', qa ? 'noindex, nofollow' : 'index, follow'],
    ['property', 'og:title', page.title],
    ['property', 'og:description', page.description],
    ['name', 'twitter:title', page.title],
    ['name', 'twitter:description', page.description],
  ];
  for (const [attribute, name, content] of tags) {
    const pattern = new RegExp(`<meta ${attribute}="${name}" content="[^"]*">`);
    html = replaceRequired(html, pattern, `<meta ${attribute}="${name}" content="${escapeHtml(content)}">`);
  }
  html = replaceRequired(html, /<link rel="canonical" href="[^"]*">/,
    qa ? '' : `<link rel="canonical" href="${escapeHtml(url)}">`);
  html = replaceRequired(html, /<meta property="og:url" content="[^"]*">/,
    qa ? '' : `<meta property="og:url" content="${escapeHtml(url)}">`);
  const links = config.pages.slice(1).map((item) =>
    `<li><a href="${escapeHtml(item.path)}">${escapeHtml(item.name)}</a></li>`).join('');
  const fallback = `<app-root><main><h1>${escapeHtml(page.name)}</h1><p>${escapeHtml(page.description)}</p><nav aria-label="Score calculators"><ul>${links}</ul></nav></main></app-root>`;
  return replaceRequired(html, /<app-root><\/app-root>/, fallback);
}

export async function generateSeoFiles(output, qa) {
  const index = path.join(output, 'index.html');
  const template = await readFile(index, 'utf8');
  const home = config.pages.find((page) => page.path === '/games');
  if (!home) throw new Error('Missing public games page.');
  await writeFile(index, renderPage(template, home, qa));
  for (const page of config.pages) {
    const destination = path.join(output, `${page.path.slice(1)}.html`);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, renderPage(template, page, qa));
  }
  const robots = qa
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\nSitemap: ${config.origin}/sitemap.xml\n`;
  await writeFile(path.join(output, 'robots.txt'), robots);
  if (!qa) {
    const entries = config.pages.map((page) => `  <url><loc>${escapeHtml(config.origin + page.path)}</loc></url>`).join('\n');
    await writeFile(path.join(output, 'sitemap.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`);
  } else {
    await rm(path.join(output, 'sitemap.xml'), { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const mode = process.argv[2];
  if (mode !== 'production' && mode !== 'qa') throw new Error('Expected production or qa.');
  await generateSeoFiles('dist/game-record-hub/browser', mode === 'qa');
}
