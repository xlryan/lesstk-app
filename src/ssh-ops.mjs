// All three tools return plain text. Callers render it with textContent.
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const weekdays = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ')
const two = n => String(n).padStart(2, '0')

function field(text, label, min, max, names) {
  function value(token) {
    const index = names?.findIndex(name => name.toLowerCase() === token.toLowerCase()) ?? -1
    if (index >= 0) return min + index
    if (!/^\d+$/.test(token) || +token < min || +token > max) {
      throw new Error(`Invalid ${label} “${token}”. Use ${min}–${max}${names ? ' or ' + names[0] + '–' + names.at(-1) : ''}.`)
    }
    return +token
  }
  const values = new Set()
  for (const item of text.split(',')) {
    const [range, stepText, ...extra] = item.split('/')
    const step = stepText === undefined ? 1 : Number(stepText)
    if (extra.length || (stepText !== undefined && !/^\d+$/.test(stepText)) || !Number.isSafeInteger(step) || step < 1) {
      throw new Error(`Use a positive whole number for the ${label} step.`)
    }
    let start = min, end = max
    if (range !== '*') {
      const [left, right, ...rest] = range.split('-')
      start = value(left)
      end = right === undefined ? start : value(right)
      if (rest.length || end < start) throw new Error(`Use an ascending range for ${label}. Split a wraparound range at the end of the field.`)
      if (right === undefined && stepText !== undefined) throw new Error(`Use */n or a range such as ${min}-${max}/n for the ${label} step.`)
    }
    for (let n = start; n <= end; n += step) values.add(n)
  }
  if (names === weekdays && values.delete(7)) values.add(0)
  return [...values].sort((a, b) => a - b)
}

function ranges(values, format = String) {
  const parts = []
  for (let i = 0; i < values.length; i++) {
    const start = values[i]
    while (values[i + 1] === values[i] + 1) i++
    parts.push(format(start) + (start === values[i] ? '' : '–' + format(values[i])))
  }
  return parts.join(', ')
}

function schedule(mins, hours, days, mos, dows, either) {
  let time
  if (mins.length === 1 && hours.length === 1) time = `At ${two(hours[0])}:${two(mins[0])}`
  else {
    const step = mins[1]
    const regular = mins.length > 1 && 60 % step === 0 && mins.length === 60 / step && mins.every((n, i) => n === i * step)
    if (mins.length === 60) time = 'Every minute'
    else if (regular) time = `Every ${step} minutes`
    else time = `At minute${mins.length === 1 ? '' : 's'} ${ranges(mins, two)}`
    if (hours.length !== 24) time += ' during ' + (hours.length === 1 ? 'hour ' : 'hours ') + ranges(hours, two)
    else if (!regular) time += ' of every hour'
  }
  const dates = []
  if (days.length < 31) dates.push('day' + (days.length > 1 ? 's ' : ' ') + ranges(days) + ' of the month')
  if (dows.length < 7) dates.push(ranges(dows, n => weekdays[n]))
  const every = !dates.length || (either && dates.length < 2)
  const when = every ? 'every day' : 'on ' + dates.join(either ? ' or ' : ' and ')
  const period = mos.length === 12 ? '' : ' · Months ' + ranges(mos, n => months[n - 1])
  return `${time} UTC · ${when}${period}`
}

export function cron(input) {
  const words = input.length <= 512 ? input.trim().split(/\s+/) : []
  if (words.length !== 5) throw new Error('Enter a five-field cron expression up to 512 characters long. Use minute, hour, day of month, month and weekday.')
  const mins = field(words[0], 'minute', 0, 59)
  const hours = field(words[1], 'hour', 0, 23)
  const days = field(words[2], 'day of month', 1, 31)
  const mos = field(words[3], 'month', 1, 12, months)
  const dows = field(words[4], 'weekday', 0, 7, weekdays)
  // Vixie cron combines two restricted day fields with OR. A leading * (even */n) switches to AND.
  const either = !words[2].startsWith('*') && !words[4].startsWith('*')
  const now = Date.now()
  const date = new Date(now)
  date.setUTCHours(0, 0, 0, 0)
  const next = []
  // A 400-year Gregorian cycle bounds impossible dates and covers leap-day/weekday combinations.
  for (let i = 0; i <= 146097 && next.length < 5; i++, date.setUTCDate(date.getUTCDate() + 1)) {
    if (!mos.includes(date.getUTCMonth() + 1)) continue
    const day = days.includes(date.getUTCDate()), weekday = dows.includes(date.getUTCDay())
    if (either ? !(day || weekday) : !(day && weekday)) continue
    for (const h of hours) {
      for (const m of mins) {
        if (date.getTime() + (h * 60 + m) * 60000 <= now) continue
        next.push(`${weekdays[date.getUTCDay()]}  ${date.toISOString().slice(0, 10)}  ${two(h)}:${two(m)}`)
        if (next.length === 5) break
      }
      if (next.length === 5) break
    }
  }
  if (!next.length) throw new Error('No matching calendar date. Check the day of month, month and weekday.')
  const rule = either ? '\nEither day field can match. The month still has to match.' : ''
  return schedule(mins, hours, days, mos, dows, either) + rule + '\n\nNext 5 runs in UTC\n' + next.join('\n')
}

const roles = ['Owner', 'Group', 'Other']
const flags = ['setuid', 'setgid', 'sticky']
const rwx = ['read', 'write', 'execute']
const modeError = 'Use octal digits such as 0750, permissions such as rwxr-x--- or a full assignment such as u=rwx,g=rx,o=.'

