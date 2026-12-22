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
