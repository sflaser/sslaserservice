import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const origin = 'https://www.sslaserservice.com';

for (const lang of ['en', 'es']) {
  const spanish = lang === 'es';
  const base = spanish ? '/es/' : '/';
  const path = base + 'laser-repair/';
  const hub = read(path.slice(1) + 'index.html');
  const links = [...hub.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>/gi)];
  const inquiries = links.filter(a => a[1].includes('#contact'));

  test(lang + ' repair hub opens the localized repair form with its own source, without a guessed model', () => {
    assert.equal(inquiries.length, 4, 'navigation, hero, final action, footer');
    for (const [tag, href] of inquiries) {
      assert.match(tag, /data-repair-inquiry/);
      const dest = new URL(href.replaceAll('&amp;', '&'), origin);
      assert.equal(dest.origin, origin);
      assert.equal(dest.pathname, spanish ? '/es' : '/');
      assert.equal(dest.hash, '#contact');
      assert.deepEqual([...dest.searchParams], [['inquiry_type', 'repair'], ['source_page', path]]);
    }
    assert.ok(links.some(a => a[1] === '#applications-directory'));
    assert.ok(hub.includes('id="applications-directory"'));
    const sections = new Set(links.filter(a => a[1].startsWith(path) && a[1] !== path).map(a => a[1]));
    assert.equal(sections.size, 5);
    for (const section of sections) {
      assert.ok(read(section.slice(1) + 'index.html').includes('<html lang="' + lang), section);
    }
  });

  test(lang + ' repair hub uses the same language and URL in search, sharing and service data', () => {
    const canonical = origin + path;
    const graph = JSON.parse(hub.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1])['@graph'];
    const [web, crumbs, service] = graph;
    const title = hub.match(/<title>(.*?)<\/title>/)[1];
    assert.ok(title.endsWith(' | skyfirelaser'));
    assert.ok(hub.includes('rel="canonical" href="' + canonical + '"'));
    assert.ok(hub.includes('property="og:url" content="' + canonical + '"'));
    assert.ok(hub.includes('hreflang="' + lang + '" href="' + canonical + '"'));
    assert.ok(web.inLanguage.startsWith(lang));
    assert.equal(web.name, title);
    assert.equal(web.url, canonical);
    assert.equal(service.url, canonical);
    assert.equal(service.provider.name, 'skyfirelaser');
    assert.equal(crumbs.itemListElement[0].item, origin + base);
    assert.equal(crumbs.itemListElement[1].item, canonical);
    assert.equal(service.description, web.description);
    assert.ok(hub.includes('name="description" content="' + web.description + '"'));
    assert.match(hub, /\.mobile-menu-btn\s*\{\s*flex-direction:\s*column;/);
    assert.match(hub, /aria-controls="page-nav"/);
    assert.ok(hub.includes('id="page-nav"'));
    assert.doesNotMatch(hub, /SS Laser Service|Secciones publicadas|LOGO长方形/);
  });

  test(lang + ' repair clicks use only the existing non-conversion event and do not submit', () => {
    const script = hub.match(/<script>\s*([^]*?)<\/script>/)[1];
    const events = [];
    const listeners = [];
    const document = {
      querySelectorAll(selector) {
        assert.equal(selector, 'a[data-repair-inquiry]');
        return inquiries.map(() => ({ addEventListener(event, cb) {
          assert.equal(event, 'click');
          listeners.push(cb);
        }}));
      },
      querySelector: () => null
    };
    const window = { skyfireTrackEvent: (...args) => events.push(args) };
    runInNewContext(script, { document, window });
    assert.equal(events.length, 0);
    assert.equal(listeners.length, 4);
    for (const click of listeners) click();
    assert.deepEqual(JSON.parse(JSON.stringify(events)), Array(4).fill([
      'rfq_cta_click', { inquiry_type: 'repair', market: 'Global', form_name: 'rfq' }
    ]));
    delete window.skyfireTrackEvent;
    assert.doesNotThrow(() => listeners[0]());
  });
}
