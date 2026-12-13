import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { messages, privateHeaders } from './messages.mjs'

const port = Number(process.env.PORT || 5173)
const local = process.argv.includes('--local')
const host = local ? '127.0.0.1' : '0.0.0.0'
const built = !local && existsSync(new URL('./dist/index.html', import.meta.url))
const root = new URL(built ? './dist/' : './public/', import.meta.url)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

const server = createServer(async (request, response) => {
  const reply = (status, message) => response.writeHead(status, { 'Content-Type': 'text/plain' }).end(message)
  const path = request.url.split('?')[0]
  if (path.startsWith('/api/')) {
    try {
      await messages(request, response, path)
    } catch (error) {
      console.error('Message storage failed', error.code || error.name)
      if (!response.headersSent) reply(503, 'Message storage unavailable.')
    }
    return
  }
  if (!['GET', 'HEAD'].includes(request.method)) return reply(405, 'Method not allowed')
  const viewer = /^\/[\w-]{22}\/?$/.test(path)
  const name = path === '/' ? 'index.html' : path === '/site' ? 'og-image.png' :
    viewer ? 'message.html' : path.slice(1)
  if (!/^([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(name)) return reply(404, 'Not found')
  const mime = types[extname(name)]
  if (!mime) return reply(404, 'Not found')
  try {
    const content = await readFile(new URL(name, root))
    if(name==='message.html') {
      privateHeaders(response)
      response.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    }
    response.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': content.length,
      'Cache-Control': viewer ? 'private, no-store' : 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    response.end(content)
  } catch {
    reply(404, 'Not found')
  }
})
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'Port '+port+' is already in use. Choose a different PORT.' : error.message)
  process.exitCode = 1
})
server.listen(port, host, () => console.log('Afterimage running at http://'+host+':'+server.address().port))
