/** Enhance the static homepage masthead and layout controls. */
(() => {
  const menu = document.getElementById('menu');
  const sections = document.getElementById('sections');
  const masthead = document.querySelector('.masthead');

  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    sections.classList.toggle('expanded', open);
  }
  menu.addEventListener('click', () => {
    const open = !sections.classList.contains('expanded');
    setMenu(open);
    if (open) sections.querySelector('a').focus();
  });
  sections.addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && sections.classList.contains('expanded')) {
      setMenu(false);
      menu.focus();
    }
  });
  function closeOutside(event) {
    if (sections.classList.contains('expanded') && !masthead.contains(event.target)) setMenu(false);
  }
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  window.matchMedia('(min-width: 821px)').addEventListener('change', () => setMenu(false));

  const tools = document.querySelector('.tools');
  const layouts = document.querySelectorAll('[data-view]');
  for (const button of layouts) {
    button.addEventListener('click', () => {
      tools.classList.toggle('list', button.dataset.view === 'list');
      layouts.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    });
  }

  document.getElementById('reset').addEventListener('click', () => {
    const search = document.getElementById('tool-search');
    search.value = '';
    document.querySelector('[data-filter="All"]').click();
    search.focus();
  });

  menu.hidden = false;
  document.body.classList.add('enhanced');
})();
