// Runs after `vite build`: writes each public page into dist as finished HTML (see src/prerender.jsx),
// plus app.html, the shell for signed-in pages (an outline of the app until it has loaded), and sitemap.xml.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const SITE = 'https://pulse-health-six-theta.vercel.app'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const server = fileURLToPath(new URL('../dist-ssr/', import.meta.url))
const { PAGES, boot, render } = await import(pathToFileURL(`${server}prerender.js`).href)
const manifest = JSON.parse(await readFile(`${dist}.vite/manifest.json`, 'utf8'))
const shell = await readFile(`${dist}index.html`, 'utf8')

const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** The page's own chunk and styles, so it is styled from the first paint and hydrates without waiting. */
function preloads(source) {
  const seen = new Set()
  const css = new Set()
  const walk = (key) => {
    if (seen.has(key) || !manifest[key] || manifest[key].isEntry) return // the entry is in index.html already
    seen.add(key)
    manifest[key].css?.forEach((file) => css.add(file))
    manifest[key].imports?.forEach(walk)
  }
  walk(source)
  const js = [...seen].map((key) => manifest[key].file)
  return [...[...css].map((file) => `<link rel="stylesheet" href="/${file}">`), ...js.map((file) => `<link rel="modulepreload" href="/${file}">`)].join('')
}

const SOURCES = { '/': 'src/pages/Landing.jsx', '/help': 'src/pages/Help.jsx', '/404': 'src/pages/NotFound.jsx' }

function set(html, pattern, value) {
  if (!pattern.test(html)) throw new Error(`index.html has no ${pattern}`)
  return html.replace(pattern, value)
}

const APP = ['src/lib/session.jsx', 'src/components/AppShell.jsx', 'src/pages/Home.jsx'].map(preloads).join('')
await writeFile(`${dist}app.html`, set(set(shell, /<\/head>/, `${[...new Set(APP.match(/<link[^>]+>/g))].join('')}</head>`),
  /<div id="root"><\/div>/, `<div id="root" data-boot>${boot()}</div>`))

for (const page of PAGES) {
  const url = page.path === '/404' ? null : `${SITE}${page.path}`
  let html = shell
  html = set(html, /<title>.*?<\/title>/, `<title>${escape(page.title)}</title>`)
  html = set(html, /(<meta name="description" content=")[^"]*/, `$1${escape(page.description)}`)
  html = set(html, /(<meta property="og:title" content=")[^"]*/, `$1${escape(page.title)}`)
  html = url
    ? set(set(html, /(<link rel="canonical" href=")[^"]*/, `$1${url}`), /(<meta property="og:url" content=")[^"]*/, `$1${url}`)
    : set(html, /\s*<link rel="canonical"[^>]*>/, '\n    <meta name="robots" content="noindex" />')
  html = set(html, /<\/head>/, `${preloads(SOURCES[page.path] ?? 'src/pages/Legal.jsx')}</head>`)
  html = set(html, /<div id="root"><\/div>/, `<div id="root">${await render(page.path)}</div>`)
  await writeFile(`${dist}${page.file}`, html)
  console.log(`pre-rendered ${page.path} -> ${page.file} (${Math.round(html.length / 1024)} KB)`)
}

const today = new Date().toISOString().slice(0, 10)
const urls = PAGES.filter((page) => !page.hidden)
  .map((page) => `  <url><loc>${SITE}${page.path}</loc><lastmod>${today}</lastmod><priority>${page.path === '/' ? '1.0' : '0.5'}</priority></url>`)
await writeFile(`${dist}sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)

await rm(`${dist}.vite`, { recursive: true, force: true })
await rm(server, { recursive: true, force: true })
