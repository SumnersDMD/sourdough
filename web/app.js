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
  document.title = r.title + ' · Sourdough'
  $('h1').textContent = r.title
  $('#category').textContent = r.category
  const total = Object.values(r.ingredients).flat().length
  $('#summary').textContent = r.notes[0]?.startsWith('Makes ') ? r.notes[0] : total + ' ingredients'
  const body = $('#body')
  body.replaceChildren()
  if (r.review) add(body,'p','Check notebook — ' + r.review).className = 'review'
  const columns = add(body,'div')
  columns.className = 'columns'
  const list = add(columns,'section')
  add(list,'h2','Ingredients')
  for (const [group,items] of Object.entries(r.ingredients)) {
    if (group !== 'Ingredients') add(list,'h3',group)
    for (const item of items) {
      const label = add(list,'label')
      const box = add(label,'input')
      box.type = 'checkbox'
      const key = JSON.stringify([r.id,group,item])
      try { box.checked = sessionStorage.getItem(key) === '1' } catch {}
      box.onchange = () => {
        try { sessionStorage.setItem(key,box.checked ? '1' : '0') } catch {}
      }
      add(label,'span',item)
    }
  }
  const method = add(columns,'section')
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
