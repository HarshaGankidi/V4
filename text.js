// ============================================================
// VOLERY — alive text (v4, restrained)
// - Hero wordmark: letter-by-letter quiet fade-up
// - Section headings: split into words, reveal on scroll
// - Lede paragraphs: word-by-word stagger
// - Section tag label: gentle reveal with section
// ============================================================
(function () {
  // ----------- HERO WORDMARK -----------
  function revealWordmark(el) {
    if (!el || el.dataset.split === '1') return;
    el.dataset.split = '1';
    const text = el.textContent.trim();
    el.textContent = '';
    [...text].forEach((c, i) => {
      const sp = document.createElement('span');
      sp.className = 'ch';
      sp.textContent = c;
      sp.style.transitionDelay = (60 + i * 90) + 'ms';
      el.appendChild(sp);
    });
    requestAnimationFrame(() => el.classList.add('ready'));
    setTimeout(() => el.classList.add('ready'), 80); // failsafe if rAF throttled
  }

  // ----------- HEADING WORD SPLIT -----------
  function splitHeading(h) {
    if (h.dataset.split === '1') return;
    h.dataset.split = '1';

    let wordIdx = 0;

    function wrapText(text, parentCls) {
      const frag = document.createDocumentFragment();
      const words = text.split(/(\s+)/);
      words.forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) {
          frag.appendChild(document.createTextNode(' '));
          return;
        }
        const wrap = document.createElement('span');
        wrap.className = 'word';
        const inner = document.createElement('span');
        inner.className = 'inner' + (parentCls ? ' ' + parentCls : '');
        inner.textContent = w;
        inner.style.transitionDelay = (wordIdx * 90) + 'ms';
        wrap.appendChild(inner);
        frag.appendChild(wrap);
        wordIdx++;
      });
      return frag;
    }

    const frag = document.createDocumentFragment();
    Array.from(h.childNodes).forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        frag.appendChild(wrapText(node.textContent, ''));
      } else if (node.nodeName === 'BR') {
        frag.appendChild(document.createElement('br'));
      } else {
        const text = node.textContent;
        if (text.trim() === '') {
          frag.appendChild(node.cloneNode(true));
        } else {
          // preserve italic spans (em) — wrap each word and keep the em context
          if (node.nodeName === 'EM') {
            const words = text.split(/(\s+)/);
            words.forEach((w) => {
              if (!w) return;
              if (/^\s+$/.test(w)) {
                frag.appendChild(document.createTextNode(' '));
                return;
              }
              const wrap = document.createElement('span');
              wrap.className = 'word';
              const inner = document.createElement('em');
              inner.className = 'inner';
              inner.textContent = w;
              inner.style.transitionDelay = (wordIdx * 90) + 'ms';
              wrap.appendChild(inner);
              frag.appendChild(wrap);
              wordIdx++;
            });
          } else {
            frag.appendChild(wrapText(node.textContent, node.className));
          }
        }
      }
    });
    h.innerHTML = '';
    h.appendChild(frag);
  }

  function attachHeadings() {
    const headings = document.querySelectorAll('.heading');
    headings.forEach(splitHeading);

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add('in-view');
          else if (e.boundingClientRect.top > window.innerHeight) {
            e.target.classList.remove('in-view');
          }
        });
      },
      { rootMargin: '-12% 0px -12% 0px', threshold: 0.01 }
    );
    headings.forEach((h) => io.observe(h));

    const stmt = document.querySelector('.firm-statement');
    if (stmt) {
      splitHeading(stmt);
      stmt.classList.add('heading'); // share reveal style
      io.observe(stmt);
    }
  }

  // ----------- LEDE STAGGER -----------
  function attachLedes() {
    const ledes = document.querySelectorAll('.lede');
    ledes.forEach((p) => {
      if (p.dataset.split === '1') return;
      p.dataset.split = '1';
      const text = p.textContent;
      p.innerHTML = '';
      const words = text.split(/(\s+)/);
      words.forEach((w, i) => {
        if (/^\s+$/.test(w)) {
          p.appendChild(document.createTextNode(' '));
          return;
        }
        if (!w) return;
        const sp = document.createElement('span');
        sp.className = 'lw';
        sp.textContent = w;
        sp.style.transitionDelay = (i * 16) + 'ms';
        p.appendChild(sp);
      });
    });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add('in-view');
        });
      },
      { rootMargin: '-8% 0px -8% 0px', threshold: 0.05 }
    );
    ledes.forEach((p) => io.observe(p));
  }

  // ----------- SECTION TAG REVEAL -----------
  function attachSectionTags() {
    const sections = document.querySelectorAll('main .s');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add('in-view');
        });
      },
      { rootMargin: '-15% 0px -15% 0px', threshold: 0.01 }
    );
    sections.forEach((s) => io.observe(s));
  }

  function init() {
    revealWordmark(document.querySelector('.hero-wordmark'));
    attachHeadings();
    attachLedes();
    attachSectionTags();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
