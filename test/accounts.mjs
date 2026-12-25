import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import account from '../api/account.mjs'

test('private recipe edits, login, reset and logout',async t=>{
  const server=createServer(account).listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const origin=process.env.LOCAL_BOOK_URL='http://127.0.0.1:'+server.address().port
  process.env.BOOK_DATA=mkdtempSync(join(tmpdir(),'sourdough-test-'))
  let cookie=''
  async function call(action,data={},status=200) {
    const res=await fetch(origin+'/api/account',{method:'POST',headers:{origin,cookie,'content-type':'application/json'},
      body:JSON.stringify({action,...data})})
    const result=await res.json()
    assert.equal(res.status,status,action+' '+(result.error||''))
    if(res.headers.has('set-cookie')) cookie=res.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ')
    return result
  }
  const a={email:'a@example.com',password:'example-test-password'}
  await call('load',{},401)
  await call('register',a)
  const {id}=await call('load')
  const edit={account:id,recipe:'bagels',notes:'Great crumb',amounts:{water:'123'}}
  await call('save',edit)
  await call('logout')
  await call('load',{},401)
  await call('register',{...a,email:'b@example.com'})
  assert.deepEqual((await call('load')).recipes,{})
  await call('save',edit,409)
  await call('logout')
  await call('login',a)
  assert.equal((await call('load')).recipes.bagels.notes,edit.notes)
  await call('save',{...edit,notes:'',amounts:{}})
  assert.deepEqual((await call('load')).recipes,{})
})
