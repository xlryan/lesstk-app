// Tokenize only the restricted markup emitted by our templates. Never translate
// executable text, tool examples, user input, keyboard labels or URLs.
export const locales = {
  en:'English', 'zh-Hans':'简体中文', 'zh-Hant':'繁體中文', ja:'日本語',
  ko:'한국어', es:'Español', fr:'Français', de:'Deutsch'
};
const decode = s => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&');
export const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const literal = /^(?:\&nbsp;|MB|(?:(?:iOS|macOS|iPadOS|watchOS)(?: [\d.]+\+?)?(?:, | · |$))+(?:Apple silicon)?|lesstk|lesstk\.|Lesstk SSH|AI Server|What Happens Next\?|Mood|Lesstk Mood|Pick|Paper|TidySense|DevSweep|Quaver|Tendea|EasyRead|Bluesky|X|PDF|OCR|HDR|HEVC|RAW \+ JPEG|JSON|YAML|Mac|iPhone|iPad|App Store|TestFlight|Apple silicon|macOS|iOS|iPadOS|© 2026 lesstk|[a-zA-Z]|[\d., ]+(?:GB|MB|KB|fps|px)|\S+@\S+|https?:\/\/.*)$/;
export function productName(app, translate) {
  return literal.test(app.name) ? app.name : translate(app.name);
}
export function transform(html, translate, lang) {
  const languageNames = new Intl.DisplayNames([lang], {type:'language'});
  const display = new Map(Object.entries(locales).map(([id,label])=>[label,languageNames.of(id)]));
  function text(raw) {
    const key = decode(raw.trim());
    if (key.endsWith('watchOS 10+ remote')) return raw.replace('watchOS 10+ remote',escape(translate('watchOS 10+ remote')));
    const labels = key.split(', ');
    if (labels.every(label=>display.has(label))) {
      return labels.map(label=>escape(display.get(label))).join(/^(zh|ja)/.test(lang)?'、':', ');
    }
    if (!/[a-zA-Z]/.test(key) || literal.test(key)) return raw;
    return raw.replace(raw.trim(), () => escape(translate(key)));
  }
  function schema(value, field='') {
    if (Array.isArray(value)) return value.map(item => schema(item,field));
    if (value && typeof value==='object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,schema(v,k)]));
    if (typeof value === 'string' && ['name','text','headline','description'].includes(field) && !literal.test(value)) return translate(value);
    return value;
  }
  // Keep each feature statement together so translators can change the word order.
  html = html.replace(/<li><span><b>([^<]+)<\/b>([^<]*)<\/span>/g,
    (_, lead, rest) => '<li><span>' + lead + rest + '</span>');
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<(textarea|kbd|pre|code)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<[^>]+>|[^<]+/g, (part,protectedTag) => {
    if (protectedTag || part.startsWith('<!--')) return part;
    if (part.startsWith('<script')) return part.replace(/^(<script type="application\/ld\+json">)(.*)(<\/script>)$/,(_,a,json,b)=>a+JSON.stringify(schema(JSON.parse(json))).replaceAll('<','\\u003c')+b);
    if (!part.startsWith('<')) return text(part);
    const meta = /^<meta (?:name|property)="(?:(?:og|twitter):(?:title|description)|description)"/.test(part);
    return part.replace(/ (alt|aria-label|placeholder|content|title)="([^"]+)"/g,(match,name,s)=>
      (name==='content' && !meta) || s.includes('@') ? match : ' '+name+'="'+text(s)+'"');
  });
}

export const dynamic = [
  'Ready','Check input','Edited','Copied','Copy selection','Opening your mail app — thanks for your interest.',
  'Email','Interested in','any','Use a valid cron field and check the range and step.',
  'Check the timestamp, format and stream on this line.', 'Invalid YAML','Line','Column',
  'Paste a PostgreSQL EXPLAIN (FORMAT JSON) result.', 'Paste a PostgreSQL statement.',
  'Next 5 runs in UTC','Either day field can match. The month still has to match.',
  'Minutes','Hours','Days of the month','Months','Weekdays','Every day',
  'entry','entries','input order','without stream labels',
  'Owner','Group','Other','read','write','execute','none','Special bits','On directories, execute means search or traverse.',
  'Plan','Planning','Execution','Inclusive time × loops (ms)','Estimated total cost (planner units)',
  'Bars scale to the largest node. Parent and child values overlap.', 'est. rows','never executed','rows/loop','loops',
];
