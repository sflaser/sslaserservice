import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const html = read('laser-support/es/index.html');
const root = 'https://www.sslaserservice.com/es/';

test('Spanish service, resource and platform links stay in Spanish', () => {
  const links = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(m => m[1]);
  assert.ok(links.includes('/eng'), 'intentional English language switch');
  const paths = links.filter(href => /^(\/|https:\/\/www\.sslaserservice\.com\/)/.test(href) && href !== '/eng');
  for (const p of ['/es/resources', '/es/laser-repair/', '/es/manufacturing/', '/es/components/', '/es/laser-repair/lidar-systems/']) assert.ok(paths.includes(p),p);
  for (const p of new Set(paths)) {
    assert.ok(p.startsWith('/es/'), p);
    if (p === '/es/') continue;
    const target = p.endsWith('/') ? p + 'index.html' : p + '.html';
    assert.match(read(target.slice(1)), /<html\b[^>]*lang="es"/i, target);
  }
});

test('Spanish canonical matches the sitemap, navigation and structured data', () => {
  assert.ok(read('sitemap-es.xml').includes('<loc>' + root + '</loc>'));
  for (const rel of ['rel="canonical"', 'hreflang="es"']) assert.ok(html.includes(rel + ' href="' + root + '"'));
  assert.ok(html.includes('property="og:url" content="' + root + '"'));
  const page = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'][0];
  assert.equal(page.url, root);
  assert.equal(page.description, html.match(/<meta name="description" content="([^"]+)"/)[1]);
  assert.doesNotMatch(html, /Sky Fire Laser|SS Laser Service|Una landing page/);
});

test('incoming model requests and on-page requests reach the same Spanish form', () => {
  const dest = read('es/laser-repair/scientific-research/verdi-v18/index.html').match(/href="([^"]+inquiry_type=repair[^"]*#contact)"/)[1];
  const url = new URL(dest.replaceAll('&amp;', '&'), root);
  assert.equal(url.pathname, '/es');
  assert.equal(url.searchParams.get('model'), 'Verdi V18');
  assert.equal(url.searchParams.get('brand'), 'Coherent');
  assert.equal(html.match(/id="contact"/g)?.length, 1);
  const section = html.match(/<section id="rfq"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.match(section, /<article id="contact"[^>]*>[\s\S]*<form class="rfq-form"[^>]*action="\/es\/thanks.html"[\s\S]*<label for="rfq-inquiry-type">[\s\S]*<option value="repair">/);
  assert.match(html, /src="\/assets\/js\/rfq.js[^"]*"[\s\S]+src="\/assets\/js\/quote-arrival.js/);
  assert.ok(read('assets/js/quote-arrival.js').includes('#contact label[for="rfq-inquiry-type"]'));
});
