// The catalog and articles above the RFQ load after the native fragment jump.
// Follow the first field through that initial reflow until the visitor takes over.
(function () {
  const type = new URLSearchParams(location.search).get('inquiry_type');
  if (location.hash !== '#contact' || !['components', 'repair', 'technical_sales', 'custom_build'].includes(type)) return;
  if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
  const start = document.querySelector('#contact label[for="rfq-inquiry-type"]');
  if (!start) return;

  const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'focusin', 'hashchange', 'pagehide'];
  let frame, observer, stopped = false;
  function align() {
    if (stopped || location.hash !== '#contact') return;
    const offset = start.getBoundingClientRect().top - Math.min(170, innerHeight * 0.22);
    if (Math.abs(offset) > 2) window.scrollBy({ top: offset, behavior: 'instant' });
  }
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(align);
  }
  function stop() {
    stopped = true;
    observer?.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('load', schedule);
    inputs.forEach(name => window.removeEventListener(name, stop, true));
    clearTimeout(limit);
  }

  const limit = setTimeout(stop, 8000);
  inputs.forEach(name => window.addEventListener(name, stop, { capture: true, passive: true }));
  window.addEventListener('load', schedule, { once: true });
  if ('ResizeObserver' in window) {
    observer = new ResizeObserver(schedule);
    observer.observe(document.body);
  }
  schedule();
})();
