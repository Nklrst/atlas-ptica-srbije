// Pravi MCP klijent protiv pravog servera, bez mreže. Pre toga: python -B alati/pages.py, node alati/mcp.mjs, npm ci.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { handler } from './server.js'
import { PERIODS } from './odgovori.js'

const load = (name) => {
  const text = readFileSync(new URL('../../rad/' + name, import.meta.url), 'utf8')
  return JSON.parse(text.slice(text.indexOf('{')).trim().replace(/;$/, ''))
}
const data = load('mcp/podaci.json'), site = load('pages/upiti-podaci.js')
const { fetch: serve, warm } = handler(data)
await warm()
const fetch = (url, init) => serve(new Request(url, init))
async function connect(mode) {
  const client = new Client({ name: 'proba', version: '1' }, { versionNegotiation: { mode } })
  await client.connect(new StreamableHTTPClientTransport(new URL('https://mcp.atlasptica.org/mcp'), { fetch }))
  return client
}
const client = await connect('auto')
const ask = async (name, args, on = client) => {
  const r = await on.callTool({ name, arguments: args })
  return { error: !!r.isError, text: r.content[0].text }
}

test('novi i stariji klijenti vide istih pet alata samo za čitanje', async () => {
  const old = await connect('legacy')
  const lists = await Promise.all([client, old].map(async (c) => (await c.listTools()).tools))
  assert.deepEqual(lists[0].map((t) => t.name), lists[1].map((t) => t.name))
  assert.equal(lists[0].length, 5)
  for (const t of lists[0]) {
    assert.ok(t.title && t.description && t.name.length <= 64)
    assert.equal(t.annotations.readOnlyHint, true)
  }
  const question = ['birds_in_square', { square: 'Beograd' }]
  assert.deepEqual(await ask(...question, old), await ask(...question))
  await old.close()
})
test('odgovor nosi pouzdanost, ograničenja, izvor i vezu ka sajtu', async () => {
  for (const [name, args] of [['birds_in_square', { square: 'Belgrade', period: 'winter' }], ['unexpected_gaps', { species: 'vodomar' }],
    ['squares_with_both_species', { species_a: 'PS-0215', species_b: 'Merops apiaster' }], ['compare_squares', { square_a: '59-181', square_b: '61-179' }]]) {
    const r = await ask(name, args)
    assert.equal(r.error, false, r.text)
    for (const part of ['Reliability: ', 'Limits: ', '10.15468/aomfnb', 'CC BY 4.0', 'https://atlasptica.org/upiti.html#upit=']) assert.ok(r.text.includes(part), name + ' ' + part)
  }
})
test('skrivena vrsta nema nijedan broj, ni u podacima ni u odgovoru', async () => {
  assert.deepEqual(data.skrivene, site.skrivene)
  assert.ok(data.polja.every((c) => c[6].every((n) => n === 0)), 'zbir svih ptica bi odao skrivene')
  const answers = await Promise.all(data.skrivene.flatMap(([id]) => [ask('unexpected_gaps', { species: id }), ask('squares_with_both_species', { species_a: 'PS-0215', species_b: id })]))
  for (const { text } of answers) {
    assert.match(text, /hidden for protection|merged with a related species/)
    assert.doesNotMatch(text, /\d+-\d{3}\b|checklists|recorded in \d/)
  }
  // Spiskovi po poljima ne pominju nijednu skrivenu vrstu.
  const names = data.skrivene.map(([, name]) => ' / ' + name + ':')
  for (const [id] of data.polja) {
    const { text } = await ask('birds_in_square', { square: id, limit: 300 })
    assert.equal(names.find((n) => text.includes(n)), undefined, id)
  }
})
test('ne prenosi se ništa iz knjiga ni sa iNaturalista', () => {
  assert.deepEqual(Object.keys(data).sort(), ['engleski', 'izdanje', 'polja', 'presek', 'provera', 'skrivene', 'vrste'])
  assert.ok(data.vrste.every((v) => v.length === 6 && v[3] === '' && v[4] === ''))
})
test('brojevi su isti kao na sajtu, a provera je izračunata za svaki period', () => {
  assert.deepEqual(data.vrste.map((v) => [v[0], v[5]]), site.vrste.map((v) => [v[0], v[5]]))
  assert.deepEqual(data.polja.map((c) => [c[0], c[7]]), site.polja.map((c) => [c[0], c[7]]))
  const q = globalThis.Upiti(site)
  for (const [period] of Object.values(PERIODS)) assert.deepEqual(data.provera[period], q.calibration(period), period)
})
test('loš upit dobija objašnjenje, a ne grešku servera', async () => {
  for (const [name, args, part] of [['unexpected_gaps', { species: 'tit' }, /more than one species.*PS-0252/], ['unexpected_gaps', { species: 'pingvin' }, /find_species_or_square/],
    ['birds_in_square', { square: 'Bela Crkva', period: 'spring' }, /^Square Bela Crkva \[64-179\]/], ['find_species_or_square', { latitude: 48.2, longitude: 16.4 }, /outside/],
    ['find_species_or_square', {}, /query/], ['compare_squares', { square_a: '59-181', square_b: '59-181' }, /two different/], ['birds_in_square', { square: '59-181', period: 'yesterday' }, /period/]]) {
    const r = await ask(name, args)
    assert.match(r.text, part)
    assert.equal(r.error, name !== 'birds_in_square' || args.period === 'yesterday')
  }
})
test('adresa: pregledač ide na uputstvo, prevelik i nepoznat zahtev se odbija', async () => {
  const at = (path, init) => serve(new Request('https://mcp.atlasptica.org' + path, init))
  assert.equal((await at('/mcp', { headers: { accept: 'text/html' } })).headers.get('location'), 'https://atlasptica.org/en-mcp.html')
  assert.equal((await at('/')).status, 302)
  assert.equal((await at('/nema')).status, 404)
  assert.equal((await at('/mcp', { method: 'OPTIONS' })).headers.get('access-control-allow-origin'), '*')
  const big = await at('/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ x: 'a'.repeat(70000) }) })
  assert.equal(big.status, 413)
})
