const $ = selector => document.querySelector(selector)
const search = $('#search'), filter = $('#filter'), nav = $('nav')
function add(parent,tag,text='') {
  const el = document.createElement(tag)
  el.textContent = text
  parent.append(el)
  return el
}
for (const category of new Set(book.map(r => r.category))) filter.add(new Option(category))
filter.add(new Option('Needs review','review'))

const batch = $('#batch')
let profile = null
let selected
const memory = new Map()
function saved(key) {
  if (memory.has(key)) return memory.get(key)
  try { return localStorage.getItem(key) } catch { return null }
}
function save(key,value) {
  memory.set(key,value)
  try { localStorage.setItem(key,value) } catch {
    $('#storage').textContent = 'Storage unavailable. Changes will last until you reload.'
  }
}
const fractions = {'¼':.25,'½':.5,'¾':.75}
function scale(item, factor) {
  if (factor === 1) return item
  return item.replace(/^(\d+(?:\.\d+)?)?([¼½¾]?) (\S+)(?= |$)/, (match,n,f,unit) => {
    if (!n && !f) return match
    const amount = Number((((Number(n) || 0) + (fractions[f] || 0)) * factor).toFixed(5))
    if (/^(egg|cup)s?$/.test(unit)) unit = unit.replace(/s$/,'') + (amount > 1 ? 's' : '')
    return amount + ' ' + unit
  })
}

function render() {
  const results = book.filter(r =>
    (!filter.value || (filter.value === 'review' ? r.review : r.category === filter.value)) &&
    [r.title,...Object.values(r.ingredients).flat(),...r.notes].join(' ').toLowerCase()
      .includes(search.value.trim().toLowerCase()))
  const current = results.find(r => r.id === location.hash.slice(1)) || results[0]
  nav.replaceChildren()
  $('#count').textContent = results.length
  $('article').hidden = !current
  if (!current) {
    add(nav,'p','No matches. Try another ingredient or category.')
    return
  }
  for (const r of results) {
    const link = add(nav,'a',r.title)
    link.href = '#' + r.id
    if (r === current) link.setAttribute('aria-current','page')
    link.onclick = () => {
      if (matchMedia('(max-width: 760px)').matches) $('article').scrollIntoView()
    }
  }
  const r = current
  selected = r
  const personal = profile?.recipes[r.id]
  $('#edit').textContent = personal ? 'Edit my recipe' : 'Customize recipe'
  const prefix = profile ? 'sourdough:' + profile.id + ':' : 'sourdough:'
  const batchKey = prefix + 'batch:' + r.id
  batch.value = saved(batchKey) || '1'
  if (!batch.value) batch.value = '1'
  const factor = Number(batch.value)
  batch.onchange = () => {
    save(batchKey,batch.value)
    render()
  }
  document.title = r.title + ' · Sourdough'
  $('h1').textContent = r.title
  $('#category').textContent = r.category
  const total = Object.values(r.ingredients).flat().length
  $('#summary').textContent = factor === 1 ? total + ' ingredients' : factor + '× ingredients · Original method and notes'
  const body = $('#body')
  body.replaceChildren()
  if (r.review) add(body,'p','Check notebook — ' + r.review).className = 'review'
  const columns = add(body,'div')
  columns.className = 'columns'
  const list = add(columns,'section')
  add(list,'h2','Ingredients')
  $('#clear').onclick = () => {
    for (const box of list.querySelectorAll('input:checked')) {
      box.checked = false
      box.onchange()
    }
  }
  for (const [group,items] of Object.entries(r.ingredients)) {
    if (group !== 'Ingredients') {
      const title = factor === 1 ? group : group.replace(/^(Single|Triple) batch/, (_,size) =>
        (size === 'Triple' ? 3 : 1) * factor + '× dough')
      add(list,'h3',title)
    }
    for (const item of items) {
      const label = add(list,'label')
      const box = add(label,'input')
      box.type = 'checkbox'
      const {key:ingredientKey,rest} = ingredient(group,item)
      const override = personal?.amounts[ingredientKey]
      const line = override ? override + ' ' + rest : item
      const key = prefix + 'check:' + JSON.stringify([r.id,factor,group,item])
      box.checked = saved(key) === '1'
      box.onchange = () => save(key,box.checked ? '1' : '0')
      const text = add(label,'span',scale(line,factor))
      if (override) {
        text.className = 'adjusted'
        text.title = 'Original at 1×: ' + item
      }
    }
  }
  const method = add(columns,'section')
  if (personal?.notes) {
    add(method,'h2','My notes')
    add(method,'p',personal.notes).className = 'personal'
  }
  add(method,'h2','Method')
  if (!r.steps.length) add(method,'p','No instructions recorded.')
  const steps = add(method,'ol')
  for (const step of r.steps) add(steps,'li',step)
  if (r.notes.length) {
    add(method,'h2','Notebook notes')
    for (const note of r.notes) add(method,'p',note)
  }
  add(method,'small',r.source)
}
search.oninput = filter.onchange = window.onhashchange = render
$('#brand').onclick = () => { search.value = filter.value = ''; render() }
$('#print').onclick = () => window.print()
render()

const awake = $('#awake')
const power = $('#power')
let wanted = false
let lock
let pending = false
function showLock() {
  awake.setAttribute('aria-pressed',String(Boolean(lock)))
  awake.textContent = lock ? 'Screen awake ✓' : 'Keep screen awake'
}
async function acquire() {
  if (!wanted || document.hidden || lock || pending) return
  pending = true
  try {
    const handle = await navigator.wakeLock.request('screen')
    if (!wanted || document.hidden) {
      await handle.release()
      return
    }
    lock = handle
    handle.addEventListener('release', () => {
      if (lock !== handle) return
      lock = null
      showLock()
      if (wanted && !document.hidden) {
        wanted = false
        power.textContent = 'Screen lock released by your device. Tap to try again.'
      }
    })
  } catch {
    wanted = false
    power.textContent = 'Couldn’t keep the screen awake. Check power settings and try again.'
  } finally {
    pending = false
    showLock()
  }
}
awake.onclick = () => {
  power.textContent = ''
  if (!navigator.wakeLock) {
    power.textContent = 'Screen wake lock is unavailable in this browser. Use HTTPS or localhost.'
    return
  }
  wanted = !wanted
  if (wanted) acquire()
  else lock?.release()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    lock?.release()
    lock = null
    showLock()
  } else acquire()
})

const offline = add($('aside'),'div')
offline.id = 'offline'
offline.setAttribute('role','status')
offline.textContent = 'Offline setup requires a supported browser on HTTPS or localhost.'
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  offline.textContent = 'Saving recipes offline…'
  navigator.serviceWorker.register('./sw.js').then(reg => {
    const watch = worker => worker?.addEventListener('statechange', () => {
      if (worker.state === 'redundant' && !reg.active) offline.textContent = 'Offline setup failed. Reload to retry.'
    })
    watch(reg.installing)
    reg.onupdatefound = () => watch(reg.installing)
    return navigator.serviceWorker.ready
  }).then(() => {
    offline.textContent = '✓ Available offline'
  }).catch(() => {
    offline.textContent = 'Offline setup failed. Reload to retry.'
  })
}
