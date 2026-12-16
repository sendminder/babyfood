import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'

const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((item) => item.isFile() && item.name !== 'sw.js')
  .map((item) => (item.parentPath + '/' + item.name).replaceAll('\\', '/').replace(/^dist\//, ''))
  .sort()
const hash = createHash('sha256')
for (const f of files) hash.update(f).update(await readFile('dist/' + f))
const source = await readFile('scripts/sw.js', 'utf8')
const version = hash.update(source).digest('hex').slice(0, 16)
if (!source.includes('/*__FILES__*/') || !source.includes('__VERSION__'))
  throw new Error('Missing service worker placeholders')
await writeFile(
  'dist/sw.js',
  source
    .replace('__VERSION__', version)
    .replace('/*__FILES__*/', () => files.map((f) => JSON.stringify(f)).join(',')),
)
console.log(`Offline cache ${version}, ${files.length} files`)
