(() => {
  const nav = document.querySelector('nav');
  const monogram = nav.querySelector('.monogram');
  const links = [...nav.querySelectorAll('.nav-links a')];
  const sections = [...document.querySelectorAll('main section')];
  const about = document.getElementById('sobre-mi');
  const projects = document.getElementById('proyectos');
  const stage = projects.querySelector('.showcase');
  const detail = document.getElementById('detalle-proyecto');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const touchScreen = matchMedia('(pointer: coarse)');
  const gesture = gestoVertical();
  let current = nav.querySelector('[aria-current]');
  let trip = null;
  let queued = false;

  // Solo se guían los cambios de pantalla. Dentro del carrusel, del índice
  // y de las secciones más largas se conserva el desplazamiento del navegador.
  function destination(direction, reach = 4) {
    const height = document.documentElement.clientHeight;
    const y = window.scrollY;
    const aboutTop = y + about.getBoundingClientRect().top;
    const top = y + projects.getBoundingClientRect().top;
    const bottom = top + projects.offsetHeight;
    const lastProject = bottom - stage.offsetHeight;
    // Un impulso que llega al inicio de la órbita termina allí. Hace falta
    // un gesto nuevo desde 01 para subir a Sobre mí.
    if (direction < 0 && y >= top - 1 && y <= lastProject + 1 &&
        y <= top + reach && (y > top + 4 || !carrusel.enPrimero)) {
      return { firstProject: true };
    }
    const gaps = [
      [Math.max(0, aboutTop - height), aboutTop],
      [Math.max(aboutTop, top - height), top],
      [lastProject, bottom - nav.offsetHeight],
    ];
    if (direction < 0) gaps.reverse();
    for (const [from, to] of gaps) {
      if (direction > 0 && y >= from - reach && y < to - 1) return { from, to };
      if (direction < 0 && y <= to + reach && y > from + 1) return { from: to, to: from };
    }
    return null;
  }

  function cancelTrip() {
    trip?.cancel();
    trip = null;
    queued = false;
    gesture.reset();
  }

  function advance(direction, target) {
    if (trip?.direction === direction) {
      queued = true;
      return;
    }
    if (trip) {
      trip.cancel();
      queued = false;
      target = { from: trip.to, to: trip.from };
    }
    if (!target) return;
    if (target.firstProject) {
      carrusel.volverAlPrimero();
      return;
    }
    const cancel = deslizar(window.scrollY, target.to,
      top => window.scrollTo({ top, behavior: 'instant' }),
      () => {
        trip = null;
        if (!queued) return;
        queued = false;
        const next = destination(direction);
        if (next) advance(direction, next);
      });
    trip = { ...target, direction, cancel };
  }

  function scrollingIndex(event) {
    const list = event.target.closest?.('#lista-proyectos');
    return list && list.scrollHeight > list.clientHeight;
  }

  function onWheel(event) {
    if (detail.open || !event.deltaY || scrollingIndex(event)) return;
    const reach = Math.max(4, Math.abs(deltaVertical(event)));
    const target = trip || destination(Math.sign(event.deltaY), reach);
    const direction = gesture.read(event, Boolean(target));
    if (direction) advance(direction, target);
  }

  function onKey(event) {
    if (detail.open || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.target.isContentEditable) return;
    if (event.target.closest?.('input, textarea, select') || scrollingIndex(event)) return;
    if (event.key === ' ' && event.target.closest?.('button')) return;
    const keys = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': event.shiftKey ? -1 : 1 };
    const direction = keys[event.key];
    if (!direction) {
      if (['Tab', 'Home', 'End'].includes(event.key)) cancelTrip();
      return;
    }
    const reach = event.key === 'PageUp' || event.key === ' ' ? innerHeight : 40;
    const target = trip || destination(direction, direction < 0 ? reach : 4);
    if (!target) return;
    event.preventDefault();
    if (event.repeat) return;
    gesture.reset();
    advance(direction, target);
  }

  function configure() {
    cancelTrip();
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKey);
    if (reducedMotion.matches || touchScreen.matches) return;
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
  }

  function update() {
    const height = document.documentElement.clientHeight;
    const middle = (height + nav.offsetHeight) / 2;
    const atEnd = window.scrollY + height >= document.documentElement.scrollHeight - 2;
    let id = 'inicio';
    for (const section of sections) {
      if (!atEnd && section.getBoundingClientRect().top > middle) break;
      id = section.id;
    }

    const active = links.find(link => link.hash === '#' + id);
    if (active === current) return;
    monogram.inert = id === 'inicio';
    current?.removeAttribute('aria-current');
    active?.setAttribute('aria-current', 'location');
    current = active;
  }

  // La cronología se lee de arriba abajo, pero se dibuja desde el primer
  // estudio. Repetir la entrada solo después de salir de la sección.
  const career = document.getElementById('trayectoria');
  if (career && 'IntersectionObserver' in window) {
    const items = career.querySelectorAll('.timeline li');
    career.style.setProperty('--total', items.length);
    items.forEach((item, i) => item.style.setProperty('--step', items.length - i - 1));
    career.classList.add('waiting');
    new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= .15) career.classList.replace('waiting', 'play');
        else if (entry.intersectionRatio < .001) career.classList.replace('play', 'waiting');
      }
    }, { threshold: [.001, .15] }).observe(career);
  }

  window.addEventListener('click', event => {
    if (event.target.closest?.('a[href^="#"]')) cancelTrip();
  });
  window.addEventListener('hashchange', cancelTrip);
  detail.addEventListener('beforetoggle', cancelTrip);
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', () => { cancelTrip(); update(); });
  window.addEventListener('pageshow', update);
  reducedMotion.addEventListener('change', configure);
  touchScreen.addEventListener('change', configure);
  configure();
  update();
})();
