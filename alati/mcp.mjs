// Podaci za MCP server (cloudflare/mcp). Pokretanje posle alati/pages.py: node alati/mcp.mjs
// Iz podataka strane upiti.html prenosi se samo ono što sme dalje: eBird (CC BY 4.0), nazivi i mesta.
// Stanište (Kritički spisak), slike i iNaturalist (CC BY-NC) ne ulaze. Skrivene vrste već nemaju nijedan broj.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import '../web/portal/upiti-logika.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (...name) => readFileSync(join(root, ...name), 'utf8').replace(/^\uFEFF/, '')
const PERIODS = ['godina', 'prolece', 'leto', 'jesen', 'zima', ...Array.from({ length: 12 }, (_, i) => String(i + 1))]

const source = read('rad', 'pages', 'upiti-podaci.js')
const site = JSON.parse(source.slice(source.indexOf('{')))
const english = {}
for (const line of read('podaci', 'prevod', 'imena.csv').trim().split(/\r?\n/).slice(1)) {
  const [id, , name] = line.split(',')
  if (!name || name.includes('"')) throw new Error('Naziv u imena.csv nije u očekivanom obliku: ' + line)
  english[id] = name
}
const data = {
  presek: site.presek,
  izdanje: site.izdanje,
  // Zbir prijava svih ptica se izostavlja, jer bi razlika do zbira vrsta bila broj prijava skrivenih.
  polja: site.polja.map(([id, lon, lat, share, place, side, , lists]) => [id, lon, lat, share, place, side, Array(12).fill(0), lists]),
  vrste: site.vrste.map(([id, name, latin, , , flat]) => [id, name, latin, '', '', flat]),
  skrivene: site.skrivene.map(([id, name, latin, reason]) => [id, name, latin, reason]),
}
data.engleski = Object.fromEntries([...data.vrste, ...data.skrivene].map(([id]) => {
  if (!english[id]) throw new Error('Nema engleskog naziva: ' + id)
  return [id, english[id]]
}))
const q = globalThis.Upiti(data)
data.provera = Object.fromEntries(PERIODS.map((p) => [p, q.calibration(p)]))

mkdirSync(join(root, 'rad', 'mcp'), { recursive: true })
writeFileSync(join(root, 'rad', 'mcp', 'podaci.json'), JSON.stringify(data) + '\n')
console.log(`MCP: ${data.vrste.length} vrsta, ${data.skrivene.length} skrivenih, ${data.polja.length} polja`)