function parseMode(text) {
  if (/^(?:0o|0)?[0-7]{3,4}$/i.test(text)) return parseInt(text.replace(/^0o/i, ''), 8)
  let bits = 0
  if (/^[-dlbcps]?[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(text)) {
    const s = text.slice(-9)
    for (let i = 0; i < 9; i++) {
      if (/[rwxts]/.test(s[i])) bits |= 1 << (8 - i)
      if (/[sStT]/.test(s[i])) bits |= 1 << (11 - Math.floor(i / 3))
    }
    return bits
  }
  const seen = new Set()
  for (const item of text.split(',')) {
    const parsed = /^([ugoa]+)=([rwxst]*)$/.exec(item.trim())
    if (!parsed) throw new Error(modeError)
    const users = parsed[1].replaceAll('a', 'ugo'), perms = parsed[2]
    if ((perms.includes('s') && !/[ug]/.test(users)) || (perms.includes('t') && !users.includes('o'))) {
      throw new Error('Use s for the owner or group and t for others.')
    }
    for (const user of users) {
      if (seen.has(user)) throw new Error('Assign each class once. Use u=, g= and o= or combine classes with identical permissions.')
      seen.add(user)
      const i = 'ugo'.indexOf(user)
      for (const [k, p] of ['r', 'w', 'x'].entries()) if (perms.includes(p)) bits |= 1 << (8 - 3 * i - k)
      if (perms.includes(i === 2 ? 't' : 's')) bits |= 1 << (11 - i)
    }
  }
  if (seen.size !== 3) throw new Error('Include all three classes. Use an empty assignment such as o= for no permissions.')
  return bits
}

export function chmod(input) {
  if (input.length > 128) throw new Error(modeError)
  const bits = parseMode(input.trim())
  const special = [], lines = [], assignments = []
  let symbolic = ''
  for (let i = 0; i < 3; i++) {
    const enabled = (bits >> (6 - 3 * i)) & 7
    const flag = i === 2 ? 't' : 's'
    const hasFlag = !!(bits & (1 << (11 - i)))
    const triple = ['r', 'w', 'x'].map((c, k) => enabled & (4 >> k) ? c : '-')
    assignments.push('ugo'[i] + '=' + triple.join('').replaceAll('-', '') + (hasFlag ? flag : ''))
    const names = rwx.filter((_, k) => enabled & (4 >> k))
    if (hasFlag) {
      special.push(flags[i])
      triple[2] = enabled & 1 ? flag : flag.toUpperCase()
    }
    symbolic += triple.join('')
    lines.push(`${roles[i]}  ${triple.join('')}  ${names.join(', ') || 'none'}`)
  }
  const octal = bits.toString(8).padStart(3, '0')
  return [`${octal}  ·  ${symbolic}`, assignments.join(','), '', ...lines, '', 'Special bits  ' + (special.join(', ') || 'none'),
    'On directories, execute means search or traverse.'].join('\n')
}

// Keep the fractional digits from Docker's RFC3339Nano timestamps, even beyond JS milliseconds.
function utcStamp(time, line) {
  const m = typeof time === 'string' && /^(\d{4})-(\d\d)-(\d\d)T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,9})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(time)
  const instant = m && Date.parse(time.slice(0, 19) + m[6])
  if (!m || !Number.isFinite(instant) || new Date(time.slice(0, 10) + 'T00:00:00Z').getUTCDate() !== +m[3]) {
    throw new Error(`Line ${line} needs a valid RFC 3339 timestamp with a time zone.`)
  }
  return new Date(instant).toISOString().slice(0, 19).replace('T', ' ') + (m[5] ?? '')
}

export function docker(input) {
  if (input.length > 100000) throw new Error('Paste up to 100,000 characters at a time.')
  const rows = input.trimEnd().split(/\r?\n/)
  if (rows.length > 5000) throw new Error('Paste up to 5,000 log entries at a time.')
  let out = 0, err = 0
  const records = []
  for (const [index, row] of rows.entries()) {
    const line = index + 1
    const text = row.trimStart()
    if (!text) continue
    let stream = '', time, log
    if (text.startsWith('{')) {
      let obj
      try { obj = JSON.parse(text) } catch { throw new Error(`Line ${line} needs one complete JSON object. Escape newlines inside log strings.`) }
      log = obj.log
      stream = obj.stream
      time = obj.time
      if (typeof log !== 'string' || !['stdout', 'stderr'].includes(stream)) {
        throw new Error(`Line ${line} needs a Docker log string and a stdout or stderr stream.`)
      }
      if (stream === 'stdout') out++
      else err++
    } else {
      const match = /^(\S+)(?:[ \t](.*))?$/.exec(text)
      if (!match || !/^\d{4}-/.test(text)) throw new Error(`Line ${line} needs Docker json-file data or the output of docker logs --timestamps.`)
      time = match[1]
      log = match[2] ?? ''
    }
    const stamp = utcStamp(time, line)
    // Remove console color codes and show embedded lines as continuations of their record.
    const message = log.replace(/\r?\n$/, '').replace(/\x1b\[[0-9;:]*m/g, '').replace(/\r\n?|\n/g, '\n    │ ').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '�')
    records.push(`${stamp}  ${stream || '      '}  ${message}`)
  }
  if (!records.length) throw new Error('Paste Docker json-file entries or lines from docker logs --timestamps.')
  const counts = [`${records.length} ${records.length === 1 ? 'entry' : 'entries'}`, 'UTC', 'input order']
  if (out || err) counts.push(`${out} stdout`, `${err} stderr`)
  if (out + err < records.length) counts.push(`${records.length - out - err} without stream labels`)
  return counts.join(' · ') + '\n\n' + records.join('\n')
}
