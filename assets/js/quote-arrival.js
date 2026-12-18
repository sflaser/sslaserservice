// The catalog and articles above the RFQ load after the native fragment jump.
// Follow the first field through that initial reflow until the visitor takes over.
(function () {
  const type = new URLSearchParams(location.search).get('inquiry_type');
  if (location.hash !== '#contact' || !['components', 'repair', 'technical_sales', 'custom_build'].includes(type)) return;
  if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
  const start = document.querySelector('#contact label[for="rfq-inquiry-type"]');
  if (!start) return;

  // A background tab can restore focus on activation without any visitor input.
  const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'input', 'hashchange', 'pagehide'];
  let frame, observer, limit, stopped = false;
  function align() {
    if (stopped || document.hidden || location.hash !== '#contact') return;
    // Focus inside embedded verification stays in its frame. Never scroll over it
    // or another active form control, even if input did not reach the parent.
    if (document.activeElement?.closest('form, iframe, input, select, textarea, [contenteditable="true"]')) {
      stop();
      return;
    }
    if (limit == null) limit = setTimeout(stop, 8000);
    const offset = start.getBoundingClientRect().top - Math.min(170, innerHeight * 0.22);
    if (Math.abs(offset) > 2) window.scrollBy({ top: offset, behavior: 'instant' });
  }
  function schedule() {
    cancelAnimationFrame(frame);
    if (!stopped && !document.hidden) frame = requestAnimationFrame(align);
  }
  function onVisibility() {
    // Only count time when the visitor can see the form.
    clearTimeout(limit);
    limit = undefined;
    schedule();
  }
  function stop() {
    stopped = true;
    observer?.disconnect();
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('load', schedule);
    inputs.forEach(name => window.removeEventListener(name, stop, true));
    clearTimeout(limit);
  }

  document.addEventListener('visibilitychange', onVisibility);
  inputs.forEach(name => window.addEventListener(name, stop, { capture: true, passive: true }));
  window.addEventListener('load', schedule, { once: true });
  if ('ResizeObserver' in window) {
    observer = new ResizeObserver(schedule);
    observer.observe(document.body);
  }
  schedule();
})();
