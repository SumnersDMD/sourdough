import {connect} from '../server.mjs'

let connection
async function readBody(req) {
  if (req.body !== undefined) return req.body
  let raw = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 32000) return null
  }
  return JSON.parse(raw)
}

export default async function account(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Content-Type','application/json')
  function reply(status,data) {
    res.statusCode = status
    res.end(JSON.stringify(data))
  }
  try {
    if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json')
      return reply(400,{error:'Invalid request.'})
    connection ??= connect().catch(error=>{connection=null; throw error})
    const {origin,auth,query} = await connection
    if (req.headers.origin !== origin) return reply(403,{error:'Open the app at its configured address.'})
    const data = await readBody(req).catch(()=>null)
    if (!data || JSON.stringify(data).length > 32000) return reply(400,{error:'Invalid request.'})
    const {action,email,password,recipe,notes,amounts} = data
    const headers = new Headers({origin,'content-type':'application/json',cookie:req.headers.cookie || '',
      'user-agent':req.headers['user-agent'] || '', 'x-forwarded-for':process.env.VERCEL ?
        req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress : req.socket.remoteAddress})
    if (['register','login','logout'].includes(action)) {
      const path = {register:'sign-up/email',login:'sign-in/email',logout:'sign-out'}[action]
      const result = await auth.handler(new Request(origin+'/api/auth/'+path,{
        method:'POST', headers,body:JSON.stringify(action==='logout'?{}:{email,password,name:'Baker'})
      }))
      if (!result.ok) return reply(result.status,{error:result.status===429?'Too many attempts. Try again later.':
        action==='register'?'Could not create account. Check the email or try signing in.':'Could not sign in. Check your email and password.'})
      res.setHeader('Set-Cookie',result.headers.getSetCookie())
      return reply(200,{ok:true})
    }
    const session = await auth.api.getSession({headers})
    if (!session) return reply(401,{error:'Sign in again to continue.'})
    const {id,email:address} = session.user
    if (action==='load') {
      const rows = await query('SELECT recipe,content FROM personal_recipes WHERE owner=?',id)
      return reply(200,{id,email:address,recipes:Object.fromEntries(rows.map(row=>[row.recipe,JSON.parse(row.content)]))})
    }
    if (data.account !== id) return reply(409,{error:'Account changed. Reload the page.'})
    if (action!=='save' || typeof recipe!=='string' || !/^[a-z0-9-]{1,100}$/.test(recipe) ||
        typeof notes!=='string' || notes.length>4000 || !amounts || typeof amounts!=='object' ||
        Array.isArray(amounts) || Object.keys(amounts).length>100 ||
        Object.entries(amounts).some(([k,v])=>k.length>300 || typeof v!=='string' ||
          !/^\d{1,6}(\.\d{1,4})?( (g|kg|oz|lb|ml|tsp|tbsp|cups?))?$/.test(v)))
      return reply(400,{error:'Check the amounts and notes.'})
    if (!notes && !Object.keys(amounts).length)
      await query('DELETE FROM personal_recipes WHERE owner=? AND recipe=?',id,recipe)
    else await query('INSERT INTO personal_recipes(owner,recipe,content) VALUES(?,?,?) ON CONFLICT(owner,recipe) DO UPDATE SET content=excluded.content',id,recipe,JSON.stringify({notes,amounts}))
    reply(200,{ok:true})
  } catch (error) {
    console.error('Account request failed',error.name,error.code)
    reply(503,{error:'Account service unavailable. Please try again later.'})
  }
}
