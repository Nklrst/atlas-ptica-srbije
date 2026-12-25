// Pet alata, svi samo za čitanje. Opisi kažu šta alat radi, bez uputstava agentu.
import { InMemoryTransport, McpServer, createMcpHandler, preloadSchemas } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { PERIODS, Problem, SITE, answers } from './odgovori.js'

const text = (about) => z.string().trim().min(1).max(100).describe(about)
const period = z.enum(Object.keys(PERIODS)).default('year').describe('Season or month. Records are totals for 2000–2025.')
const limit = (n) => z.number().int().min(1).max(300).default(n).describe('How many rows to list.')
const species = text('Species ID such as PS-0215, or an English, Serbian or scientific name.')
const square = text('Square ID such as 59-181, or the name of the place the square is named after.')

const TOOLS = [
  ['find_species_or_square', 'Find a species or map square',
    'Looks up bird species by English, Serbian or scientific name, and atlas squares (about 27 × 28 km) by place name or coordinates in Serbia. Returns IDs for the other tools.',
    { query: text('Species or place name.').optional(), latitude: z.number().min(-90).max(90).optional(), longitude: z.number().min(-180).max(180).optional() }, 'find'],
  ['birds_in_square', 'Birds recorded in a square',
    'Lists bird species recorded on eBird checklists in one square of Serbia for a season or month, with the share of checklists, the number of checklists and a reliability rating.',
    { square, period, limit: limit(40) }, 'inSquare'],
  ['unexpected_gaps', 'Where a species is unexpectedly missing',
    'For one bird species, lists squares of Serbia where it has no eBird record although surrounding squares and the number of checklists suggest it should. Useful for choosing where to survey. Results are leads, not proof of absence.',
    { species, period }, 'missing'],
  ['squares_with_both_species', 'Where two species were both recorded',
    'For two bird species, counts and lists the squares of Serbia where both have eBird records, and where only one or neither does.',
    { species_a: species, species_b: species, period, limit: limit(25) }, 'together'],
  ['compare_squares', 'Compare birds of two squares',
    'Compares the bird species recorded in two squares of Serbia and separates clear differences from those that may only reflect fewer checklists.',
    { square_a: square, square_b: square, period, limit: limit(25) }, 'compare'],
]

// Po jedan poziv svakog alata, za pripremu.
const WARM = [['find_species_or_square', { query: 'senica' }], ['birds_in_square', { square: '61-179' }], ['unexpected_gaps', { species: 'PS-0215' }],
  ['squares_with_both_species', { species_a: 'PS-0215', species_b: 'PS-0214' }], ['compare_squares', { square_a: '59-181', square_b: '61-179' }]]

export function handler(data) {
  const run = answers(data)
  const tools = TOOLS.map(([name, title, description, shape, key]) => [name,
    { title, description, inputSchema: z.object(shape), annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
    (input) => {
      try {
        return { content: [{ type: 'text', text: run[key](input) }] }
      } catch (e) {
        if (!(e instanceof Problem)) throw e
        return { content: [{ type: 'text', text: e.message }], isError: true }
      }
    }])
  const create = () => {
    const server = new McpServer(
      { name: 'atlas-ptica-srbije', title: 'Bird Atlas of Serbia', version: '1.0.0', websiteUrl: SITE + 'en-index.html', icons: [{ src: SITE + 'apple-touch-icon.png', mimeType: 'image/png', sizes: ['180x180'] }] },
      { capabilities: { tools: { listChanged: false } },
        instructions: 'Bird records in Serbia from eBird, by square (about 27 × 28 km) and month, 2000–2025. Records reflect observer effort, not bird numbers. Each answer states its reliability, limits and source. Locations of sensitive species are hidden.' })
    for (const t of tools) server.registerTool(...t)
    return server
  }
  const mcp = createMcpHandler(create, { maxRequestBodySize: 65536, maxSubscriptions: 1, onerror() {} })

  // Javni podaci bez prijave, pa sme da pita svaki sajt. Sadržaj pitanja se nigde ne beleži.
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Access-Control-Max-Age': '86400' }
  // Prvi upit u novom procesu troši oko 30 ms procesora, najviše na pripremu koda, a besplatan plan dozvoljava 10 ms.
  // Pokretanje ima svoju granicu od jedne sekunde, pa se priprema obavi tada i prvi upit padne na oko 11 ms, a svaki sledeći na 1 do 3. Mreža tu nije dozvoljena, zato prenos kroz memoriju.
  async function warm() {
    preloadSchemas()
    const [near, far] = InMemoryTransport.createLinkedPair()
    const server = create()
    await server.connect(far)
    await near.start()
    let id = 0
    const ask = (method, params) => new Promise((done) => {
      near.onmessage = done
      near.send({ jsonrpc: '2.0', id: ++id, method, params })
    })
    await ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'priprema', version: '1' } })
    await near.send({ jsonrpc: '2.0', method: 'notifications/initialized' })
    await ask('tools/list', {})
    for (const [name, args] of WARM) await ask('tools/call', { name, arguments: args })
    await server.close()
  }

  async function serve(request) {
    const { pathname } = new URL(request.url)
    if (pathname !== '/mcp') return pathname === '/' ? Response.redirect(SITE + 'en-mcp.html', 302) : new Response('Not found. The MCP endpoint is /mcp', { status: 404 })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    // Adresa otvorena u pregledaču vodi na uputstvo.
    if (request.method === 'GET' && request.headers.get('accept')?.includes('text/html')) return Response.redirect(SITE + 'en-mcp.html', 302)
    const answer = await mcp.fetch(request)
    const out = new Response(answer.body, answer)
    for (const [k, v] of Object.entries(CORS)) out.headers.set(k, v)
    out.headers.set('X-Content-Type-Options', 'nosniff')
    return out
  }
  return { fetch: serve, warm }
}
