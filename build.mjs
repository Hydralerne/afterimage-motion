import { cp, readFile, writeFile } from 'node:fs/promises'

const env = process.env
const address = env.SITE_URL || env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL ||
  env.CF_PAGES_URL || (env.NETLIFY && env.URL)
const source = new URL('./public/', import.meta.url)
const output = new URL('./dist/', import.meta.url)

let html = await readFile(new URL('index.html', source), 'utf8')
if (address) {
  const base = new URL(address.includes('://') ? address : 'https://' + address)
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password) {
    throw new Error('Use a public HTTP or HTTPS address for SITE_URL.')
  }
  base.search = base.hash = ''
  if (!base.pathname.endsWith('/')) base.pathname += '/'
  const image = new URL('og-image.png', base)
  html = html.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]+/g, (_, tag) => tag + image.href)
  html = html.replace('</title>', () => '</title>\n  <link rel="canonical" href="' + base.href +
    '">\n  <meta property="og:url" content="' + base.href + '">')
}
await cp(source, output, {recursive: true})
await writeFile(new URL('index.html', output), html)
console.log('Built static site in dist/')
