export function automated(ua) {
  return !ua?.trim() || /bot\b|bot[-_\d]|crawler|spider|slurp|headless|lighthouse|pagespeed|phantomjs|playwright|puppeteer|selenium|facebookexternalhit|facebookcatalog|meta-external|preview|monitoring|uptime|pingdom|curl\/|wget\/|python-|go-http-client|httpclient|scrapy|bytespider|chatgpt-user|claude-user|perplexity-user|googleother|google-inspectiontool|yandex|bingpreview/i.test(ua);
}

// Loaded after traffic.js is prepended by the site builder.
function startMetrics() {
  if (!['lesstk.app', 'www.lesstk.app'].includes(location.hostname) ||
      navigator.webdriver || automated(navigator.userAgent) || window !== window.top) return;

  const product = location.pathname.match(/^\/apps\/([\w-]+)\/$/)?.[1];
  const page = product || ({ '/': 'home', '/privacy/': 'privacy', '/support/': 'support' })[location.pathname];
  if (!page) return;
  const key = 'lesstk.visit.v1';
  const idle = 30 * 60 * 1000;
  let visit = {};
  let timer, started, remaining = 5000;
  const visible = () => document.visibilityState === 'visible' && !document.prerendering;

  function send(event, app = page, channel = '') {
    fetch('/api/metrics', {
      method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, app, channel }),
    }).catch(() => {});
  }

  function record(engaged, deep = false, download) {
    if (!visible()) return;
    const now = Date.now();
    if (engaged && !deep && !download && visit.engaged && now - visit.last < 1000) return;
    try { visit = JSON.parse(sessionStorage.getItem(key)) || visit; } catch {}
    if (!visit.last || now - visit.last >= idle) visit = {};
    visit.last = now;
    if (product) {
      if (visit.product && visit.product !== product) deep = true;
      visit.product = product;
    }
    if ((engaged || deep) && !visit.engaged) {
      visit.engaged = true;
      send('engaged');
    }
    if (deep && !visit.deep) {
      visit.deep = true;
      send('deep');
    }
    if (download && (!visit.click || now - visit.click >= 1000 || visit.target !== download)) {
      visit.click = now;
      visit.target = download;
      send('click', ...download.split(':'));
    }
    try { sessionStorage.setItem(key, JSON.stringify(visit)); } catch {}
  }

  function pause() {
    clearTimeout(timer);
    if (started != null) remaining -= performance.now() - started;
    started = null;
  }
  function resume() {
    if (!visible() || started != null) return;
    if (visit.last && Date.now() - visit.last >= idle) remaining = 5000;
    record(false);
    if (visit.engaged) return;
    started = performance.now();
    timer = setTimeout(() => {
      started = null;
      record(true);
    }, remaining);
  }
  document.addEventListener('visibilitychange', () => visible() ? resume() : pause());
  document.addEventListener('prerenderingchange', resume);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', e => { if (e.persisted) resume(); });

  let scrolledByUser = false;
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'click', 'auxclick']) {
    document.addEventListener(type, e => {
      if (!visible() || !e.isTrusted || e.repeat || (type === 'auxclick' && e.button !== 1)) return;
      scrolledByUser = true;
      const download = type.endsWith('click') && !e.defaultPrevented && e.target.closest?.('a[data-download]')?.dataset.download;
      record(true, false, download);
    }, { passive: true, capture: true });
  }
  window.addEventListener('scroll', () => {
    const distance = document.documentElement.scrollHeight - innerHeight;
    if (scrolledByUser && distance > 0 && scrollY >= distance / 2 && !visit.deep) record(true, true);
  }, { passive: true });
  resume();
}
startMetrics();
