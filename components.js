(() => {
  const tools = [
      // BEGIN GENERATED TOOL LINKS
      ["PDF & Image Merger", "https://web-tools.romitagl.com/pdf-merger/"],
      ["PDF Splitter", "https://web-tools.romitagl.com/pdf-splitter/"],
      ["PDF Compressor", "https://web-tools.romitagl.com/pdf-compressor/"],
      ["Animated GIF Maker", "https://web-tools.romitagl.com/gif-maker/"],
      ["Video Speed Controller", "https://web-tools.romitagl.com/video-speed-controller/"],
      ["QR Code Generator & Scanner", "https://web-tools.romitagl.com/qr-code-tool/"],
      ["Code Formatter", "https://web-tools.romitagl.com/code-formatter/"],
      ["Base64 Encoder/Decoder", "https://web-tools.romitagl.com/base64-encoder-decoder/"],
      ["CIDR Subnet Calculator", "https://web-tools.romitagl.com/cidr-calculator/"],
      ["Website Scraper · Beta", "https://web-tools.romitagl.com/website-scraper/"],
      // END GENERATED TOOL LINKS
  ];
  const fitness = [
    ['Rider Fit', 'fitness.html'],
    ['Workout circuits', 'fitness.html#circuits'],
    ['Exercise library', 'fitness.html#library'],
    ['My progress', 'fitness.html#progress'],
  ];
  const guides = [
    ['Knowledge Wiki', 'wiki.html'],
    ['Fiat 500 L guide · EN', 'fiat500l-wiki.html'],
    ['Guida Fiat 500 L · IT', 'fiat500l-wiki-it.html'],
  ];
  const about = [
    ['About & contact', 'about.html'],
    ['GitHub', 'https://github.com/romitagl'],
    ['Support the projects', 'https://github.com/sponsors/romitagl'],
  ];
  const browseTools = ['Browse all tools', 'index.html#digital-services'];
  const privacy = ['Privacy', 'privacy.html'];
  const groups = [
    ['Web tools', [browseTools, ...tools, ['Web Tools homepage', 'https://web-tools.romitagl.com/']]],
    ['Side projects', [
      ['All side projects', 'index.html#projects'],
      ['Giallo ’68 · Vespa 50 L', 'vespa50L.html?lang=en'],
      ['FIAT 500 Experience', 'fiat500L.html'],
      ['Word Association Challenge', 'https://web-games.romitagl.com/word-association-challenge/'],
      ...fitness,
    ]],
    ['Wiki & guides', [...guides, ['Workshop notes', 'wiki.html#motors'], ['Resources', 'wiki.html#resources'], ['Quotes', 'wiki.html#wisdom']]],
    ['About me', [...about, privacy]],
  ];
  const directory = [
    ['Web tools', [...tools.slice(0, 2), browseTools]],
    ['Rider Fit', fitness],
    ['Wiki & guides', guides],
    ['More', about],
  ];
  const italian = {
    'Web tools': 'Strumenti web', 'Browse all tools': 'Tutti gli strumenti', 'Web Tools homepage': 'Pagina degli strumenti',
    'Side projects': 'Progetti', 'All side projects': 'Tutti i progetti',
    'Wiki & guides': 'Wiki e guide', 'Workshop notes': 'Appunti di officina', 'Resources': 'Risorse', 'Quotes': 'Citazioni',
    'About me': 'Chi sono', 'About & contact': 'Chi sono e contatti', 'Support the projects': 'Sostieni i progetti',
    'More': 'Altro', 'Includes AI-generated imagery': 'Include immagini generate con IA',
    'Alessandria, Italy': 'Alessandria, Italia', 'Main navigation': 'Navigazione principale', 'Site directory': 'Mappa del sito',
    'Workout circuits': 'Circuiti di allenamento', 'Exercise library': 'Esercizi', 'My progress': 'I miei progressi',
    'PDF & Image Merger': 'Unisci PDF e immagini', 'PDF Splitter': 'Dividi PDF', 'PDF Compressor': 'Comprimi PDF',
    'Animated GIF Maker': 'Crea GIF animate', 'Video Speed Controller': 'Velocità video',
    'QR Code Generator & Scanner': 'Genera e leggi codici QR', 'Code Formatter': 'Formatta codice',
    'Base64 Encoder/Decoder': 'Codifica e decodifica Base64', 'CIDR Subnet Calculator': 'Calcolatore CIDR',
    'Website Scraper · Beta': 'Archivia siti · Beta', 'Word Association Challenge': 'Associazioni di parole',
    'FIAT 500 Experience': 'Esperienza FIAT 500', 'Knowledge Wiki': 'Wiki delle conoscenze',
  };

  function escapeHtml(text) {
    return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const bilingual = location.pathname.includes('fiat500l-wiki');
    const language = document.documentElement?.dataset.uiLanguage || 'en';
    // The guide switches both its article and the surrounding UI in place.
    function copy(text) {
      if (!bilingual || !italian[text]) return escapeHtml(text);
      return ['en', 'it'].map(lang =>
        `<span class="ui-copy" data-ui-language="${lang}" lang="${lang}"${lang === language ? '' : ' hidden'}>${escapeHtml(lang === 'it' ? italian[text] : text)}</span>`
      ).join('');
    }
    function label(text) {
      return `aria-label="${language === 'it' ? italian[text] : text}" data-aria-label-en="${text}" data-aria-label-it="${italian[text]}"`;
    }
    const link = ([text, href]) => `<a href="${escapeHtml(href)}">${copy(text)}</a>`;
    const brand = '<a class="brand" href="index.html">Gian Luigi <em>Romita</em></a>';
    const navigation = `
      <nav class="wrap bar site-nav" ${label('Main navigation')}>
        ${brand}
        <button id="menu" class="mobile-menu-btn" type="button" aria-label="Menu" aria-controls="site-nav-links" aria-expanded="false">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 8h20M2 16h20"/><path d="M5 5l14 14m0-14L5 19"/></svg>
        </button>
        <div class="nav-links" id="site-nav-links">
          ${groups.map(([title, items]) => `
            <details name="site-section">
              <summary>${copy(title)}</summary>
              <div class="site-nav-dropdown">${items.map(link).join('')}</div>
            </details>`).join('')}
        </div>
        <a class="github" aria-label="GitHub" href="https://github.com/romitagl">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path stroke="none" d="M12 .7a11.6 11.6 0 0 0-3.66 22.6c.58.1.79-.25.79-.56v-2.17c-3.23.7-3.91-1.36-3.91-1.36-.53-1.35-1.3-1.7-1.3-1.7-1.05-.73.08-.71.08-.71 1.16.08 1.78 1.19 1.78 1.19 1.03 1.78 2.71 1.26 3.37.97.1-.75.4-1.26.74-1.55-2.58-.3-5.29-1.29-5.29-5.74 0-1.27.45-2.31 1.19-3.12-.12-.29-.52-1.47.11-3.07 0 0 .98-.31 3.2 1.19a10.94 10.94 0 0 1 5.8 0c2.22-1.5 3.2-1.19 3.2-1.19.63 1.6.23 2.78.11 3.07.74.81 1.19 1.85 1.19 3.12 0 4.46-2.72 5.44-5.31 5.73.42.36.79 1.07.79 2.16v3.18c0 .31.21.67.8.56A11.6 11.6 0 0 0 12 .7Z"/></svg>
        <span>GitHub</span>
      </a>
      </nav>`;
    const footer = `
      <footer class="site-footer">
        <div class="wrap">
          <div class="colophon">
            ${brand}
            <span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></svg>${copy('Alessandria, Italy')}</span>
          </div>
          <nav class="links" ${label('Site directory')}>
            ${directory.map(([title, items]) => `<div><h3>${copy(title)}</h3>${items.map(link).join('')}</div>`).join('')}
          </nav>
          <div class="legal">
            <span>© romitagl.com</span>
            <span>${copy('Includes AI-generated imagery')}</span>
            ${link(privacy)}
          </div>
        </div>
      </footer>`;

    document.querySelectorAll('[data-component]').forEach(element => {
      if (element.dataset.component === 'navigation') element.innerHTML = navigation;
      if (element.dataset.component === 'footer') element.innerHTML = footer;
    });
    const nav = document.querySelector('.site-nav');
    if (!nav) return;

    const button = nav.querySelector('.mobile-menu-btn');
    const links = nav.querySelector('.nav-links');
    const disclosures = [...links.querySelectorAll('details')];
    const destinations = [...links.querySelectorAll('a')];
    function markCurrent() {
      const current = destinations.find(a => a.pathname === location.pathname && a.hash === location.hash)
        || destinations.find(a => a.pathname === location.pathname && !a.hash);
      for (const a of destinations) {
        if (a === current) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      }
    }
    markCurrent();
    window.addEventListener('hashchange', markCurrent);
    if (bilingual) {
      new MutationObserver(markCurrent).observe(document.documentElement, { attributeFilter: ['data-ui-language'] });
    }

    function close() {
      disclosures.forEach(detail => detail.open = false);
      links.classList.remove('active');
      button.setAttribute('aria-expanded', 'false');
    }
    button.addEventListener('click', () => {
      if (links.classList.contains('active')) return close();
      links.classList.add('active');
      button.setAttribute('aria-expanded', 'true');
      links.querySelector('summary').focus();
    });
    nav.addEventListener('click', event => { if (event.target.closest('a')) close(); });
    document.addEventListener('click', event => { if (!nav.contains(event.target)) close(); });
    document.addEventListener('focusin', event => {
      if (!nav.contains(event.target)) close();
      else disclosures.forEach(detail => { if (!detail.contains(event.target)) detail.open = false; });
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      const opened = disclosures.find(detail => detail.open);
      if (opened) {
        opened.open = false;
        opened.querySelector('summary').focus();
      } else if (links.classList.contains('active')) {
        close();
        button.focus();
      }
    });
    window.matchMedia('(min-width: 821px)').addEventListener('change', close);
  });
})();
