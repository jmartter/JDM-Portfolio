function deltaVertical(event) {
  return event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
}

// Una ráfaga del trackpad incluye la inercia posterior a soltar los dedos.
// Cada superficie guarda su gesto para que una ficha no bloquee la página.
function gestoVertical() {
  let last = -Infinity;
  let consumed = 0;
  let pending = 0;
  let started = 0;
  let tail = 0;
  let rising = 0;
  function reset() {
    consumed = 0;
    pending = 0;
    tail = rising = 0;
  }
  function read(event, enabled) {
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey || !event.deltaY) return 0;
    if (event.timeStamp - last > 135) reset();
    last = event.timeStamp;
    const direction = Math.sign(event.deltaY);
    const delta = deltaVertical(event);
    if (direction === consumed) {
      // El Mac puede encadenar un nuevo impulso con la cola de la inercia
      // anterior sin dejar una pausa. Un único pico aislado no es otro gesto.
      const speed = Math.abs(delta);
      if (speed <= 5) {
        tail++;
        rising = 0;
      } else if (tail >= 3 && last - started >= 180 && speed > rising) {
        if (rising && speed >= 14) reset();
        else rising = speed;
      } else {
        tail = rising = 0;
      }
      if (consumed) {
        event.preventDefault();
        pending = 0;
        return 0;
      }
    }
    if (!enabled || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return 0;
    event.preventDefault();
    if (Math.sign(pending) !== direction) pending = 0;
    pending += delta;
    if (Math.abs(pending) < (consumed ? 14 : 6)) return 0;
    consumed = direction;
    started = last;
    tail = rising = 0;
    pending = 0;
    return direction;
  }
  return { read, reset };
}

// Recorridos cortos al invertir el gesto, con una salida suave y sin rebote.
function deslizar(from, to, render, complete) {
  const duration = Math.min(580, Math.max(140, 18 * Math.sqrt(Math.abs(to - from))));
  const start = performance.now();
  let frame;
  function tick(now) {
    const t = Math.max(0, Math.min(1, (now - start) / duration));
    const progress = 1 - (1 - t) ** 3 * (1 + 2.5 * t);
    render(from + (to - from) * progress);
    if (t < 1) frame = requestAnimationFrame(tick);
    else complete();
  }
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
