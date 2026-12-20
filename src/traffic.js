export function automated(ua) {
  return !ua?.trim() || /bot\b|bot[-_\d]|crawler|spider|slurp|headless|lighthouse|pagespeed|phantomjs|playwright|puppeteer|selenium|facebookexternalhit|facebookcatalog|meta-external|preview|monitoring|uptime|pingdom|curl\/|wget\/|python-|go-http-client|httpclient|scrapy|bytespider|chatgpt-user|claude-user|perplexity-user|googleother|google-inspectiontool|yandex|bingpreview/i.test(ua);
}
