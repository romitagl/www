(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  const languages = $('.languages');
  const menu = $('#menu');
  const nav = $('#sections');
  const choices = all('.choices a');
  const photos = all('[data-photo]');
  const stage = $('#stage');
  const dialog = $('#viewer');
  const slot = $('.mediaslot');
  const caption = $('#caption');
  const contact = $('#whatsapp');
  const description = $('meta[name=description]');
  const originalMessage = contact.href;
  const originalDescription = description.content;
  const translations = all('[data-en], [data-alt], [data-label]').map(el => {
    const attr = el.hasAttribute('data-alt') ? 'alt' : el.hasAttribute('data-label') ? 'aria-label' : null;
    return {
      el, attr, it: attr ? el.getAttribute(attr) : el.textContent,
      en: el.dataset.en || el.dataset.alt || el.dataset.label
    };
  });
  let active = 0;
  let group;
  let index;

  function selectScene(next) {
    active = (next + choices.length) % choices.length;
    const link = choices[active];
    choices.forEach(item => item.setAttribute('aria-pressed', String(item === link)));
    stage.href = link.href;
    const photo = stage.querySelector('img');
    if (photo.src !== link.href) photo.src = link.href;
    photo.alt = root.lang === 'en' ? link.dataset.enAlt : link.dataset.itAlt;
  }

  function localize() {
    const en = new URLSearchParams(location.search).get('lang') === 'en';
    root.lang = en ? 'en' : 'it';
    translations.forEach(item => {
      const text = item[root.lang];
      if (item.attr) item.el.setAttribute(item.attr, text);
      else item.el.textContent = text;
    });
    description.content = en
      ? 'An original 1968 Piaggio Vespa 50 L, fully restored and available for static displays in boutiques, grand hotels and design showrooms in northern Italy.'
      : originalDescription;
    contact.href = en
      ? 'https://wa.me/393202237462?text=' + encodeURIComponent('Hello, I’m interested in the Giallo ’68 Vespa for a static display and would like some more information.')
      : originalMessage;
    languages.querySelectorAll('a').forEach(item => {
      if (item.lang === root.lang) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
    selectScene(active);
  }

  function toggleMenu(open) {
    nav.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
    if (open) nav.querySelector('a').focus({ preventScroll: true });
  }
  menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.masthead')) toggleMenu(false);
  });
  window.matchMedia('(min-width: 881px)').addEventListener('change', () => toggleMenu(false));

  languages.querySelectorAll('a').forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (link.lang === root.lang) return;
    const url = new URL(location.href);
    url.searchParams.set('lang', link.lang);
    if (location.protocol === 'file:') {
      location.assign(url);
      return;
    }
    history.pushState(null, '', url);
    localize();
  }));
  window.addEventListener('popstate', () => {
    const lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'it';
    if (lang !== root.lang) localize();
  });

  // Plain image links remain available if scripting or native dialogs are unavailable.
  choices.forEach((link, i) => {
    link.setAttribute('role', 'button');
    link.setAttribute('aria-controls', 'stage');
    link.addEventListener('click', event => {
      event.preventDefault();
      selectScene(i);
      if (event.detail && window.matchMedia('(max-width: 760px)').matches
        && stage.getBoundingClientRect().top < $('.masthead').offsetHeight) {
        stage.scrollIntoView({ block: 'start' });
      }
    });
    link.addEventListener('keydown', event => {
      if (event.key === ' ') {
        event.preventDefault();
        selectScene(i);
      }
    });
  });
  function onSwipe(element, callback) {
    let start;
    element.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    element.addEventListener('touchend', event => {
      if (!start) return;
      const end = event.changedTouches[0];
      const dx = start.clientX - end.clientX;
      const dy = start.clientY - end.clientY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) callback(dx > 0 ? 1 : -1);
      start = null;
    }, { passive: true });
  }
  onSwipe(stage, step => selectScene(active + step));

  function renderMedia() {
    const en = root.lang === 'en';
    const item = group[index];
    const image = document.createElement('img');
    const scene = group === choices;
    image.src = item.href;
    image.alt = scene ? (en ? item.dataset.enAlt : item.dataset.itAlt) : item.querySelector('img').alt;
    slot.replaceChildren(image);
    const label = scene
      ? item.querySelector('strong').textContent + (en ? ' · AI illustration' : ' · Ambientazione illustrativa IA')
      : image.alt + (en ? ' · AI-assisted edit' : ' · Rielaborazione con IA');
    caption.textContent = (index + 1) + ' / ' + group.length + '　' + label;
    $('.previous').hidden = $('.next').hidden = group.length < 2;
  }
  function move(step) {
    if (group.length < 2) return;
    index = (index + step + group.length) % group.length;
    if (group === choices) selectScene(index);
    renderMedia();
  }
  if (typeof dialog.showModal === 'function') {
    all('[data-photo], [data-open], #stage').forEach(link => {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        group = link === stage ? choices : photos;
        index = link === stage ? active : group.indexOf(link.dataset.open ? document.getElementById(link.dataset.open) : link);
        dialog.showModal();
        renderMedia();
      });
    });
    $('.dismiss').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => slot.replaceChildren());
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') move(-1);
      if (event.key === 'ArrowRight') move(1);
    });
    $('.previous').addEventListener('click', () => move(-1));
    $('.next').addEventListener('click', () => move(1));
    onSwipe(slot, move);
  }
  localize();
  root.classList.add('enhanced');
  languages.hidden = menu.hidden = false;
})();
