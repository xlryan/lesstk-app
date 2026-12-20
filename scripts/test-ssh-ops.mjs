import assert from 'node:assert/strict'
import test from 'node:test'
import { cron, chmod, docker } from '../src/ssh-ops.mjs'

// Keep dates fixed and repeatable without exposing a second parameter to the UI.
function at(when, input) {
  const original = Date.now
  Date.now = () => Date.parse(when)
  try { return cron(input) } finally { Date.now = original }
}

test('cron previews exactly five future minutes and crosses midnight in UTC', () => {
  const runs = at('2026-12-31T23:58:00Z', '* * * * *').split('\n').slice(-5)
  assert.deepEqual(runs, [
    'Thu  2026-12-31  23:59',
    'Fri  2027-01-01  00:00',
    'Fri  2027-01-01  00:01',
    'Fri  2027-01-01  00:02',
    'Fri  2027-01-01  00:03',
  ])
})

test('cron supports steps, names, duplicate values, lists and Sunday aliases', () => {
  const weekdays = at('2026-12-18T17:45:12Z', '*/15 9-17 * dEc,Jan Mon-fRI')
  assert.match(weekdays, /Every 15 minutes during hours 09–17 UTC/)
  assert.match(weekdays, /Mon  2026-12-21  09:00/)
  assert.match(weekdays, /Mon  2026-12-21  10:00/)
  assert.equal(cron('10,0,10 * * * 0,7'), cron('0,10 * * * Sun'))
  assert.match(at('2024-01-31T23:00:00Z', '0-59/13 0,3 * * *'), /Thu  2024-02-01  00:52/)
})

test('cron applies the Unix day rule and handles impossible dates and leap years', () => {
  assert.match(at('2025-01-31T15:00Z', '0 0 31 FEB Mon'), /Mon  2025-02-03  00:00/)
  assert.match(at('2025-01-31T15:00Z', '0 0 1 FEB Mon'), /Sat  2025-02-01  00:00/)
  assert.match(at('2025-01-31T15:00Z', '0 0 */2 FEB Mon'), /Mon  2025-02-17  00:00/)
  assert.match(at('2096-02-29T01:00Z', '0 0 29 feb *'), /2104-02-29/)
  assert.throws(() => cron('0 0 31 4 *'), /No matching/)
  assert.throws(() => cron('0 0 30 FEB *'), /No matching/)
})

test('cron rejects invalid and ambiguous syntax', () => {
  for (const bad of ['', '0 0 1 1', '*/0 * * * *', '*, 2 * * *', '60 * * * *', '* 24 * * *', '* * 0 * *', '* * * 13 *', '* * * * 8', '* * * * 2-1', '* * * FEBX sun', '0 0 1 1 * /command', '*/2/2 * * * *', '5/2 * * * *', '0 0 ? * *', '*'.repeat(513)]) {
    assert.throws(() => cron(bad), Error, bad)
  }
})

test('chmod reads leading file type, assignment, sticky, setuid and setgid bits', () => {
  assert.equal(chmod('drwxr-s---'), chmod('2750'))
  assert.equal(chmod('u=rwx,g=rxs,o='), chmod('02750'))
  assert.equal(chmod('a=rw'), chmod('0o666'))
  assert.equal(chmod('a='), chmod('000'))
  assert.equal(chmod('ug=rs,o=t'), chmod('r-Sr-S--T'))
  assert.match(chmod('7000'), /--S--S--T/)
  assert.match(chmod('1755'), /rwxr-xr-t/)
  for (const invalid of ['', '88', '89a', '787', '10000', 'rwsrwt---', 'u+rw', 'u=rw', 'u=rw,g=,o=s', 'u=t,g=r,o=x', 'a=r,g=w']) {
    assert.throws(() => chmod(invalid), Error, invalid)
  }
})

test('all 4096 chmod modes round trip through both symbolic forms', () => {
  for (let i = 0; i < 4096; i++) {
    const rendered = chmod(i.toString(8).padStart(3, '0'))
    const [first, second] = rendered.split('\n')
    assert.equal(chmod(first.slice(-9)), rendered)
    assert.equal(chmod(second), rendered)
  }
})

test('docker preserves input order, nanoseconds, nested lines and unlabeled streams', () => {
  const lines = [
    JSON.stringify({log: 'Started\n', stream: 'stdout', time: '2026-12-01T09:00:00.123456789Z'}),
    JSON.stringify({log: '\x1b[31mWait\x1b[0m\r\nAgain\n', stream: 'stderr', time: '2026-12-01T09:00:12.5+01:00'}),
    '2026-12-01T00:00:00-02:00  <server> online',
  ]
  const result = docker(lines.join('\r\n'))
  assert.match(result, /3 entries · UTC · input order · 1 stdout · 1 stderr · 1 without stream labels/)
  assert.match(result, /2026-12-01 09:00:00\.123456789  stdout  Started\n2026-12-01 08:00:12\.5  stderr  Wait\n    │ Again\n2026-12-01 02:00:00 +<server> online$/)
  assert.match(docker('2026-01-01T00:01:02.000000000Z OK'), /00:01:02\.000000000 /)
})

test('docker identifies the bad line and bounds work', () => {
  const valid = '2026-12-01T00:00:00Z online\n'
  for (const invalid of ['{}', 'unsupported', '{', '2026-02-29T00:00:00Z invalid', '2026-01-01T26:00:00Z invalid', '{"stream":"stdout","log":"missing time"}', '2026-05-01T12:00:00 no zone']) {
    assert.throws(() => docker(valid + invalid), /Line 2/)
  }
  assert.throws(() => docker('  \n '), /Paste/)
  assert.throws(() => docker('x'.repeat(100001)), /100,000/)
  assert.throws(() => docker('x\n'.repeat(5001)), /5,000/)
})
