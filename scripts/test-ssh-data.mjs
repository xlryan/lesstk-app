import assert from 'node:assert/strict';
import test from 'node:test';
import { explain, json, sql } from '../src/ssh-data.mjs';

test('Plan rows, loop-aware time, and nested branches preserve the PostgreSQL hierarchy', () => {
  const output = explain(JSON.stringify([{
    'Planning Time': 0.201,
    'Execution Time': 7.251,
    Plan: {
      'Node Type': 'Nested Loop', 'Join Type': 'Inner', 'Actual Total Time': 7,
      'Total Cost': 44, 'Actual Rows': 4, 'Plan Rows': 5, 'Actual Loops': 1,
      Plans: [{
        'Node Type': 'Hash', 'Actual Total Time': 3, 'Actual Loops': 1,
        Plans: [{
          'Node Type': 'Seq Scan', Schema: 'public', 'Relation Name': 'orders',
          'Actual Total Time': 1.75, 'Actual Loops': 1
        }]
      }, {
        'Node Type': 'Index Scan', 'Relation Name': 'items', 'Index Name': 'items_pkey',
        'Actual Total Time': 0.125, 'Actual Loops': 4, 'Actual Rows': 1
      }, {
        'Node Type': 'Result', 'Actual Loops': 0
      }]
    }
  }]));
  assert.match(output, /Planning 0.201 ms.+Execution 7.251 ms/);
  assert.match(output, /█{12}  7 +Nested Loop \(Inner\).+est. rows 5.+rows\/loop 4/);
  assert.match(output, /├─ Hash/);
  assert.match(output, /│  └─ Seq Scan on public.orders/);
  assert.match(output, /0.5 +├─ Index Scan on items using items_pkey.+loops 4/);
  assert.match(output, /└─ Result.+never executed/);
  assert.doesNotMatch(output, /44|planner units/);
});

test('Estimates stay in cost units, with no invented duration or percentage', () => {
  const plan = { 'Node Type': 'Limit', 'Total Cost': 7.5, 'Plan Rows': 5,
    Plans: [{ 'Node Type': 'Index Scan', 'Relation Name': 'orders', 'Total Cost': 18 }] };
  const output = explain(JSON.stringify({ Plan: plan }));
  assert.match(output, /planner units/);
  assert.match(output, /█{5}·{7}  7.5 +Limit/);
  assert.match(output, /█{12}  18 +└─ Index Scan on orders/);
  assert.doesNotMatch(output, / ms|%/);
  assert.equal(explain(JSON.stringify(plan)), output);
  assert.match(explain(JSON.stringify([plan, plan])), /Plan 2/);
  assert.equal(explain('{"Node Type":"Result"}'), 'Result');
});

test('Plan validation catches invalid shapes and excessive depth', () => {
  for (const invalid of ['[]', '{}', 'not Unicode JSON', 'null', '{"Plan":{"Node Type":"foo","Plans":{}}}']) {
    assert.throws(() => explain(invalid), /plan|JSON/i);
  }
  let chain = { 'Node Type': 'Scan' };
  for (let i = 0; i < 50; i++) chain = { 'Node Type': 'Scan', Plans: [chain] };
  assert.throws(() => explain(JSON.stringify(chain)), /levels/);
});

test('SQL uses readable indentation, with clauses, joins, BETWEEN, and expressions', () => {
  const query = "select o.id,count(*),left(name,2) from orders o left outer join items i on i.id=o.id where id between 2 and 3 and o.state='new' group by o.id order by count(*) desc;";
  const pretty = sql(query);
  assert.equal(pretty, [
    'select', '  o.id,', '  count(*),', '  left(name, 2)', 'from orders o',
    'left outer join items i', '  on i.id=o.id', 'where id between 2 and 3',
    "  and o.state='new'", 'group by o.id', 'order by count(*) desc;'
  ].join('\n'));
  assert.equal(sql(pretty), pretty);
});

