import { load, dump, JSON_SCHEMA } from './ssh-yaml.mjs';

const INPUT_LIMIT = 100_000;
const OUTPUT_LIMIT = 1_000_000;

function checked(input, hint) {
  if (typeof input !== 'string' || !input.trim()) throw new Error(hint);
  if (input.length > INPUT_LIMIT) throw new Error('Use a sample of at most 100,000 characters.');
  return input.replace(/^\uFEFF/, '');
}

function bounded(output) {
  if (output.length > OUTPUT_LIMIT) throw new Error('The formatted result is too large. Try a smaller sample.');
  return output;
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });
const number = value => value > 0 && value < 0.001 ? '<0.001' : decimal.format(value);
const label = value => typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim() : '';

// PostgreSQL reports node time and rows as averages per loop. Child time is
// included in its parent and parallel workers can overlap. Never sum the bars.
export function explain(input) {
  const source = checked(input, 'Paste a PostgreSQL EXPLAIN (FORMAT JSON) result.');
  let parsed;
  try {
    parsed = JSON.parse(source);
  } catch {
    throw new Error('Use JSON output from EXPLAIN (FORMAT JSON), without psql headers or borders.');
  }
  const plans = Array.isArray(parsed) ? parsed : [parsed];
  if (!plans.length) throw new Error('The result contains no plans.');
  let count = 0;
  const blocks = plans.map((entry, i) => {
    const nodes = [];
    function visit(node, indent = '', branch = '', depth = 0) {
      if (depth > 48 || ++count > 500) throw new Error('Use a plan with up to 500 nodes and 48 levels.');
      if (!label(node?.['Node Type'])) throw new Error('Each plan node needs a PostgreSQL "Node Type".');
      const children = node.Plans ?? [];
      if (!Array.isArray(children)) throw new Error('Expected a "Plans" array of child nodes.');
      const loops = node['Actual Loops'] ?? 1;
      const time = node['Actual Total Time'];
      const total = finite(loops) && finite(time) && finite(time * loops) ? time * loops : null;
      nodes.push({ node, prefix: indent + branch, total });
      const next = indent + (branch === '' ? '' : branch === '└─ ' ? '   ' : '│  ');
      children.forEach((child, index) => visit(child, next, index === children.length - 1 ? '└─ ' : '├─ ', depth + 1));
    }
    visit(entry?.Plan ?? entry);

    const timed = nodes.some(row => finite(row.total));
    const metric = row => timed ? row.total : row.node['Total Cost'];
    const values = nodes.map(metric).filter(finite);
    const peak = Math.max(0, ...values);
    const headings = [];
    if (plans.length > 1) headings.push('Plan ' + (i + 1));
    if (finite(entry['Planning Time'])) headings.push('Planning ' + number(entry['Planning Time']) + ' ms');
    if (finite(entry['Execution Time'])) headings.push('Execution ' + number(entry['Execution Time']) + ' ms');
    const lines = [];
    if (headings.length) lines.push(headings.join('  ·  '));
    if (values.length) {
      lines.push(timed ? 'Inclusive time × loops (ms)' : 'Estimated total cost (planner units)');
      lines.push('Bars scale to the largest node. Parent and child values overlap.', '');
    }
    const measures = nodes.map(row => {
      const value = metric(row);
      if (!finite(value)) return '—';
      const width = value > 0 ? Math.max(1, Math.round(value / peak * 12)) : 0;
      return '█'.repeat(width) + '·'.repeat(12 - width) + '  ' + number(value);
    });
    const width = Math.max(...measures.map(text => text.length));
    nodes.forEach(({ node, prefix }, index) => {
      const name = [node.Schema, node['Relation Name']].map(label).filter(Boolean).join('.');
      let title = label(node['Node Type']);
      if (node['Join Type']) title += ' (' + label(node['Join Type']) + ')';
      if (name) title += ' on ' + name;
      if (label(node['Index Name'])) title += ' using ' + label(node['Index Name']);
      const detail = [];
      if (finite(node['Plan Rows'])) detail.push('est. rows ' + number(node['Plan Rows']));
      if (node['Actual Loops'] === 0) detail.push('never executed');
      else {
        if (finite(node['Actual Rows'])) detail.push('rows/loop ' + number(node['Actual Rows']));
        if (finite(node['Actual Loops'])) detail.push('loops ' + number(node['Actual Loops']));
      }
      const bar = values.length ? measures[index].padEnd(width) + '  ' : '';
      lines.push(bar + prefix + title + (detail.length ? '  ·  ' + detail.join('  ·  ') : ''));
    });
    return lines.join('\n');
  });
  return bounded(blocks.join('\n\n'));
}

