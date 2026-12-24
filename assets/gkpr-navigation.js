// The links are visible without JavaScript. Enhance the same menu on small screens.
(() => {
  const bar = document.getElementById('gkpr-header');
  if (!bar) return;
  const button = bar.querySelector('button');
  const menu = bar.querySelector('#gkpr-links');
  const mobile = window.matchMedia('(max-width: 1150px)');

  function setOpen(open) {
    button.setAttribute('aria-expanded', String(open));
  }
  function layout() {
    setOpen(!mobile.matches);
    button.hidden = !mobile.matches;
  }
  button.addEventListener('click', () => setOpen(button.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', e => {
    if (mobile.matches && e.target.closest('a')) setOpen(false);
  });
  bar.addEventListener('keydown', e => {
    if (mobile.matches && e.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      button.focus();
    }
  });
  const page = location.pathname.replace(/\/index\.html$/, '/');
  for (const link of menu.querySelectorAll('a')) {
    if (link.origin === location.origin && !link.hash && link.pathname.replace(/\/index\.html$/, '/') === page) {
      link.setAttribute('aria-current', 'page');
    }
  }
  if (mobile.addEventListener) mobile.addEventListener('change', layout);
  else mobile.addListener(layout);
  layout();
})();
