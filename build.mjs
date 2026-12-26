import {readFileSync, readdirSync, mkdirSync, writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {createHash} from 'node:crypto'

const assets = {
  'manifest.webmanifest':'application/manifest+json',
  'icon-180.png':'image/png',
  'icon-192.png':'image/png',
  'icon-512.png':'image/png'
}

function build() {
  const recipes = readdirSync('recipes').filter(f => f.endsWith('.json')).map(file => {
    const r = JSON.parse(readFileSync('recipes/' + file, 'utf8'))
    delete r.category
    if (!/^[a-z0-9-]+\.json$/.test(file) || !r.title ||
        !Object.keys(r.ingredients).length ||
        ![r.steps,r.notes,...Object.values(r.ingredients)].every(a =>
          Array.isArray(a) && a.every(s => typeof s === 'string')))
      throw Error('Check recipe format in ' + file)
    return {...r, id:file.slice(0,-5)}
  }).sort((a,b) => a.source.localeCompare(b.source))
  const read = f => readFileSync('web/' + f, 'utf8')
  const html = read('index.html')
    .replace('/* styles */', () => read('style.css'))
    .replace('/* recipes */', () => JSON.stringify(recipes).replaceAll('<','\\u003c'))
    .replace('/* app */', () => read('measures.js') + '\n' + read('app.js') + '\n' + read('accounts.js'))
  mkdirSync('dist',{recursive:true})
  writeFileSync('dist/index.html',html)
  const worker = read('sw.js')
  const version = createHash('sha256').update(html).update(worker)
  for (const file of Object.keys(assets)) {
    const bytes = readFileSync('web/' + file)
    version.update(file).update(bytes)
    writeFileSync('dist/' + file, bytes)
  }
  writeFileSync('dist/sw.js', worker
    .replace('__VERSION__',version.digest('hex'))
    .replace('__ASSETS__',JSON.stringify(['/', ...Object.keys(assets).map(f => '/' + f)])))
  console.log('Built',recipes.length,'recipes')
  return html
}
build()
if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 3000)
  process.env.LOCAL_BOOK_URL = 'http://127.0.0.1:' + port
  const {default:account} = await import('./api/account.mjs')
  createServer((req,res) => {
    try {
      const path = req.url.split('?')[0].slice(1)
      if (path === 'api/account') return account(req,res)
      res.setHeader('Cache-Control','no-cache')
      if (!path || path === 'index.html') {
        res.setHeader('Content-Type','text/html; charset=utf-8')
        return res.end(build())
      }
      if (path !== 'sw.js' && !Object.hasOwn(assets,path)) {
        res.writeHead(404)
        return res.end()
      }
      res.setHeader('Content-Type',assets[path] || 'text/javascript')
      res.end(readFileSync('dist/' + path))
    } catch(error) {
      console.error(error)
      res.writeHead(500, {'Content-Type':'text/plain'})
      res.end(String(error))
    }
  }).listen(port,'127.0.0.1',()=>console.log(process.env.LOCAL_BOOK_URL))
}
