(() => {
  const nav = document.querySelector('nav');
  const links = [...nav.querySelectorAll('a')];
  const sections = [...document.querySelectorAll('main section')];
  const about = document.getElementById('sobre-mi');
  const projects = document.getElementById('proyectos');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const touchScreen = matchMedia('(pointer: coarse)');
  const wheelGap = 150; // ms de pausa entre gestos, sin contar la animación.
  let current = nav.querySelector('[aria-current]');
  let trip = null;
  let lastWheel = -Infinity;
  let handledDirection = 0;
  let delta = 0;

  // El espacio extra de una sección alta se recorre sin saltos.
  function ranges() {
    const height = document.documentElement.clientHeight;
    const y = window.scrollY;
    const aboutTop = y + about.getBoundingClientRect().top;
    const projectsTop = y + projects.getBoundingClientRect().top;
    return [
      [Math.max(0, aboutTop - height), aboutTop],
      [Math.max(aboutTop, projectsTop - height), projectsTop - nav.offsetHeight],
    ];
  }

  function destination(direction, distance = 0) {
    const start = window.scrollY;
    const gaps = ranges();
    // Al invertir, volver por el mismo tramo incluso antes del primer fotograma.
    if (trip) {
      const [from, to] = gaps[trip.index];
      return { index: trip.index, to: direction > 0 ? to : from };
    }
    const reach = Math.max(4, distance);
    for (const index of direction > 0 ? [0, 1] : [1, 0]) {
      const [from, to] = gaps[index];
      if (direction > 0 && start >= from - reach && start < to - 1) return { index, to };
      if (direction < 0 && start <= to + reach && start > from + 1) return { index, to: from };
    }
    return null;
  }

  function resetWheel() {
    handledDirection = 0;
    delta = 0;
  }

  function cancelTrip() {
    if (trip) cancelAnimationFrame(trip.frame);
    trip = null;
    resetWheel();
  }

  function slide({ index, to }, direction) {
    if (trip) cancelAnimationFrame(trip.frame);
    const from = window.scrollY;
    const duration = Math.min(350, 160 + Math.abs(to - from) * .22);
    const start = performance.now();
    trip = { index, to, direction };
    function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const progress = 1 - (1 - t) ** 3;
      window.scrollTo({ top: from + (trip.to - from) * progress, behavior: 'instant' });
      if (t < 1) trip.frame = requestAnimationFrame(tick);
      else trip = null;
    }
    trip.frame = requestAnimationFrame(tick);
  }

  // Un gesto solo puede cruzar una sección. La inercia, incluso con
  // picos de velocidad, pertenece al mismo gesto hasta que hay una pausa.
  function onWheel(event) {
    if (!event.cancelable || event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const direction = Math.sign(event.deltaY);
    if (!direction) return;

    if (event.timeStamp - lastWheel > wheelGap) resetWheel();
    lastWheel = event.timeStamp;
    if (direction === handledDirection || direction === trip?.direction) {
      event.preventDefault();
      handledDirection = direction;
      delta = 0;
      return;
    }

    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const amount = event.deltaY * (event.deltaMode === 0 ? 1 : 16);
    const target = destination(direction, Math.abs(amount));
    // Desde Proyectos se puede seguir leyendo con el scroll nativo.
    if (!target) return;

    event.preventDefault();
    // Se puede volver en pleno movimiento, ignorando pequeños rebotes.
    if (Math.sign(delta) !== direction) delta = 0;
    delta += amount;
    const threshold = handledDirection || trip ? 12 : 4;
    if (Math.abs(delta) < threshold) return;
    handledDirection = direction;
    delta = 0;
    slide(target, direction);
  }

  function onKey(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.isContentEditable) return;
    if (event.target.closest?.('input, textarea, select, button')) return;
    const keys = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': event.shiftKey ? -1 : 1 };
    const direction = keys[event.key];
    if (!direction) {
      if (['Tab', 'Home', 'End'].includes(event.key)) cancelTrip();
      return;
    }
    if (trip?.direction === direction) return event.preventDefault();
    const target = destination(direction);
    if (!target) return;
    event.preventDefault();
    resetWheel();
    slide(target, direction);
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
    current?.removeAttribute('aria-current');
    active?.setAttribute('aria-current', 'location');
    current = active;
  }

  window.addEventListener('click', event => {
    if (event.target.closest?.('a[href^="#"]')) cancelTrip();
  });
  window.addEventListener('hashchange', cancelTrip);
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', () => {
    if (trip) trip.to = ranges()[trip.index][trip.direction > 0 ? 1 : 0];
    update();
  });
  window.addEventListener('pageshow', update);
  reducedMotion.addEventListener('change', configure);
  touchScreen.addEventListener('change', configure);
  configure();
  update();
})();
