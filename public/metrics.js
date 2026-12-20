export function automated(ua) {
  return !ua?.trim() || /bot\b|bot[-_\d]|crawler|spider|slurp|headless|lighthouse|pagespeed|phantomjs|playwright|puppeteer|selenium|facebookexternalhit|facebookcatalog|meta-external|preview|monitoring|uptime|pingdom|curl\/|wget\/|python-|go-http-client|httpclient|scrapy|bytespider|chatgpt-user|claude-user|perplexity-user|googleother|google-inspectiontool|yandex|bingpreview/i.test(ua);
}

// Loaded after traffic.js is prepended by the site builder.
// Only these coarse categories can leave the browser.
function entrySource() {
  const tag = new URLSearchParams(location.search).get('utm_source')?.trim().toLowerCase();
  let host = '';
  try { host = new URL(document.referrer).hostname; } catch {}
  const name = tag || host;
  const matches = (...domains) => domains.some(d => name === d || name.endsWith('.' + d));
  if (matches('x', 'twitter', 'twitter.com', 'x.com', 't.co')) return 'x';
  if (matches('bluesky', 'bsky', 'bsky.app', 'bsky.social')) return 'bluesky';
  if (matches('reddit', 'reddit.com', 'redd.it')) return 'reddit';
  if (matches('github', 'github.com')) return 'github';
  if (matches('google', 'google.com', 'bing', 'bing.com', 'duckduckgo.com', 'baidu.com')) return 'search';
  if (!tag && (!host || matches('lesstk.app'))) return 'direct';
  return 'other';
}

function startMetrics() {
  if (!['lesstk.app', 'www.lesstk.app'].includes(location.hostname) ||
      navigator.webdriver || automated(navigator.userAgent) || window !== window.top) return;

  const product = location.pathname.match(/^\/apps\/([\w-]+)\/$/)?.[1];
  const page = product || ({ '/': 'home', '/privacy/': 'privacy', '/support/': 'support' })[location.pathname];
  if (!page) return;
  let source = entrySource();
  const key = 'lesstk.visit.v1';
  const idle = 30 * 60 * 1000;
  let visit = {};
  let timer, started, remaining = 5000;
  const visible = () => document.visibilityState === 'visible' && !document.prerendering;

  function send(event, app = page, channel = '', first = false) {
    fetch('/api/metrics', {
      method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, app, channel, source: visit.source, first }),
    }).catch(() => {});
  }

  function record(engaged, deep = false, target) {
    if (!visible()) return;
    const now = Date.now();
    if (engaged && !deep && !target && visit.engaged && now - visit.last < 1000) return;
    try { visit = JSON.parse(sessionStorage.getItem(key)) || visit; } catch {}
    // Split at Beijing midnight so numerator and denominator share the reporting date.
    const day = Math.floor((now + 8 * 3600000) / 86400000);
    if (!visit.last || now - visit.last >= idle || visit.day !== day) {
      visit = { source, day };
    }
    source = 'direct';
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
    if (target && (!visit.click || now - visit.click >= 1000 || visit.target !== target)) {
      visit.click = now;
      visit.target = target;
      if (target.startsWith('social:')) {
        send('outbound', page, target.slice(7));
      } else {
        const [app, channel] = target.split(':');
        send('click', app, channel, !visit.converted);
        visit.converted = true;
      }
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
      const link = type.endsWith('click') && !e.defaultPrevented &&
        e.target.closest?.('a[data-download],a[data-social]')?.dataset;
      const target = link?.social ? 'social:' + link.social : link?.download;
      record(true, false, target);
    }, { passive: true, capture: true });
  }
  window.addEventListener('scroll', () => {
    const distance = document.documentElement.scrollHeight - innerHeight;
    if (scrolledByUser && distance > 0 && scrollY >= distance / 2 && !visit.deep) record(true, true);
  }, { passive: true });
  resume();
}
startMetrics();
