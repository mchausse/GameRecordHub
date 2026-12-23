import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { generateSeoFiles } from './generate-seo.mjs';

const config = JSON.parse(await readFile(new URL('../src/app/core/seo/pages.json', import.meta.url), 'utf8'));
const template = await readFile(new URL('../src/index.html', import.meta.url), 'utf8');

for (const qa of [false, true]) {
  test(`generates ${qa ? 'non-indexable QA' : 'indexable production'} pages`, async () => {
    const output = await mkdtemp(path.join(os.tmpdir(), 'gamerecordhub-seo-'));
    try {
      await writeFile(path.join(output, 'index.html'), template);
      if (qa) await writeFile(path.join(output, 'sitemap.xml'), 'stale');
      await generateSeoFiles(output, qa);
      const robots = await readFile(path.join(output, 'robots.txt'), 'utf8');
      assert.match(robots, qa ? /Disallow: \// : /Sitemap: https:\/\/gamerecordhub\.party\/sitemap\.xml/);
      if (qa) await assert.rejects(readFile(path.join(output, 'sitemap.xml')));
      else {
        const sitemap = await readFile(path.join(output, 'sitemap.xml'), 'utf8');
        assert.equal((sitemap.match(/<loc>/g) ?? []).length, config.pages.length);
        for (const page of config.pages) assert.ok(sitemap.includes(config.origin + page.path));
        assert.doesNotMatch(sitemap, /history|leaderboards|login|admin|players/);
      }
      for (const page of config.pages) {
        const html = await readFile(path.join(output, `${page.path.slice(1)}.html`), 'utf8');
        assert.ok(html.includes(`<title>${page.title.replaceAll('&', '&amp;')}</title>`));
        assert.ok(html.includes(`<h1>${page.name.replaceAll('&', '&amp;')}</h1>`));
        assert.match(html, qa ? /name="robots" content="noindex, nofollow"/ : /name="robots" content="index, follow"/);
        if (qa) {
          assert.doesNotMatch(html, /rel="canonical"/);
          assert.doesNotMatch(html, /property="og:url"/);
          assert.doesNotMatch(html, /application\/ld\+json/);
        } else {
          assert.ok(html.includes(`<link rel="canonical" href="${config.origin + page.path}">`));
          assert.ok(html.includes(`<meta property="og:url" content="${config.origin + page.path}">`));
          const data = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(html)[1]);
          if (page.path === '/games') {
            assert.equal(data['@type'], 'WebSite');
            assert.equal(data.url, config.origin + page.path);
          } else {
            assert.equal(data['@type'], 'BreadcrumbList');
            assert.equal(data.itemListElement[1].name, page.name);
            assert.equal(data.itemListElement[1].item, config.origin + page.path);
          }
        }
        assert.ok(html.includes(`<meta property="og:image" content="${config.origin}/social-card.png">`));
        assert.ok(html.includes('<base href="/">'));
        assert.ok(html.includes('<a href="/games/lost-cities">'));
        assert.match(html, /<style>[\s\S]*\.seo-fallback\{/);
        assert.match(html, /<main class="seo-fallback">/);
      }
      const index = await readFile(path.join(output, 'index.html'), 'utf8');
      assert.match(index, /<h1>Board game score calculators<\/h1>/);
    } finally {
      await rm(output, { recursive: true, force: true });
    }
  });
}
