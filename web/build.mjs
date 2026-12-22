import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const out = '../outputs/ptice-20261217/'
const cli = './node_modules/@tailwindcss/cli/dist/index.mjs'
execFileSync(process.execPath, [cli, '-i', 'src/styles.css', '-o', out + 'baza.css', '--minify'], {
  stdio: 'inherit',
})
let fonts = ''
for (const font of ['source-sans-3', 'source-serif-4']) {
  const dir = 'node_modules/@fontsource-variable/' + font + '/'
  writeFileSync(out + font + '-LICENSE.txt', readFileSync(dir+'LICENSE','utf8').trimEnd()+'\n')
  for (const set of ['latin', 'latin-ext']) {
    const file = dir + 'files/' + font + '-' + set + '-wght-normal.woff2'
    const src = readFileSync(file).toString('base64')
    fonts +=
      '@font-face{font-family:' +
      font +
      ';font-display:swap;font-weight:200 900;src:url(data:font/woff2;base64,' +
      src +
      ') format("woff2");unicode-range:' +
      (set === 'latin' ? 'U+0000-00FF,U+2000-206F,U+20AC,U+2122' : 'U+0100-024F,U+1E00-1EFF') +
      '}'
  }
}
writeFileSync(out + 'baza.css', fonts + readFileSync(out + 'baza.css', 'utf8'))
const bundle = await build({
  metafile: true,
  entryPoints: ['src/main.tsx'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  supported: { 'template-literal': false },
  outfile: out + 'baza.js',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'eof',
})
const packages = new Set(['node_modules/tailwindcss','node_modules/shadcn'])
for (const path of Object.keys(bundle.metafile.inputs)) {
  if (!path.startsWith('node_modules/')) continue
  let dir = dirname(path)
  while (dir !== '.' && !existsSync(dir+'/package.json')) dir = dirname(dir)
  while (dir !== '.' && !JSON.parse(readFileSync(dir+'/package.json','utf8')).name)
    dir = dirname(dir)
  if (dir !== '.') packages.add(dir)
}
const notices = [...packages].sort().map(dir=>{
  const pkg = JSON.parse(readFileSync(dir+'/package.json','utf8'))
  const file = readdirSync(dir).find(x=>/^licen[sc]e(\.|$)/i.test(x))
  if (!file) throw new Error('Nedostaje licenca za '+dir)
  return pkg.name+' '+pkg.version+'\n'+readFileSync(dir+'/'+file,'utf8').trim()
})
writeFileSync(out+'THIRD-PARTY-LICENSES.txt',notices.join('\n\n')+'\n')
// Podatke u katalog upisuje baza.py. Bez nje ostaju već upisani podaci.
if (existsSync('../alati/baza.py')) execFileSync('python', ['../alati/baza.py'], { stdio: 'inherit' })
