import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { renderProduct } from '../scripts/prerender-component-products.mjs';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');
const template = await read('components/product.html');
const script = await read('assets/js/component-product-detail.js');
const origin = 'https://www.sslaserservice.com';
const product = { name: 'PM (1+1)x1 / 2 & 3', slug: 'pm-combiner', brochure_url: '/docs/parts.pdf' };
const hrefs = html => [...html.matchAll(/data-component-rfq href="([^"]+)"/g)].map(m => m[1].replaceAll('&amp;', '&'));
function assertForm(link, name) {
  const url = new URL(link, origin);
  assert.equal(url.origin + url.pathname + url.hash, origin + '/#contact');
  assert.equal(url.searchParams.get('inquiry_type'), 'components');
  assert.equal(url.searchParams.get('model'), name);
  assert.equal(url.searchParams.get('source_page'), '/components/product.html');
}
test('pre-rendered form links preserve the product and keep email, brochure and catalog actions', () => {
  const html = renderProduct(template, product, {}, 'sales@example.test');
  assert.equal(hrefs(html).length, 3);
  hrefs(html).forEach(link => assertForm(link, product.name));
  assert.match(html, /mailto:sales@example.test\?subject=/);
  assert.match(html, /href="\/docs\/parts.pdf"/);
  assert.match(html, /\/components\/#product-catalog/);
});

async function page({ search = '?slug=pm-combiner', rows = [product], snapshot = '', offline = false } = {}) {
  const nodes = new Map(), events = [], listeners = {};
  const node = key => {
    if (!nodes.has(key)) nodes.set(key, { innerHTML: '', classList: { toggle() {} }, setAttribute(k,v) { this[k] = v; } });
    return nodes.get(key);
  };
  const document = {
    body: { dataset: { prerenderedProduct: snapshot } },
    head: { querySelector: node },
    getElementById: node,
    querySelectorAll: selector => selector === 'a[data-component-rfq]' ? [node('footer')] : [],
    addEventListener(type, cb) { listeners[type] = cb; }
  };
  const window = {
    location: new URL('/components/product.html' + search, origin),
    CMS_CONFIG: { supabaseUrl: 'https://catalog.example.test', supabaseAnonKey: 'fixture' },
    skyfireTrackEvent: (...args) => events.push(args)
  };
  const fetch = async () => { if (offline) throw new Error('offline'); return { ok: true, json: async () => rows }; };
  vm.runInNewContext(script, { document, window, fetch, URL, URLSearchParams });
  await listeners.DOMContentLoaded();
  return { node, events, listeners, html: node('product-actions').innerHTML };
}

test('a live product renders the same links and only records a CTA, never a submission', async () => {
  const result = await page();
  assertForm(hrefs(result.html)[0], product.name);
  assertForm(result.node('footer').href, product.name);
  assert.match(result.html, /mailto:/);
  assert.equal(result.events.length, 0);
  result.listeners.click({ target: { closest: () => true } });
  assert.deepEqual(result.events.map(event => event[0]), ['rfq_cta_click']);
  assert.deepEqual(Object.keys(result.events[0][1]).sort(), ['form_name', 'inquiry_type']);
});

test('missing, ambiguous and unavailable components have a usable generic inquiry with no phantom model', async () => {
  for (const args of [{ rows: [] }, { search: '' }, { search: '?slug=one&slug=two' }, { offline: true }]) {
    const result = await page(args);
    assertForm(hrefs(result.html)[0], null);
    assert.match(result.html, /\/components\/#product-catalog/);
    assert.doesNotMatch(result.node('product-summary').textContent, /Loading/);
    assert.equal(result.node('meta[name="robots"]').content, 'noindex,follow');
  }
});

test('a temporary CMS failure preserves the verified build snapshot', async () => {
  const result = await page({ snapshot: product.slug, offline: true });
  assert.equal(result.html, '');
  assert.equal(result.node('footer').href, undefined);
});

const arrival = await read('assets/js/quote-arrival.js');
function arrive(hash, type, navigation = 'navigate', hidden = false) {
  let top = 11000, resize, timer;
  const listeners = new Map(), moves = [];
  const window = {
    addEventListener(event, fn) { listeners.set(event, fn); },
    removeEventListener(event) { listeners.delete(event); },
    scrollBy(opts) { moves.push(opts); top -= opts.top; },
    ResizeObserver: class { observe() {} disconnect() {} constructor(callback) { resize = callback; } }
  };
  const document = {
    hidden,
    addEventListener: window.addEventListener,
    removeEventListener: window.removeEventListener,
    querySelector: () => ({ getBoundingClientRect: () => ({ top }) })
  };
  vm.runInNewContext(arrival, {
    location: { hash, search: '?inquiry_type=' + type }, URLSearchParams,
    performance: { getEntriesByType: () => [{ type: navigation }] },
    window, innerHeight: 800, ResizeObserver: window.ResizeObserver,
    document,
    requestAnimationFrame(callback) { callback(); }, cancelAnimationFrame() {},
    setTimeout(fn) { timer = fn; return 1; },
    clearTimeout() { timer = undefined; }
  });
  return {
    moves, listeners,
    focus(selector) { document.activeElement = { closest: list => list.split(', ').includes(selector) }; },
    expire() { timer?.(); },
    visibility(value) { document.hidden = value; listeners.get('visibilitychange')?.(); },
    shift() { top -= 1300; resize(); }
  };
}

test('deep-linked quotes align on initial layout and late reflow, then yield to user input', () => {
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'input', 'hashchange', 'pagehide']) {
    const page = arrive('#contact', 'components');
    assert.equal(page.moves[0].top, 10830);
    page.shift();
    assert.equal(page.moves[1].top, -1300);
    page.listeners.get(event)();
    page.shift();
    assert.equal(page.moves.length, 2);
    assert.equal(page.listeners.size, 0);
  }
});
test('plain homepage, unrelated anchors and history navigation retain browser positioning', () => {
  for (const args of [['', 'components'], ['#contact', ''], ['#home', 'repair'], ['#contact', 'repair', 'back_forward']]) {
    assert.equal(arrive(...args).moves.length, 0);
  }
});

test('background quotes wait for a visible frame and stop after the visible grace period', () => {
  const page = arrive('#contact', 'repair', 'navigate', true);
  page.shift();
  page.expire();
  assert.equal(page.moves.length, 0);
  page.visibility(false);
  page.listeners.get('focusin')?.();
  assert.equal(page.moves[0].top, 9530);
  page.visibility(true);
  page.shift();
  page.expire();
  assert.equal(page.moves.length, 1);
  page.visibility(false);
  assert.equal(page.moves[1].top, -1300);
  page.listeners.get('focusin')?.();
  page.shift();
  assert.equal(page.moves[2].top, -1300);
  page.expire();
  page.shift();
  assert.equal(page.moves.length, 3);
  assert.equal(page.listeners.size, 0);
});

test('embedded verification and focused controls retain their position on late size changes', () => {
  for (const target of ['iframe', 'form', 'textarea', 'input', 'select']) {
    const page = arrive('#contact', 'components');
    page.focus(target);
    page.shift();
    assert.equal(page.moves.length, 1);
    assert.equal(page.listeners.size, 0);
  }
  const returning = arrive('#contact', 'repair', 'navigate', true);
  returning.focus('body');
  returning.visibility(false);
  assert.equal(returning.moves.length, 1);
});
