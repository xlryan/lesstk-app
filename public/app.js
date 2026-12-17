// nav border on scroll
const nav = document.getElementById('nav');
if (nav) {
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
}

// signature: "less talk" -> "lesstk."
const word = document.getElementById('word');
if (word) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tm = [];
  function play() {
    tm.forEach(clearTimeout);
    tm = [];
    word.classList.remove('strike', 'gone');
    if (reduce) {
      word.classList.add('gone');
      return;
    }
    tm.push(setTimeout(() => word.classList.add('strike'), 1200));
    tm.push(setTimeout(() => word.classList.add('gone'), 2200));
  }
  play();
  word.addEventListener('click', play);
}

// Pick grid — interactive with P / X / arrows
const grid = document.getElementById('pickgrid');
if (grid) {
  const tones = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8'];
  const state = ['keep', 'rej', 'keep', '', 'rej', 'keep', '', '', '', '', '', '', '', '', ''];
  state.forEach((s, i) => {
    const d = document.createElement('div');
    d.className = 'ph ' + tones[(i * 3 + 1) % 8] + (s ? ' ' + s : '');
    grid.appendChild(d);
  });
  let cur = 6;
  const cells = [...grid.children];
  const sel = () => cells.forEach((c, i) => c.classList.toggle('sel', i === cur));
  sel();
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if (k === 'p' || k === 'x') {
      cells[cur].classList.remove('keep', 'rej');
      cells[cur].classList.add(k === 'p' ? 'keep' : 'rej');
      cur = Math.min(cur + 1, cells.length - 1);
      sel();
    } else if (e.key === 'ArrowRight') {
      cur = Math.min(cur + 1, cells.length - 1);
      sel();
    } else if (e.key === 'ArrowLeft') {
      cur = Math.max(cur - 1, 0);
      sel();
    }
  });
  cells.forEach((c, i) =>
    c.addEventListener('click', () => {
      cur = i;
      sel();
    })
  );
}

// beta form: opens a pre-filled email to the configured contact address
const form = document.getElementById('form');
if (form) {
  const targetEmail = form.dataset.email || 'hello@lesstk.app';
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const apps = [...document.querySelectorAll('input[name=app]:checked')].map((i) => i.value).join(', ') || 'any';
    const email = document.getElementById('email').value;
    location.href = `mailto:${targetEmail}?subject=${encodeURIComponent('lesstk beta')}&body=${encodeURIComponent(
      'Email: ' + email + '\nInterested in: ' + apps
    )}`;
    const note = document.getElementById('formnote');
    if (note) note.textContent = 'Opening your mail app — thanks for your interest.';
  });
}

// scroll reveal
const rvEls = document.querySelectorAll('.rv');
if (rvEls.length) {
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }),
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );
  rvEls.forEach((el, i) => {
    el.style.transitionDelay = (i % 3) * 80 + 'ms';
    io.observe(el);
  });
}