// Tokenize quoted bodies as units. Whitespace inside literals, comments and
// function bodies stays byte-for-byte intact. SQL never leaves the browser.
const word = /[a-zA-Z_\u0080-\uffff][\w$\u0080-\uffff]*/y;
const dollar = /\$(?:[a-zA-Z_\u0080-\uffff][\w\u0080-\uffff]*)?\$/y;
const spaces = /[ \f\n\r\t\v]+/y;

function tokensOf(text) {
  const tokens = [];
  let pos = 0;
  while (pos < text.length) {
    spaces.lastIndex = pos;
    const gap = spaces.exec(text)?.[0] ?? '';
    pos += gap.length;
    if (pos === text.length) break;
    const start = pos;
    let kind = 'atom';
    let key = '';
    const ch = text[pos];
    const escaped = (ch === 'E' || ch === 'e') && text[pos + 1] === "'";
    const at = pattern => {
      pattern.lastIndex = start;
      return pattern.exec(text)?.[0];
    };
    const quotedTag = ch === '$' && at(dollar);
    const identifier = at(word);
    if (text.startsWith('--', pos)) {
      kind = 'line';
      pos += 2;
      while (pos < text.length && text[pos] !== '\n' && text[pos] !== '\r') pos++;
    } else if (text.startsWith('/*', pos)) {
      kind = 'block';
      let nesting = 1;
      pos += 2;
      while (pos < text.length && nesting) {
        if (text.startsWith('/*', pos)) { nesting++; pos += 2; }
        else if (text.startsWith('*/', pos)) { nesting--; pos += 2; }
        else pos++;
      }
      if (nesting) throw new Error('Close the block comment with */.');
    } else if (ch === "'" || ch === '"' || escaped) {
      kind = 'quote';
      if (escaped) pos++;
      const quote = text[pos++];
      let closed = false;
      while (pos < text.length) {
        const current = text[pos++];
        if (escaped && current === '\\') pos++;
        else if (current === quote) {
          if (text[pos] === quote) pos++;
          else { closed = true; break; }
        }
      }
      if (!closed) throw new Error('Close the quoted string or identifier.');
    } else if (quotedTag) {
      kind = 'quote';
      const closing = text.indexOf(quotedTag, pos + quotedTag.length);
      if (closing < 0) throw new Error('Close the dollar-quoted body with the same tag.');
      pos = closing + quotedTag.length;
    } else if (identifier) {
      key = identifier.toUpperCase();
      pos += identifier.length;
    } else {
      if (ch === '\\') throw new Error('Use a SQL statement without psql backslash commands.');
      pos++;
    }
    tokens.push({ raw: text.slice(start, pos), key, kind, gap });
  }
  return tokens;
}

const breaks = new Set(['FROM', 'WHERE', 'HAVING', 'LIMIT', 'OFFSET', 'FETCH', 'RETURNING',
  'VALUES', 'SET', 'UNION', 'INTERSECT', 'EXCEPT', 'WINDOW', 'USING']);
const joins = new Set(['LEFT', 'RIGHT', 'INNER', 'FULL', 'CROSS', 'NATURAL']);
const frame = (query, level) => ({ query, level, list: false, between: false });

