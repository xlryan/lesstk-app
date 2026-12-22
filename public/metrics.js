export function automated(ua) {
  return !ua?.trim() || /bot\b|bot[-_\d]|crawler|spider|slurp|headless|lighthouse|pagespeed|phantomjs|playwright|puppeteer|selenium|facebookexternalhit|facebookcatalog|meta-external|preview|monitoring|uptime|pingdom|curl\/|wget\/|python-|go-http-client|httpclient|scrapy|bytespider|chatgpt-user|claude-user|perplexity-user|googleother|google-inspectiontool|yandex|bingpreview/i.test(ua);
}

// Only these coarse categories can leave the browser.
function entrySource() {
  const tag = new URLSearchParams(location.search).get('utm_source')?.trim().toLowerCase();
  let host = '';
  try { host = new URL(document.referrer).hostname; } catch {}
  const name = tag || host;
  const matches = (...domains) => domains.some(d => name === d || name.endsWith('.' + d));
  if (matches('chatgpt.com', 'chat.openai.com') || tag === 'chatgpt') return 'chatgpt';
  if (matches('perplexity.ai') || tag === 'perplexity') return 'perplexity';
  if (matches('claude.ai') || tag === 'claude') return 'claude';
  if (matches('gemini.google.com') || tag === 'gemini') return 'gemini';
  if (matches('copilot.microsoft.com') || tag === 'copilot') return 'copilot';
  if (matches('deepseek.com') || tag === 'deepseek') return 'deepseek';
  if (matches('doubao.com') || tag === 'doubao') return 'doubao';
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

  if (document.documentElement?.dataset?.redirecting) return;
  const route = location.pathname.replace(/^\/(?:zh-hans|zh-hant|ja|ko|fr|de|es)(?=\/)/, '');
  const product = route.match(/^\/apps\/([\w-]+)\/$/)?.[1];
  // The build supplies canonical project slugs. Never submit search terms, form fields or arbitrary paths.
  const canonical = route.startsWith('/discover/') && document.querySelector?.('link[rel="canonical"]')?.href;
  const project = canonical === 'https://lesstk.app' + location.pathname && route !== '/discover/submit/'
    ? route.match(/^\/discover\/([a-z0-9-]{1,60})\/$/)?.[1] : null;
  const page = product || (project && 'discover:' + project) ||
    (document.querySelector?.('meta[name="ssh-resource"]') ? 'ai-server' : null) ||
    ({ '/': 'home', '/geo/':'geo', '/privacy/': 'privacy', '/support/': 'support',
       '/discover/': 'discover', '/discover/submit/': 'discover:submit' })[route];
  if (!page) return;
  let source = entrySource();
  try {
    const arrival = JSON.parse(sessionStorage.getItem('lesstk.arrival'));
    sessionStorage.removeItem('lesstk.arrival');
    if (arrival && Date.now() - arrival.at < 15000 && source === 'direct') source = arrival.source;
  } catch {}
  const key = 'lesstk.visit.v1';
  const idle = 30 * 60 * 1000;
  let visit = {};
  let arriving = true, viaProject;
  let timer, started, remaining = 5000;
  const visible = () => document.visibilityState === 'visible' && !document.prerendering;

  function send(event, app = page, channel = '', first = false) {
    fetch('/api/metrics', {
      method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, app, channel, source: visit.source, first }),
    }).catch(() => {});
  }

  function record(engaged, deep = false, target, recommendedApp) {
    if (!visible()) return;
    const now = Date.now();
    if (engaged && !deep && !target && visit.engaged && now - visit.last < 1000) return;
    try { visit = JSON.parse(sessionStorage.getItem(key)) || visit; } catch {}
    // Split at Beijing midnight so numerator and denominator share the reporting date.
    const day = Math.floor((now + 8 * 3600000) / 86400000);
    if (!visit.last || now - visit.last >= idle || visit.day !== day) {
      visit = { source, day };
      viaProject = undefined;
    }
    // Consume the handoff on the very next page. Keep the credit in this page only.
    if (arriving) {
      arriving = false;
      const pending = visit.recommendation;
      delete visit.recommendation;
      if (product && pending?.product === product && now >= pending.at && now - pending.at < 15000 &&
          typeof pending.project === 'string' && /^[a-z0-9-]{1,60}$/.test(pending.project)) viaProject = pending.project;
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
    const clickKey = project ? page + ':' + target : target;
    if (target && (!visit.click || now - visit.click >= 1000 || visit.target !== clickKey)) {
      delete visit.recommendation;
      visit.click = now;
      visit.target = clickKey;
      if (target.startsWith('social:')) {
        send('outbound', page, target.slice(7));
      } else if (project && target.startsWith('discover:')) {
        send('outbound', page, target.slice(9));
        if (target === 'discover:app' && recommendedApp) {
          visit.recommendation = { project, product: recommendedApp, at: now };
        }
      } else {
        const [app, channel] = target.split(':');
        send('click', app, channel, !visit.converted);
        visit.converted = true;
        if (viaProject && app === product) {
          send('outbound', 'discover:' + viaProject, 'store:' + target);
          viaProject = undefined;
        }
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
  window.addEventListener('pagehide', () => { pause(); viaProject = undefined; });
  window.addEventListener('pageshow', e => { if (e.persisted) resume(); });

  let scrolledByUser = false;
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'click', 'auxclick']) {
    document.addEventListener(type, e => {
      if (!visible() || !e.isTrusted || e.repeat || (type === 'auxclick' && e.button !== 1)) return;
      scrolledByUser = true;
      const anchor = type.endsWith('click') && !e.defaultPrevented &&
        e.target.closest?.('a[data-download],a[data-social],a[data-discover]');
      const link = anchor?.dataset;
      const target = project && ['website', 'repository', 'app'].includes(link?.discover)
        ? 'discover:' + link.discover : link?.social ? 'social:' + link.social : link?.download;
      const sameTab = type === 'click' && !e.button && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey &&
        (!anchor?.target || anchor.target === '_self');
      record(true, false, target, sameTab && link?.product);
    }, { passive: true, capture: true });
  }
  window.addEventListener('scroll', () => {
    const distance = document.documentElement.scrollHeight - innerHeight;
    if (scrolledByUser && distance > 0 && scrollY >= distance / 2 && !visit.deep) record(true, true);
  }, { passive: true });
  resume();
}
startMetrics();