test('SQL preserves escaped quotes, dollar-quoted routines, identifiers and nested comments', () => {
  const fragments = [
    '"foo""where"', "'a   FROM, ''foo''\nbar'", "E'it\\'s  FROM'", "U&'d\\0061t'",
    "$body$\n  BEGIN\n    SELECT 1; -- SELECT\n  END;\n$body$", '$$   WHERE   $$',
    '/* do  /* nested    */  SELECT */', '-- from,   now()', "'a'\n  'b'",
    '中文', '$1::jsonb', 'col$tag$', 'ß', 'x::timestamp', ':limit'
  ];
  const source = 'select ' + fragments.slice(0, 6).join(',') + ', ' + fragments[6] +
    ' ' + fragments[7] + '\n' + fragments.slice(8).join(',') + ' from logs;';
  const pretty = sql(source);
  for (const literal of fragments) assert.ok(pretty.includes(literal), literal);
  assert.equal(sql(pretty), pretty);
  assert.match(sql('select 1 -- note\r\nfrom test;'), /-- note\nfrom test/);
  assert.match(sql("select 'one' 'two'"), /'one' 'two'/);
});

test('SQL supports CTEs, subqueries and multiple statements, and rejects truncated tokens', () => {
  const pretty = sql('WITH t AS (SELECT a,b FROM users) SELECT * FROM t; SELECT 1;');
  assert.match(pretty, /AS \(\n  SELECT\n    a,\n    b\n  FROM users\n\)\nSELECT/);
  assert.match(pretty, /FROM t;\n\nSELECT\n  1;/);
  for (const bad of ["select 'x", 'select "x', 'select $body$ hi', 'select /*', 'select (', 'select )', 'COPY x FROM STDIN;', '\\copy x']) {
    assert.throws(() => sql(bad));
  }
});

test('JSON and YAML outputs are individually copyable and round-trip as data', () => {
  const object = {
    service: 'api', ports: [3000, 3001], healthy: true, title: 'é / 目录',
    date: '2026-12-20', id: '0001', note: 'foo\nbar\n', enabled: 'false',
    nested: { workers: 2.5, token: null, html: '<strong>UI</strong>' }
  };
  const source = JSON.stringify(object);
  assert.equal(json(source, 'json'), JSON.stringify(object, null, 2));
  const yaml = json(source, 'yaml');
  assert.match(yaml, /date: '2026-12-20'/);
  assert.deepEqual(JSON.parse(json(yaml, 'json')), object);
  assert.match(json(yaml), /^JSON\n\{[\s\S]+\nYAML\nservice:/);
  assert.deepEqual(JSON.parse(json('service: api\nports: [3000, 3001]\nhealthy: true', 'json')),
    { service: 'api', ports: [3000, 3001], healthy: true });
  assert.deepEqual(JSON.parse(json('- name: one\n- name: two', 'json')), [{ name: 'one' }, { name: 'two' }]);
  assert.equal(json('{"__proto__":{"name":"demo"}}', 'json'), '{\n  "__proto__": {\n    "name": "demo"\n  }\n}');
});

test('YAML rejects duplicate keys, aliases, complex keys and unsupported conversions', () => {
  for (const invalid of ['k: 1\nk: 2', '{"k":0,"k":1}', 'a: [1,', 'foo', 'x: &a [1]\ny: *a',
    '? [one, two]\n: value', '---\na: a\n---\nb: b\n', 'val: .inf', 'a: !!custom test',
    '{"count":9007199254740993}', 'data: &root [*root]']) {
    assert.throws(() => json(invalid), undefined, invalid);
  }
  assert.throws(() => json('x: 3', 'xml'), /JSON or YAML/);
});

test('Tools bound input size and fail clearly on empty input', () => {
  for (const action of [explain, sql, json]) {
    assert.throws(() => action(' \n '), /Paste/);
    assert.throws(() => action('a'.repeat(100_001)), /100,000/);
  }
});
