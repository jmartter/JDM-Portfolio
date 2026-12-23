(() => {
  const button = document.querySelector('.menu-toggle');
  const menu = document.getElementById('menu');
  const mobile = matchMedia('(max-width: 760px)');

  function setOpen(open) {
    if (menu.classList.contains('open') === open) return;
    menu.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    button.querySelector('use').setAttribute('href', open ? '#close' : '#menu-icon');
  }

  button.hidden = false;
  menu.classList.add('collapsible');
  button.addEventListener('click', () => setOpen(!menu.classList.contains('open')));
  mobile.addEventListener('change', () => setOpen(false));
  document.addEventListener('click', event => {
    if (!button.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target) && !button.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      setOpen(false);
      button.focus();
    }
  });
})();
