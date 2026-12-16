import { expect, test } from '@playwright/test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join, relative, sep } from 'node:path'

// Serve only build files under a project prefix, with no index fallback outside it.
// This catches root-relative requests which the root Vite preview would accept.
test('project subpath can reopen offline from the manifest with all static assets cached', async ({
  page,
  context,
}) => {
  const prefix = '/babyfood/'
  const types: Record<string, string> = {
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.html': 'text/html; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.webmanifest': 'application/manifest+json',
  }
  const files = new Map<string, Buffer>()
  for (const entry of await readdir('dist', { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const file = join(entry.parentPath, entry.name)
    files.set(prefix + relative('dist', file).split(sep).join('/'), await readFile(file))
  }
  const server = createServer((request, response) => {
    const file = request.url === prefix ? prefix + 'index.html' : (request.url ?? '')
    const bytes = files.get(file)
    if (!bytes) return response.writeHead(404).end()
    response.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    })
    response.end(bytes)
  })
  server.listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('Missing test port')
    const base = 'http://127.0.0.1:' + address.port + prefix
    await page.goto(base)
    await expect(page.locator('.journal-hero')).toBeVisible()
    const state = await page.evaluate(async () => {
      const active = await navigator.serviceWorker.ready
      const ref = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href
      const manifest = await (await fetch(ref)).json()
      const cache = await Promise.all(
        (await caches.keys()).map(async (key) =>
          (await (await caches.open(key)).keys()).map((request) => new URL(request.url).pathname),
        ),
      )
      return {
        start: new URL(manifest.start_url, ref).href,
        manifestScope: new URL(manifest.scope, ref).href,
        scope: active.scope,
        cache: cache.flat().sort(),
      }
    })
    expect(state.scope).toBe(base)
    expect(state.manifestScope).toBe(base)
    expect(state.start).toBe(base)
    expect(state.cache).toEqual([...files.keys()].filter((f) => f !== prefix + 'sw.js').sort())
    await page.getByRole('button', { name: '한 끼 기록하기', exact: true }).tap()
    await page.getByPlaceholder('예) 소고기 애호박죽').fill('오프라인에서 다시 볼 한 끼')
    await page.getByRole('button', { name: '반쯤', exact: true }).tap()
    await page.getByRole('button', { name: '기록하기', exact: true }).tap()
    await expect(page.locator('.meal-card').filter({ hasText: '오프라인에서 다시 볼 한 끼' })).toBeVisible()
    await page.close()
    server.close()
    server.closeAllConnections()
    await context.setOffline(true)
    const reopened = await context.newPage()
    await reopened.goto(state.start)
    await expect(
      reopened.locator('.meal-card').filter({ hasText: '오프라인에서 다시 볼 한 끼' }),
    ).toBeVisible()
    await reopened.getByRole('navigation').getByText('레시피', { exact: true }).tap()
    await reopened.getByRole('button', { name: '토핑 이유식', exact: true }).tap()
    await expect(reopened.locator('.recipes-page .recipe-tile')).toHaveCount(17)
    const image = await reopened.evaluate(async () => {
      const dish = new Image()
      dish.src = './art/toppings.webp'
      await dish.decode()
      return dish.naturalWidth
    })
    expect(image).toBeGreaterThan(0)
  } finally {
    if (server.listening) server.close()
    server.closeAllConnections()
  }
})