export function sql(input) {
  const tokens = tokensOf(checked(input, 'Paste a PostgreSQL statement.'));
  const stack = [frame(true, 0)];
  let result = '';
  let previous;
  for (let index = 0; index < tokens.length; index++) {
    const current = tokens[index];
    const { raw, kind, key, gap } = current;
    const next = tokens[index + 1];
    const comment = kind === 'line' || kind === 'block';
    const prior = previous?.key;
    const last = previous?.raw;
    const level = stack.at(-1);
    let newline = /[\r\n]/.test(gap);
    let indent = level.level + Number(level.list);
    if (key === 'COPY' && (!previous || last === ';' || previous.kind === 'line' || previous.kind === 'block')) {
      throw new Error('COPY data streams are not supported. Paste a standalone query.');
    }
    if (raw === ')') {
      if (stack.length === 1) throw new Error('Remove the unmatched closing parenthesis.');
      if (stack.pop().query) {
        newline = true;
        indent = stack.at(-1).level + Number(stack.at(-1).list);
      }
    } else if (level.query && !comment && raw !== ';' && !(last === ':' && !gap)) {
      const join = (joins.has(key) && ['JOIN', 'OUTER', 'INNER', 'LEFT', 'RIGHT', 'FULL'].includes(next?.key))
        || (key === 'JOIN' && !joins.has(prior) && prior !== 'OUTER');
      const clause = breaks.has(key) || join || (['ORDER', 'GROUP'].includes(key) && next?.key === 'BY')
        || (key === 'SELECT' && prior !== 'DISTINCT') || (key === 'ON' && next?.raw !== '(');
      if (clause) {
        indent = level.level + Number(key === 'ON');
        newline = true;
        level.list = key === 'SELECT';
        level.between = false;
      } else if (level.list && (prior === 'SELECT' || last === ',')) {
        newline = true;
      } else if (key === 'BETWEEN') {
        level.between = true;
      } else if (key === 'AND' && level.between) {
        level.between = false;
      } else if (key === 'AND' || key === 'OR') {
        newline = true;
        indent = level.level + 1;
      }
    }
    if (raw === '(') {
      if (stack.length > 64) throw new Error('Use SQL with at most 64 nested parentheses.');
      stack.push(frame(['SELECT', 'WITH', 'VALUES'].includes(next?.key), indent + 1));
    }
    if (raw === ';') {
      level.list = false;
      level.between = false;
    }

    // Do not join tokens, and preserve newlines (adjacent SQL string literals
    // separated by a newline have different semantics than ones on one line).
    if (previous) {
      if (last === ';' && !comment && raw !== ';') result += '\n\n';
      else if (newline || previous.kind === 'line') result += '\n' + '  '.repeat(indent);
      else if (gap || (last === ',' && raw !== ')')) result += ' ';
    }
    result += raw;
    previous = current;
  }
  if (stack.length !== 1) throw new Error('Close the open parenthesis.');
  return bounded(result);
}

// Restrict YAML to one JSON-compatible document. Disallow anchors before
// expanding repeated references, and reject lossy numeric conversions.
function parseData(source) {
  let value;
  try {
    value = load(source, {
      schema: JSON_SCHEMA, maxDepth: 48,
      listener(event, state) {
        if (event !== 'close') return;
        if (state.anchor !== null) throw new Error('Expand YAML anchors and aliases before converting.');
        if (state.kind === 'mapping' || state.kind === 'sequence') {
          if (/^\s*:/.test(state.input.slice(state.position))) throw new Error('Use simple string keys for YAML mappings.');
        }
        if (typeof state.result === 'number' && (!Number.isFinite(state.result) ||
            (Number.isInteger(state.result) && !Number.isSafeInteger(state.result)))) {
          throw new Error('Quote large integers and non-finite numbers so their values stay intact.');
        }
      }
    });
  } catch (error) {
    if (error.mark) throw new Error('Line ' + (error.mark.line + 1) + ', column ' + (error.mark.column + 1) + ' — ' + error.reason + '.');
    throw error;
  }
  if (!value || typeof value !== 'object') throw new Error('Paste one JSON or YAML object or array.');
  // Avoid interpreting a valid JSON document differently as YAML.
  let native;
  try { native = JSON.parse(source); } catch { /* YAML */ }
  if (native && JSON.stringify(native) !== JSON.stringify(value)) {
    throw new Error('This document resolves differently in JSON and YAML. Quote ambiguous values.');
  }
  return value;
}

export function json(input, format = 'both') {
  const value = parseData(checked(input, 'Paste one JSON or YAML object or array.'));
  if (!['both', 'json', 'yaml'].includes(format)) throw new Error('Choose JSON or YAML.');
  const pretty = bounded(JSON.stringify(value, null, 2));
  if (format === 'json') return pretty;
  const yaml = bounded(dump(value, { indent: 2, noRefs: true, lineWidth: -1, forceQuotes: true }).trimEnd());
  if (format === 'yaml') return yaml;
  return bounded('JSON\n' + pretty + '\n\nYAML\n' + yaml);
}
