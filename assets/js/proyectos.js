const carrusel = (() => {
  const track = document.querySelector('#proyectos');
  const stage = track.querySelector('.showcase');
  const orbit = stage.querySelector('.orbit');
  const dialog = document.querySelector('#detalle-proyecto');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 1/1)');
  const hover = matchMedia('(hover: hover)');
  const panel = stage.querySelector('.project-index');
  const counter = panel.querySelector('.index-count');
  const list = panel.querySelector('ol');
  const template = orbit.querySelector('template');
  const count = catalogo.length;
  const number = n => String(n).padStart(2, '0');
  const mod = value => ((value % count) + count) % count;
  const clamp = x => Math.min(1, Math.max(0, x));

  // Tarjetas e índice comparten el mismo catálogo. Las fichas son opcionales.
  const entries = [];
  const cards = catalogo.map((item, i) => {
    const card = template.content.firstElementChild.cloneNode(true);
    const id = number(i + 1);
    card.querySelector('.work-no').textContent = 'JDM / ' + id + (item.etiqueta ? ' · ' + item.etiqueta : '');
    card.querySelector('.work-info span').textContent = item.area;
    card.querySelector('.work-info').append(item.titulo);
    const image = card.querySelector('img');
    image.loading = 'lazy';
    image.src = 'assets/img/proyectos/' + item.imagen;
    if (item.ficha && document.getElementById(item.ficha)) {
      card.dataset.detail = item.ficha;
      card.dataset.route = item.ruta || item.ficha;
      card.setAttribute('aria-haspopup', 'dialog');
    } else {
      card.setAttribute('aria-label', 'Acercar ' + item.titulo);
      card.setAttribute('aria-pressed', 'false');
    }
    card.hidden = true;
    orbit.append(card);
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.number = id;
    button.textContent = item.titulo;
    button.onclick = () => select(i);
    entries.push(button);
    li.append(button);
    list.append(li);
    return card;
  });

  // La longitud del recorrido no obliga a pasar por todo un catálogo grande.
  const steps = Math.min(count, 6);
  track.style.setProperty('--turns', count > 1 ? steps : 0);
  let width, height, orbitHeight, distance, start;
  let current = 0, target = 0, progress = 0, active = -1;
  let frame = 0, last = 0, holdUntil = 0;
  let visible = false, dragging = null, suppressClick = false;
  let preview = null;
  let readingUntil = 0;
  let shown = new Set();

  function revealEntry(i) {
    if (performance.now() < readingUntil || (hover.matches && list.matches(':hover')) ||
        list.querySelector(':focus-visible')) return;
    const entry = entries[i];
    const horizontal = portrait.matches;
    const from = horizontal ? entry.offsetLeft : entry.offsetTop;
    const to = from + (horizontal ? entry.offsetWidth : entry.offsetHeight);
    const size = horizontal ? list.clientWidth : list.clientHeight;
    const axis = horizontal ? 'scrollLeft' : 'scrollTop';
    if (from < list[axis]) list[axis] = from;
    else if (to > list[axis] + size) list[axis] = to - size;
  }
  // El seguimiento automático no interrumpe la lectura manual de un índice largo.
  for (const event of ['pointerdown', 'wheel']) {
    list.addEventListener(event, () => { readingUntil = performance.now() + 3000; }, { passive: true });
  }
  function updateIndex(i) {
    if (active === i || !count) return;
    entries[active]?.removeAttribute('aria-current');
    cards[active]?.removeAttribute('aria-current');
    active = i;
    entries[i].setAttribute('aria-current', 'true');
    cards[i].setAttribute('aria-current', 'true');
    counter.textContent = number(i + 1) + ' / ' + number(count);
    revealEntry(i);
  }

  // La geometría depende de los huecos visibles, no del tamaño del catálogo.
  // Los proyectos entran y salen por detrás al cruzar el fondo de la órbita.
  function render() {
    if (!count) return;
    const mobile = portrait.matches;
    const offset = mobile || count === 1 ? 0 : .5;
    const center = current - offset;
    const slots = steps > 2 ? steps : 2;
    const next = new Set();
    const first = Math.ceil(center - steps / 2);
    for (let k = first; k < first + steps; k++) {
      const i = mod(k);
      const card = cards[i];
      next.add(i);
      card.hidden = false;
      const a = count === 1 ? 0 : (k - center) * 2 * Math.PI / slots;
      const d = Math.cos(a);
      const front = Math.max(0, d);
      const flank = !mobile && Math.abs(d) < .35;
      const x = width * Math.sin(a) * (mobile ? .56 : .412 + .059 * d * d);
      const y = orbitHeight * (mobile ? .59 + d * .037 : .4 + .17 * d + .024 * d * d + .067 * front ** 10);
      const scale = mobile ? .56 + .44 * front : .60 + .49 * front - .18 * front ** 10;
      card.classList.toggle('right-flank', flank && x > 0);
      card.classList.toggle('left-flank', flank && x < 0);
      card.classList.toggle('receding', mobile && d < .77);
      card.style.transform = 'translate(-50%, -50%) translate3d(' +
        x.toFixed(2) + 'px, ' + (y - orbitHeight / 2).toFixed(2) +
        'px, 0) scale(' + scale.toFixed(4) + ')';
      card.style.zIndex = 50 + Math.round(d * 40);
      card.style.setProperty('--light', front);
      card.style.setProperty('--caption', clamp((d + .09) * 11));
      card.style.filter = 'brightness(' + (.56 + .44 * (d + 1) / 2) + ')';
      card.style.opacity = clamp((d + .96) * 10);
      card.inert = d <= -.96;
    }
    for (const i of shown) if (!next.has(i)) cards[i].hidden = true;
    shown = next;
    updateIndex(mod(Math.round(center + (mobile ? 0 : .14))));
  }

  function schedule() {
    if (!frame && visible && !document.hidden && !dialog.open) frame = requestAnimationFrame(animate);
  }
  function animate(now) {
    frame = 0;
    if (!visible || document.hidden || dialog.open || !count) return;
    const dt = last ? Math.min(50, Math.max(0, now - last)) : 0;
    last = now;
    const auto = count > 1 && !reduced.matches && !preview && !dragging &&
      !stage.querySelector('.work:focus-visible, .project-index :focus-visible');
    // Un puesto cada 20 s, o una vuelta en 120 s con las seis tarjetas de referencia.
    if (auto && now >= holdUntil) {
      current += dt / 20000;
      target += dt / 20000;
    }
    const delta = target - current;
    current = reduced.matches || dragging || Math.abs(delta) < .0003
      ? target : current + delta * (1 - Math.exp(-dt / 115));
    render();
    if (current !== target || auto) schedule();
    else last = 0;
  }

  function clearPreview() {
    preview?.setAttribute('aria-pressed', 'false');
    preview = null;
    orbit.classList.remove('viewing');
  }
  function select(index, enlarge = false) {
    // Si la galería solo asoma al pasar de sección, encuadrarla antes de girar.
    if (scrollY < start || scrollY > start + distance) {
      const top = Math.min(start + distance, Math.max(start, scrollY));
      window.scrollTo({ top, behavior: 'instant' });
      followScroll();
    }
    align(index, enlarge);
  }
  function align(index, enlarge = false) {
    clearPreview();
    const i = mod(index);
    const gap = mod(i - current + count / 2) - count / 2;
    target = current + gap;
    // Un salto por el índice no necesita animar todas las tarjetas intermedias.
    if (Math.abs(gap) > 2) current = target - Math.sign(gap);
    if (enlarge) {
      preview = cards[i];
      preview.setAttribute('aria-pressed', 'true');
      orbit.classList.add('viewing');
      if (!portrait.matches) target += .5;
    }
    holdUntil = performance.now() + 1800;
    stage.querySelector('.orbit-status').textContent = catalogo[i].titulo;
    schedule();
  }
  function turn(direction) {
    select((preview ? cards.indexOf(preview) : Math.round(target)) + direction);
  }

  function followScroll() {
    // Al volver desde Sobre mí la primera composición siempre empieza en 01.
    // Restablecerla fuera de pantalla evita un giro a la vista del usuario.
    if (scrollY <= start - height + 1) {
      if (current || target || progress || preview) {
        clearPreview();
        current = target = progress = 0;
        render();
      }
      return;
    }
    const next = clamp((scrollY - start) / distance) * steps;
    if (progress === next) return;
    if (next === 0) align(0);
    else {
      clearPreview();
      target += next - progress;
    }
    progress = next;
    holdUntil = performance.now() + 280;
    schedule();
  }
  function measure() {
    width = orbit.clientWidth;
    orbitHeight = orbit.clientHeight;
    height = stage.clientHeight;
    start = track.getBoundingClientRect().top + scrollY;
    distance = Math.max(1, track.offsetHeight - height);
    followScroll();
    render();
    if (active >= 0) revealEntry(active);
  }
  function resume() {
    last = 0;
    schedule();
  }
  stage.addEventListener('focusout', schedule);
  orbit.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary || count < 2) return;
    suppressClick = false;
    dragging = { id: e.pointerId, x: e.clientX, y: e.clientY, start: current, moved: false };
  });
  orbit.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== dragging.id) return;
    const dx = e.clientX - dragging.x;
    if (!dragging.moved) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - dragging.y)) return;
      clearPreview();
      dragging.moved = true;
      orbit.setPointerCapture(e.pointerId);
      orbit.classList.add('dragging');
    }
    target = dragging.start - dx / (width * (portrait.matches ? .63 : .36));
    schedule();
  });
  function drop(e) {
    if (!dragging || dragging.id !== e.pointerId) return;
    if (dragging.moved) {
      orbit.classList.remove('dragging');
      suppressClick = true;
      const travel = target - dragging.start;
      const shift = Math.abs(travel) > .16 ? Math.sign(travel) * Math.max(1, Math.round(Math.abs(travel))) : 0;
      select(Math.round(dragging.start) + shift);
    }
    dragging = null;
    schedule();
  }
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', drop);
  window.addEventListener('keydown', e => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || !count) return;
    if (scrollY < start - 1 || scrollY > start + distance + 1) return;
    if (e.key === 'Escape' && preview) select(cards.indexOf(preview));
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      turn(e.key === 'ArrowRight' ? 1 : -1);
    }
  });

  const hashFor = card => '#' + card.dataset.route;
  cards.forEach((card, index) => {
    card.addEventListener('focus', () => {
      if (card.matches(':focus-visible') && !dialog.open) select(index);
    });
    card.addEventListener('click', e => {
      if (suppressClick && e.detail) return;
      if (!card.dataset.detail) return select(index, preview !== card);
      history.pushState({ project: true }, '', hashFor(card));
      show(card);
    });
  });

  let origin = null;
  let zoom = null;
  function show(card) {
    if (dialog.open) return;
    const article = document.getElementById(card.dataset.detail);
    article.hidden = false;
    dialog.setAttribute('aria-labelledby', article.querySelector('h2').id);
    const box = card.querySelector('img').getBoundingClientRect();
    origin = card;
    if (!reduced.matches && visible && box.width) {
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      orbit.style.transformOrigin = x + 'px ' + (y - orbit.getBoundingClientRect().top) + 'px';
      zoom = orbit.animate([
        { transform: 'none' },
        { transform: 'translate(' + (stage.clientWidth / 2 - x) + 'px,' + (height / 2 - y) + 'px) scale(3.4)' }
      ], { duration: 720, easing: 'cubic-bezier(.45,.02,.22,1)', fill: 'both' });
    }
    dialog.showModal();
    bar.style.setProperty('--progress', 0);
    dialog.scrollTop = 0;
    if (!reduced.matches) dialog.animate([{ opacity: 0 }, { opacity: 1 }],
      { duration: 310, delay: zoom ? 315 : 0, fill: 'backwards' });
    if (!taxi.hidden) updatePhase();
  }

  function hide() {
    if (!dialog.open) return;
    stopPhase();
    dialog.close();
    document.getElementById(origin.dataset.detail).hidden = true;
    if (zoom) {
      zoom.reverse();
      const effect = zoom;
      effect.onfinish = () => effect.cancel();
      zoom = null;
    }
    if (visible) origin.focus({ preventScroll: true });
    resume();
  }

  function route() {
    const card = cards.find(c => c.dataset.detail && (hashFor(c) === location.hash || '#' + c.dataset.detail === location.hash));
    if (card) {
      if (scrollY < start - 1 || scrollY > start + distance + 1) {
        window.scrollTo({ top: start, behavior: 'instant' });
      }
      show(card);
    } else hide();
  }
  function back() {
    if (history.state?.project) history.back();
    else {
      history.replaceState(null, '', '#proyectos');
      hide();
    }
  }
  dialog.addEventListener('cancel', e => { e.preventDefault(); back(); });
  dialog.querySelectorAll('[data-close-project]').forEach(button => button.onclick = back);
  window.addEventListener('hashchange', route);

  // NYC Taxi. El desplazamiento y la navegación del caso son independientes del portfolio.
  const taxi = document.getElementById('datos-taxi');
  const chapters = [...taxi.querySelectorAll('article')];
  const dots = [...taxi.querySelectorAll('.phase-nav button')];
  const bar = dialog.querySelector('.case-bar');
  const phaseGesture = gestoVertical();
  let phase = 0, motion = null, queuedPhase = null;
  function updatePhase() {
    if (!dialog.open || taxi.hidden) return;
    const probe = innerHeight * (innerWidth <= 800 ? .76 : .53);
    phase = chapters.filter(c => c.getBoundingClientRect().top < probe).length;
    bar.style.setProperty('--progress', phase / chapters.length);
    dots.forEach((dot, i) => {
      if (i === phase) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    const chapter = chapters[phase - 1];
    if (!chapter) return;
    taxi.querySelector('#diagram-phase').textContent = dots[phase].textContent;
    taxi.querySelector('#diagram-note').textContent = chapter.dataset.note;
    chapters.forEach(c => c.classList.toggle('active', c === chapter));
    taxi.querySelectorAll('.service').forEach((el, i) => {
      el.classList.toggle('seen', i <= phase);
      el.classList.toggle('active', phase === 4 || i === phase || (phase === 1 && i === 0));
    });
    taxi.querySelectorAll('.link').forEach((el, i) => {
      el.classList.toggle('seen', i < phase);
      el.classList.toggle('active', phase === 4 || i === phase - 1);
    });
    taxi.querySelector('[data-region="backup"]').classList.toggle('seen', phase >= 3);
  }
  const compact = matchMedia('(max-width: 800px), (max-height: 560px), (pointer: coarse)');
  function stopPhase() {
    motion?.cancel();
    motion = null;
    queuedPhase = null;
    phaseGesture.reset();
  }
  function goPhase(index) {
    index = Math.max(0, Math.min(chapters.length, index));
    const top = dialog.scrollTop;
    const inset = bar.offsetHeight + (innerWidth <= 800 && innerHeight > 560 ? taxi.querySelector('.diagram').offsetHeight : 0);
    const dest = index ? Math.min(dialog.scrollHeight - dialog.clientHeight,
      chapters[index - 1].getBoundingClientRect().top + top - inset) : 0;
    motion?.cancel();
    queuedPhase = null;
    if (reduced.matches || Math.abs(top - dest) < 1) {
      dialog.scrollTop = dest;
      motion = null;
      updatePhase();
      return;
    }
    const cancel = deslizar(top, dest, y => { dialog.scrollTop = y; }, () => {
      motion = null;
      updatePhase();
      if (queuedPhase !== null) goPhase(queuedPhase);
    });
    motion = { index, direction: Math.sign(dest - top), cancel };
  }
  function nextPhase(direction) {
    const index = (motion?.index ?? phase) + direction;
    if (direction === motion?.direction) queuedPhase = index;
    else goPhase(index);
  }
  dots.forEach((button, i) => button.onclick = () => { stopPhase(); goPhase(i); });
  taxi.querySelector('.explore').onclick = () => goPhase(1);
  dialog.addEventListener('scroll', updatePhase, { passive: true });
  dialog.addEventListener('wheel', e => {
    if (taxi.hidden || compact.matches) return;
    const direction = phaseGesture.read(e, true);
    if (direction) nextPhase(direction);
  }, { passive: false });
  dialog.addEventListener('keydown', e => {
    if (taxi.hidden || e.metaKey || e.altKey || e.ctrlKey) return;
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key];
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    if (e.repeat) return;
    if (step) nextPhase(step);
    else goPhase(e.key === 'Home' ? 0 : chapters.length);
  });
  window.addEventListener('resize', updatePhase);
  const sizes = new ResizeObserver(measure);
  sizes.observe(track);
  sizes.observe(orbit);
  // La órbita se mantiene quieta durante la transición entre pantallas.
  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].intersectionRatio >= .98;
    if (visible) resume();
  }, { threshold: .98 }).observe(stage);
  document.addEventListener('visibilitychange', resume);
  reduced.addEventListener('change', resume);
  portrait.addEventListener('change', resume);
  window.addEventListener('scroll', followScroll, { passive: true });
  measure();
  resume();
  route();

  // El índice, el arrastre y el giro automático pueden cambiar la tarjeta
  // sin mover la página. La navegación debe consultar también el estado real.
  return {
    get enPrimero() {
      return count < 2 || (active === 0 && Math.abs(target - current) < .5 && !preview);
    },
    volverAlPrimero() {
      window.scrollTo({ top: start, behavior: 'instant' });
      progress = 0;
      if (count) align(0);
    },
  };
})();
