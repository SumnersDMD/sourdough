// US fluid ounces. Approximate densities in g/mL for converting weighed liquids.
const liquidDensity = {
  water:1, milk:1.03, buttermilk:1.03, coffee:1, vanilla:.95,
  'olive oil':.91, honey:1.42, 'maple syrup':1.33, cream:1,
  'half-and-half':1.02, 'melted butter':.96, 'browned butter':.91
}
// Approximate grams per level teaspoon, including packed brown sugar.
const gramsPerTsp = {
  'all-purpose flour':120/48, cornmeal:138/48, 'brown sugar':213/48,
  'baking powder':4, 'baking soda':4.6, 'buttermilk powder':3,
  salt:6, nutmeg:2.2, ginger:1.8, butter:4.73, 'brown butter':4.73,
  'powdered sugar':113/48
}
const volumeOz = {cup:8,cups:8,tbsp:.5,tsp:1/6,ml:1/29.57353,'fl oz':1}
const weightGrams = {g:1,kg:1000,lb:453.59237,oz:28.34952}
const fractions = {'¼':.25,'½':.5,'¾':.75}

function ingredient(group,item,amounts={},factor=1) {
  const sourceKey = JSON.stringify([group,item])
  const parts = item.match(/^(\d+(?:\.\d+)?)?([¼½¾]?) (.+)$/)
  const egg = /^eggs?$/.test(parts?.[3])
  const counted = egg ? 'egg' : parts?.[3].match(/^(?:garlic )?clove(?=s?$)/i)?.[0].toLowerCase()
  const [,sourceUnit,name] = parts && !counted ? parts[3].match(/^(fl oz|\S+) (.+)$/) :
    [null,null,counted ? counted[0].toUpperCase()+counted.slice(1)+'s' : item]
  const food = name.toLowerCase().split(' (')[0]
  const density = liquidDensity[food]
  const unit = counted ? 'count' : sourceUnit === 'Tbs' ? 'Tbs' : density ? 'fl oz' : 'g'
  const key = JSON.stringify([group,item,unit])
  function convert(value,from) {
    if (counted || unit === 'Tbs') return value
    if (density && from === 'oz') return value
    if (from in volumeOz) {
      const oz = value * volumeOz[from]
      return density ? oz : oz * 6 * gramsPerTsp[food]
    }
    const grams = value * weightGrams[from]
    return density ? grams / (29.57353 * density) : grams
  }
  const base = parts ? convert(Number(parts[1] || 0) + (fractions[parts[2]] || 0),sourceUnit) : null
  let custom = amounts[key]
  // Earlier edits stored 50 grams per egg.
  if (egg && custom == null) {
    const grams = amounts[JSON.stringify([group,item,'g'])]
    if (grams != null) custom = Number(grams) / 50
  }
  if (custom == null && amounts[sourceKey]) {
    const [value,from] = amounts[sourceKey].split(' ')
    custom = convert(Number(value),from || sourceUnit)
  }
  const format = n => n == null ? '' : String(Number(n.toFixed(4)))
  function line(n,multiple=1) {
    if (n == null) return name
    const quantity = Number((n * multiple).toFixed(2))
    if (counted) return quantity + ' ' + counted + (quantity > 1 || quantity === 0 ? 's' : '')
    return quantity + ' ' + unit + ' ' + name
  }
  const current = custom == null ? base : Number(custom)
  return {key,name,unit,amount:format(base),value:format(current),
    line:line(current,factor),original:line(base),adjusted:custom != null}
}

