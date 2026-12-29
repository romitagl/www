const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');

const splitterUrl = 'https://web-tools.romitagl.com/pdf-splitter/';

function page(filename) {
  const dom = new JSDOM(fs.readFileSync(filename, 'utf8'), {
    url: `https://romitagl.com/${filename}`, runScripts: 'outside-only', pretendToBeVisual: true,
  });
  const win = dom.window;
  win.matchMedia = () => ({ addEventListener() {}, removeEventListener() {}, matches: false });
  win.HTMLElement.prototype.scrollIntoView = function () {};
  return win;
}
function components(win) {
  const add = win.document.addEventListener.bind(win.document);
  win.document.addEventListener = (event, callback, ...args) => event === 'DOMContentLoaded' ? callback() : add(event, callback, ...args);
  win.eval(fs.readFileSync('components.js', 'utf8'));
  win.document.addEventListener = add;
}
test('all Studio interiors have the same menu, directory, skip link and keyboard navigation', () => {
  const labs = ['programming.html', 'matrix-lab.html'];
  for (const filename of ['about.html', 'privacy.html', 'wiki.html', 'fitness.html', 'fiat500l-wiki.html', 'fiat500l-wiki-it.html', ...labs]) {
    const win = page(filename);
    components(win);
    const nav = win.document.querySelector('.site-nav');
    assert.ok(nav, filename);
    assert.ok(win.document.querySelector(win.document.querySelector('.studio-skip').hash));
    assert.equal(win.document.querySelector('link[rel=stylesheet]').getAttribute('href'), 'css/studio.css');
    assert.equal(win.document.querySelectorAll('.site-nav').length, 1);
    assert.equal(nav.querySelector('.brand').textContent, 'Gian Luigi Romita');
    assert.equal(nav.querySelectorAll('summary').length, 4);
    assert.equal(nav.querySelector('details[open]'), null);
    assert.ok(nav.querySelector(`.site-nav-dropdown a[href="${splitterUrl}"]`), `${filename} splitter menu link`);
    assert.ok(win.document.querySelector(`.site-footer a[href="${splitterUrl}"]`), `${filename} splitter footer link`);
    if (!labs.includes(filename)) assert.equal(nav.querySelector('[aria-current="page"]').getAttribute('href'), filename);
    const menu = nav.querySelector('.mobile-menu-btn');
    menu.click();
    assert.equal(menu.getAttribute('aria-expanded'), 'true');
    const first = nav.querySelector('summary');
    assert.equal(win.document.activeElement, first);
    first.click();
    assert.ok(first.parentElement.open);
    nav.querySelector('.site-nav-dropdown a').focus();
    win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.equal(first.parentElement.open, false);
    assert.equal(win.document.activeElement, first);
    win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.equal(menu.getAttribute('aria-expanded'), 'false');
    assert.equal(win.document.activeElement, menu);
    menu.click();
    first.click();
    win.document.querySelector('.site-footer a').focus();
    assert.equal(first.parentElement.open, false);
    assert.equal(nav.querySelector('.nav-links').classList.contains('active'), false);
    win.close();
  }
});
test('active menu selection follows deep links on the Wiki and Rider Fit', () => {
  for (const [filename, hash] of [['fitness.html', '#library'], ['wiki.html', '#motors']]) {
    const win = page(filename);
    components(win);
    for (const fragment of [hash, '#other-section']) {
      win.history.replaceState(null, '', fragment);
      win.dispatchEvent(new win.HashChangeEvent('hashchange'));
      const current = win.document.querySelectorAll('.site-nav [aria-current="page"]');
      assert.equal(current.length, 1);
      assert.equal(current[0].getAttribute('href'), filename + (fragment === hash ? hash : ''));
    }
    win.close();
  }
});
test('Studio has static navigation, project destinations and a keyboard-accessible mobile menu', () => {
  const win = page('index.html');
  const doc = win.document;
  assert.equal(doc.querySelectorAll('h1').length, 1);
  assert.equal(doc.querySelector('h1').textContent, 'Useful tools. Endless curiosity.');
  assert.equal(doc.querySelector('link[rel="canonical"]').href, 'https://romitagl.com/');
  assert.equal(doc.querySelector('.hero img').getAttribute('fetchpriority'), 'high');
  assert.deepEqual([...doc.querySelectorAll('#sections a')].map(link => link.getAttribute('href')),
    ['#digital-services', '#projects', '#knowledge-base', 'about.html']);
  for (const link of doc.querySelectorAll('a[href^="#"]')) assert.ok(doc.querySelector(link.hash), link.hash);
  assert.deepEqual([...doc.querySelectorAll('#projects a')].map(link => link.getAttribute('href')),
    ['vespa50L.html?lang=en', 'fiat500L.html', 'fitness.html', 'https://web-games.romitagl.com/word-association-challenge/']);
  assert.ok(doc.querySelector('footer a[href="https://web-tools.romitagl.com/pdf-merger/"]'));
  assert.ok(doc.querySelector('footer a[href="privacy.html"]'));
  const menu = doc.getElementById('menu');
  assert.ok(menu.hidden);
  win.eval(fs.readFileSync('assets/js/home-layout.js', 'utf8'));
  assert.equal(menu.hidden, false);
  menu.click();
  assert.equal(menu.getAttribute('aria-expanded'), 'true');
  assert.equal(doc.activeElement, doc.querySelector('#sections a'));
  doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(menu.getAttribute('aria-expanded'), 'false');
  assert.equal(doc.activeElement, menu);
  menu.click();
  doc.getElementById('tool-search').focus();
  assert.equal(menu.getAttribute('aria-expanded'), 'false');
  win.close();
});
test('home search, categories, layout and reset work together', () => {
  const win = page('index.html');
  const cards = [...win.document.querySelectorAll('.tool')];
  const schema = JSON.parse(win.document.querySelector('script[type="application/ld+json"]').textContent);
  assert.deepEqual(cards.map(card => [card.href, card.querySelector('h3').textContent]),
    schema.hasPart.map(tool => [tool.url, tool.name]));
  const visible = () => cards.filter(item => !item.hidden);
  assert.equal(visible().length, schema.hasPart.length);
  assert.equal(win.document.getElementById('result-count').textContent, `${cards.length} free browser tools`);
  win.eval(fs.readFileSync('assets/js/home.js', 'utf8'));
  win.eval(fs.readFileSync('assets/js/home-layout.js', 'utf8'));
  win.document.querySelector('[data-filter="Documents"]').click();
  assert.deepEqual(visible(), cards.filter(card => card.dataset.category === 'Documents'));
  assert.ok(visible().some(card => card.href === splitterUrl));
  const search = win.document.getElementById('tool-search');
  search.value = 'splitter'; search.dispatchEvent(new win.Event('input'));
  assert.deepEqual(visible().map(card => card.href), [splitterUrl]);
  const list = win.document.querySelector('[data-view="list"]');
  const grid = win.document.querySelector('[data-view="grid"]');
  list.click();
  assert.equal(list.getAttribute('aria-pressed'), 'true');
  assert.equal(grid.getAttribute('aria-pressed'), 'false');
  assert.ok(win.document.querySelector('.tools.list'));
  assert.deepEqual(visible().map(card => card.href), [splitterUrl]);
  grid.click();
  assert.equal(grid.getAttribute('aria-pressed'), 'true');
  assert.equal(win.document.querySelector('.tools.list'), null);
  search.value = 'gif'; search.dispatchEvent(new win.Event('input'));
  assert.equal(visible().length, 0);
  assert.equal(win.document.getElementById('empty').hidden, false);
  win.document.querySelector('[data-filter="All"]').click();
  assert.equal(visible().length, 1);
  win.document.querySelector('[data-filter="Documents"]').click();
  win.document.getElementById('reset').click();
  assert.equal(search.value, '');
  assert.equal(win.document.activeElement, search);
  assert.equal(win.document.getElementById('empty').hidden, true);
  assert.equal(win.document.querySelector('[data-filter="All"]').getAttribute('aria-pressed'), 'true');
  assert.equal(visible().length, schema.hasPart.length);
  win.close();
});
test('both guide URLs preserve 114 sections, search, print and bilingual navigation', async () => {
  for (const filename of ['fiat500l-wiki.html', 'fiat500l-wiki-it.html']) {
    const win = page(filename);
    components(win);
    win.eval(fs.readFileSync('assets/js/fiat500l-guide.js', 'utf8'));
    const cards = [...win.document.querySelectorAll('.guide-card')];
    assert.equal(cards.length, 114);
    const search = win.document.getElementById('guide-search');
    search.value = 'thisdoesnotexist'; search.dispatchEvent(new win.Event('input'));
    assert.equal(cards.filter(card => !card.hidden).length, 0);
    win.document.getElementById('clear-search').click();
    assert.equal(cards.filter(card => !card.hidden).length, 114);
    win.document.querySelector('[data-language-choice="it"]').click();
    await Promise.resolve();
    assert.equal(win.document.documentElement.lang, 'it');
    assert.equal(win.document.querySelector('.site-nav [aria-current="page"]').getAttribute('href'), 'fiat500l-wiki-it.html');
    assert.equal(win.document.querySelector('.site-nav').getAttribute('aria-label'), 'Navigazione principale');
    assert.ok([...win.document.querySelectorAll('.site-nav [data-ui-language="it"]')].every(item => !item.hidden));
    assert.equal(win.document.querySelector(`.site-nav a[href="${splitterUrl}"] [data-ui-language="it"]`).textContent, 'Dividi PDF');
    win.document.getElementById('expand-all').click();
    assert.ok(cards.every(card => card.open));
    win.document.getElementById('collapse-all').click();
    assert.ok(cards.every(card => !card.open));
    cards[2].open = true;
    win.dispatchEvent(new win.Event('beforeprint'));
    assert.ok(cards.every(card => card.open));
    win.dispatchEvent(new win.Event('afterprint'));
    assert.deepEqual(cards.filter(card => card.open), [cards[2]]);
    win.document.querySelector('[data-language-choice="en"]').click();
    await Promise.resolve();
    assert.equal(win.document.querySelector('.site-nav [aria-current="page"]').getAttribute('href'), 'fiat500l-wiki.html');
    win.close();
  }
});
test('protected FIAT experience remains byte-for-byte original and independent of the shared theme', () => {
  const { createHash } = require('node:crypto');
  const bytes = fs.readFileSync('fiat500L.html');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), '9091a32fbe1acae0a4d023d6e479d14a49104318e8c0d7f708b89dc1736b2cd4');
  assert.doesNotMatch(bytes.toString(), /css\/studio\.css|src="components\.js"/);
});
