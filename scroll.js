// ============================================================
// VOLERY — scroll controller (v4)
// Lenis smooth scroll → world progress + section rail
// ============================================================
(function () {
  const lenis = new Lenis({
    duration: 1.6,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    smoothTouch: false,
    touchMultiplier: 1.6,
  });

  function raf(time) {
    lenis.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);

  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // ----------------------------------------------------------------
  // progress + rail
  // ----------------------------------------------------------------
  const railRows = Array.from(document.querySelectorAll('.rail-row'));
  const sections = Array.from(document.querySelectorAll('main .s'));

  function updateProgress() {
    const max = document.body.scrollHeight - window.innerHeight;
    const p = max > 0 ? window.scrollY / max : 0;
    if (window.world && window.world.setProgress) {
      window.world.setProgress(p);
    }

    const center = window.scrollY + window.innerHeight * 0.5;
    let active = 0;
    sections.forEach((s, i) => {
      const top = s.offsetTop;
      const bot = top + s.offsetHeight;
      if (center >= top && center < bot) active = i;
    });
    railRows.forEach((r, i) => r.classList.toggle('active', i === active));
  }

  lenis.on('scroll', updateProgress);
  window.addEventListener('resize', updateProgress);
  window.addEventListener('scroll', updateProgress, { passive: true });

  // a per-frame fallback for programmatic scroll
  function tick() {
    updateProgress();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  window.__scrollTick = updateProgress;

  // ----------------------------------------------------------------
  // rail + nav clicks
  // ----------------------------------------------------------------
  railRows.forEach((row) => {
    row.addEventListener('click', () => {
      const el = document.getElementById(row.dataset.target);
      if (el) lenis.scrollTo(el, { duration: 2.0 });
    });
  });

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href').slice(1);
      const el = document.getElementById(id);
      if (el) {
        e.preventDefault();
        lenis.scrollTo(el, { duration: 2.0 });
      }
    });
  });

  // ----------------------------------------------------------------
  // loader dismiss
  // ----------------------------------------------------------------
  function dismissLoader() {
    const l = document.getElementById('loader');
    if (l) {
      setTimeout(() => l.classList.add('gone'), 1800);
      setTimeout(() => l.remove(), 3400);
    }
  }
  if (document.readyState === 'complete') dismissLoader();
  else window.addEventListener('load', dismissLoader);
})();
