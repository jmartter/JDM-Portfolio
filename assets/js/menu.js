(() => {
  const button = document.querySelector('.download');
  const notice = document.getElementById('notice');

  function showNotice(open) {
    button.setAttribute('aria-expanded', String(open));
    notice.hidden = !open;
  }

  document.addEventListener('click', event => {
    showNotice(button.contains(event.target) && notice.hidden);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') showNotice(false);
  });
  button.addEventListener('blur', () => showNotice(false));
})();
