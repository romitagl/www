const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');

function preview(query = '') {
  const { window } = new JSDOM(fs.readFileSync('vespa50L.html', 'utf8'), {
    url: 'https://romitagl.com/vespa50L.html' + query, runScripts: 'outside-only',
  });
  const doc = window.document;
  const dialog = doc.querySelector('dialog');
  dialog.showModal ||= () => { dialog.open = true; };
  window.matchMedia = () => ({ addEventListener() {} });
  window.eval(fs.readFileSync('assets/js/giallo68.js', 'utf8'));
  return { window, doc, find: selector => doc.querySelector(selector) };
}

test('Giallo ’68 keeps the contact channels, language, section and chosen setting in sync', () => {
  const { window, doc, find } = preview('#ambientazioni');
  assert.equal(find('form'), null);
  assert.equal(doc.querySelectorAll('#contatti a').length, 2);
  assert.equal(find('a[href^="mailto:"]').href, 'mailto:romitagl@gmail.com');
  const wa = () => new URL(find('#whatsapp').href);
  assert.equal(wa().origin + wa().pathname, 'https://wa.me/393202237462');
  const message = "Buongiorno, sono interessato alla Vespa Giallo ’68 per un'esposizione statica e desidererei ricevere maggiori informazioni.";
  assert.equal(wa().searchParams.get('text'), message);
  find('.choices a:nth-child(2)').click();
  find('a[lang=en]').click();
  assert.equal(doc.documentElement.lang, 'en');
  assert.equal(window.location.search, '?lang=en');
  assert.equal(window.location.hash, '#ambientazioni');
  assert.match(find('#stage img').alt, /seaside grand hotel/);
  assert.match(wa().searchParams.get('text'), /static display/);
  assert.match(find('h1').textContent, /Turns heads/);
  find('a[lang=it]').click();
  assert.match(find('#stage img').alt, /grand hotel sul mare/);
  assert.equal(wa().searchParams.get('text'), message);
  window.close();
});

test('Studio gallery and commercial settings have independent keyboard and swipe navigation', () => {
  const { window, doc, find } = preview('?lang=en');
  assert.equal(doc.documentElement.lang, 'en');
  assert.equal(doc.querySelectorAll('[data-photo]').length, 5);
  assert.equal(doc.querySelectorAll('[data-photo][href*="/atelier/"] img[src*="/atelier/"]').length, 5);
  assert.equal(find('.detail').href, find('#faro').href);
  assert.match(find('.gallery-heading').textContent, /created with AI/);
  assert.equal(doc.querySelectorAll('.choices a').length, 5);
  const slot = find('.mediaslot');
  const swipe = (type, x) => {
    const event = new window.Event(type);
    const points = [{ clientX: x, clientY: 100 }];
    Object.assign(event, { touches: points, changedTouches: points });
    slot.dispatchEvent(event);
  };
  find('[data-photo]').click();
  assert.match(find('dialog img').src, /tre-quarti.webp$/);
  swipe('touchstart', 220);
  swipe('touchend', 90);
  assert.match(find('dialog img').src, /profilo.webp$/);
  find('dialog').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft' }));
  assert.match(find('dialog img').src, /tre-quarti.webp$/);
  find('dialog').open = false;
  find('#stage').click();
  find('.previous').click();
  assert.match(find('dialog img').src, /campagna.webp$/);
  assert.match(find('#caption').textContent, /AI illustration/);
  assert.equal(find('#stage img').src, find('dialog img').src);
  window.close();
});

test('Giallo ’68 has a canonical sitemap entry, metadata and local assets', () => {
  const { window, doc, find } = preview();
  const url = 'https://romitagl.com/vespa50L.html';
  assert.equal(find('link[rel="canonical"]').href, url);
  assert.equal(find('meta[property="og:url"]').content, url);
  assert.ok(fs.readFileSync('public/sitemap.xml', 'utf8').includes('<loc>' + url + '</loc>'));
  const asset = new URL(find('meta[property="og:image"]').content);
  assert.ok(fs.existsSync(asset.pathname.slice(1)));
  assert.equal(find('.hero img').getAttribute('fetchpriority'), 'high');
  assert.equal(doc.querySelectorAll('h1').length, 1);
  assert.equal(doc.querySelectorAll('img:not([alt])').length, 0);
  assert.equal(find('video, [data-video], a[href$=".mp4"]'), null);
  assert.equal(find('.actions').children.length, 1);
  assert.equal(find('.actions a').hash, '#contatti');
  assert.equal(find('#menu').getAttribute('aria-expanded'), 'false');
  find('#menu').click();
  assert.equal(doc.activeElement, find('#sections a'));
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(doc.activeElement, find('#menu'));
  window.close();
});
