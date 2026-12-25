// Use the original group and line so reordering never moves a saved amount to another ingredient.
function ingredient(group,item) {
  const key = JSON.stringify([group,item])
  const parts = item.match(/^(\d+(?:\.\d+)?)?([¼½¾]?) (.+)$/)
  if (!parts) return {key,rest:item,amount:''}
  return {key,rest:parts[3],amount:String(Number(parts[1] || 0) + (fractions[parts[2]] || 0))}
}

const panel = $('#panel'), fields = $('#fields'), form = $('#form')
const submit = $('#submit'), cancel = $('#cancel'), errorBox = $('#error')
const accountChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('sourdough-session') : null
let generation = 0
async function request(action,data = {}) {
  let response
  try {
    response = await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,...data}),cache:'no-store',signal:AbortSignal.timeout(15000)})
  } catch {
    throw Error('Connect to the internet to use your account. Try again when connected.')
  }
  const result = await response.json().catch(()=>null)
  if (!result) throw Error('Account service unavailable.')
  if (response.status === 401 && action === 'load') return null
  if (!response.ok) throw Error(result.error || 'Could not complete request.')
  return result
}
function setProfile(value) {
  profile = value
  $('#account').textContent = profile ? 'Account' : 'Sign in'
  render()
}
async function refreshAccount() {
  const token = ++generation
  const value = await request('load')
  if (token === generation) setProfile(value)
  return value
}
function dialog(title,button,onSave) {
  fields.replaceChildren()
  errorBox.textContent = ''
  $('#panelTitle').textContent = title
  submit.textContent = button
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    submit.disabled = cancel.disabled = true
    errorBox.textContent = ''
    try { await onSave() }
    catch (error) { errorBox.textContent = error.message }
    finally { submit.disabled = cancel.disabled = false }
  }
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
cancel.onclick = () => panel.close()
panel.oncancel = e => { if (submit.disabled) e.preventDefault() }
panel.onclose = () => {
  if (!panel.open) {
    fields.replaceChildren()
    form.onsubmit = null
  }
}
function field(title,type) {
  const label = add(fields,'label',title)
  label.className = 'stack'
  const input = add(label,'input')
  input.type = type
  input.required = true
  return input
}
function secondary(title,fn) {
  const button = add(fields,'button',title)
  button.className = 'secondary'
  button.type = 'button'
  button.onclick = () => { if (!submit.disabled) fn() }
}
function login(register = false, recipe = null) {
  const title = register ? 'Create account' : 'Sign in'
  dialog(title,title,async () => {
    await request(register?'register':'login',{email:email.value.trim(),password:password.value})
    if (!await refreshAccount()) throw Error('Sign in again to continue.')
    accountChannel?.postMessage('session')
    if (recipe) editRecipe(recipe)
    else panel.close()
  })
  add(fields,'p','Save your own ingredient amounts and baking notes across devices.')
  const email = field('Email','email')
  email.autocomplete = 'email'
  const password = field(register?'Password (12–128 characters)':'Password','password')
  password.autocomplete = register?'new-password':'current-password'
  password.minLength = 12
  password.maxLength = 128
  secondary(register?'Already registered? Sign in':'Create account',()=>login(!register,recipe))
  email.focus()
}
$('#account').onclick = () => {
  if (!profile) return login()
  dialog('My account','Sign out',async () => {
    await request('logout')
    generation++
    setProfile(null)
    accountChannel?.postMessage('session')
    panel.close()
  })
  add(fields,'p',profile.email)
}
$('#edit').onclick = () => profile ? editRecipe(selected) : login(false,selected)

function editRecipe(recipe) {
  const owner = profile.id
  const original = profile.recipes[recipe.id]
  const rows = []
  dialog(recipe.title,'Save changes',async () => {
    const amounts = {}
    for (const {input,amount,key} of rows) {
      const value = input.value.trim()
      if (value && value !== amount) amounts[key] = value
    }
    const notes = note.value.trim()
    await request('save',{account:owner,recipe:recipe.id,amounts,notes})
    if (profile?.id !== owner) return panel.close()
    if (notes || Object.keys(amounts).length) profile.recipes[recipe.id] = {amounts,notes}
    else delete profile.recipes[recipe.id]
    render()
    panel.close()
  })
  add(fields,'p','Edit amounts at 1×. Use decimals for fractions. Clear a field to restore the original amount.')
  for (const [group,items] of Object.entries(recipe.ingredients)) {
    add(fields,'h3',group)
    for (const item of items) {
      const {key,rest,amount} = ingredient(group,item)
      const labelText = rest.replace(/^(g|kg|ml|oz|lb|cups?|tsp|tbsp) (.+)$/, '$2 ($1)')
      const input = add(add(fields,'label',labelText),'input')
      input.className = 'quantity'
      input.placeholder = amount || 'e.g. 20 g'
      input.value = original?.amounts[key] ?? amount
      input.pattern = '[0-9]{1,6}([.][0-9]{1,4})?' + (amount?'':' (g|kg|oz|lb|ml|tsp|tbsp|cups?)')
      if (amount) input.inputMode = 'decimal'
      input.title = amount?'Enter a number, such as 1.5':'Enter a quantity with units, such as 20 g or 1 cup'
      rows.push({input,amount,key})
    }
  }
  const label = add(fields,'label','My notes')
  label.className = 'stack'
  const note = add(label,'textarea')
  note.maxLength = 4000
  note.value = original?.notes || ''
  note.placeholder = 'What worked? What would you change next time?'
  secondary('Restore original amounts',()=>rows.forEach(row=>row.input.value=row.amount))
}
if (accountChannel) accountChannel.onmessage = () => {
  panel.close()
  setProfile(null)
  refreshAccount().catch(()=>{})
}
if (location.protocol !== 'file:') refreshAccount().catch(()=>{})
window.addEventListener('online',()=>{ if (!panel.open) refreshAccount().catch(()=>{}) })
