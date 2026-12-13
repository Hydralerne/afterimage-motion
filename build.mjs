import { cp, readFile, writeFile } from 'node:fs/promises'

const env = process.env
const address = env.SITE_URL || env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL ||
  env.CF_PAGES_URL || (env.NETLIFY && env.URL) || 'https://motion.opsh.io'
const source = new URL('./public/', import.meta.url)
const output = new URL('./dist/', import.meta.url)
const base = new URL(address.includes('://') ? address : 'https://' + address)
if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password) {
  throw new Error('Use a public HTTP or HTTPS address for SITE_URL.')
}
base.search = base.hash = ''
if (!base.pathname.endsWith('/')) base.pathname += '/'
const image = new URL('/og-image.png', base)
await cp(source, output, {recursive: true})
for (const file of ['index.html','message.html']) {
  let html = await readFile(new URL(file, source), 'utf8')
  html = html.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]+/g, (_, tag) => tag + image.href)
  if (file === 'index.html') {
    html = html.replace('</title>', () => '</title>\n  <link rel="canonical" href="' + base.href +
      '">\n  <meta property="og:url" content="' + base.href + '">')
  }
  await writeFile(new URL(file, output), html)
}
console.log('Built Afterimage assets in dist/')
