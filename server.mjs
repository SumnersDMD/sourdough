import { betterAuth } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import { randomBytes } from 'node:crypto'
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import pg from 'pg'

export async function connect(migrate = false) {
  const local = process.env.LOCAL_BOOK_URL && !process.env.VERCEL
  const origin = local ? process.env.LOCAL_BOOK_URL : process.env.BETTER_AUTH_URL
  let secret = process.env.BETTER_AUTH_SECRET
  let database
  if (local) {
    const { DatabaseSync } = await import('node:sqlite')
    const dir = process.env.BOOK_DATA || '.local'
    mkdirSync(dir,{recursive:true})
    const key = dir + '/secret'
    if (!existsSync(key)) writeFileSync(key,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})
    secret = readFileSync(key,'utf8')
    database = new DatabaseSync(dir + '/book.sqlite')
    database.exec('PRAGMA foreign_keys=ON')
  } else {
    if (!origin?.startsWith('https://') || new URL(origin).origin !== origin ||
        !process.env.DATABASE_URL || !secret || secret.length < 32) throw Error('Missing account configuration')
    database = new pg.Pool({connectionString:process.env.DATABASE_URL,max:3})
  }
  const options = {database,baseURL:origin,secret,emailAndPassword:{enabled:true,minPasswordLength:12},
    rateLimit:{enabled:true,storage:'database'}}
  async function query(sql,...args) {
    if (local) return database.prepare(sql).all(...args)
    let i = 0
    return (await database.query(sql.replaceAll('?',()=> '$' + ++i),args)).rows
  }
  if (local || migrate) {
    await (await getMigrations(options)).runMigrations()
    await query('CREATE TABLE IF NOT EXISTS personal_recipes (owner TEXT REFERENCES "user"(id) ON DELETE CASCADE, recipe TEXT, content TEXT NOT NULL, PRIMARY KEY(owner,recipe))')
  }
  return {auth:betterAuth(options),origin,query,close:()=>local ? database.close() : database.end()}
}
