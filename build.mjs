import {readFileSync, readdirSync, mkdirSync, writeFileSync} from 'node:fs'
import {createServer} from 'node:http'

function build() {
  const recipes = readdirSync('recipes').filter(f => f.endsWith('.json')).map(file => {
    const r = JSON.parse(readFileSync('recipes/' + file, 'utf8'))
    if (!/^[a-z0-9-]+\.json$/.test(file) || !r.title || !r.category ||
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
    .replace('/* app */', () => read('app.js'))
  mkdirSync('dist',{recursive:true})
  writeFileSync('dist/index.html',html)
  console.log('Built',recipes.length,'recipes')
  return html
}
build()
if (process.argv.includes('--serve')) {
  createServer((req,res) => {
    try {
      res.setHeader('Content-Type','text/html; charset=utf-8')
      res.end(build())
    } catch(error) {
      console.error(error)
      res.writeHead(500, {'Content-Type':'text/plain'})
      res.end(String(error))
    }
  }).listen(3000,'127.0.0.1',()=>console.log('http://127.0.0.1:3000'))
}
