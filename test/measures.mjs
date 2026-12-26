import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const ingredient = runInNewContext(readFileSync('web/measures.js','utf8') + '\ningredient')

test('all measured ingredients scale across batch sizes',()=>{
  for (const file of readdirSync('recipes').filter(f=>f.endsWith('.json'))) {
    const recipe = JSON.parse(readFileSync('recipes/'+file))
    for (const [group,items] of Object.entries(recipe.ingredients)) {
      for (const item of items) {
        for (const factor of [.5,1,1.5,2,3,4]) {
          const {line,amount} = ingredient(group,item,{},factor)
          if (/ eggs?$/.test(item)) assert.match(line,/^\d+(\.\d+)? eggs?$/)
          else if (/ garlic cloves?$/.test(item)) assert.match(line,/^\d+(\.\d+)? garlic cloves?$/)
          else if (/ Tbs /.test(item)) assert.match(line,/^\d+(\.\d+)? Tbs .+$/)
          else if (amount) assert.match(line,/^\d+(\.\d+)? (g|fl oz) .+$/,item)
          else assert.equal(line,item)
        }
      }
    }
  }
})

test('volume, weight, eggs and saved amounts',()=>{
  const measure = (item,amounts,factor)=>ingredient('Mix',item,amounts,factor)
  assert.equal(measure('2 garlic cloves',{},.5).line,'1 garlic clove')
  assert.equal(measure('1 garlic clove',{},2).line,'2 garlic cloves')
  assert.equal(measure('1 clove').unit,'count')
  assert.equal(measure('1 Tbs oregano',{},2).line,'2 Tbs oregano')
  assert.equal(measure('¼ cup milk').line,'2 fl oz milk')
  assert.equal(measure('1½ tbsp baking powder').line,'18 g baking powder')
  assert.equal(measure('2 eggs').line,'2 eggs')
  assert.equal(measure('2 eggs',{},.5).line,'1 egg')
  assert.equal(measure('1 egg',{},.5).line,'0.5 egg')
  assert.equal(measure('1 egg',{[JSON.stringify(['Mix','1 egg','g'])]:'100'}).line,'2 eggs')
  assert.equal(measure('1 egg',{[JSON.stringify(['Mix','1 egg'])]:'3'}).line,'3 eggs')
  assert.equal(measure('1 cup all-purpose flour').line,'120 g all-purpose flour')
  const item = '425 g water'
  const old = {[JSON.stringify(['Mix',item])]:'500'}
  const {key,line} = measure(item,old)
  assert.equal(line,'16.91 fl oz water')
  assert.equal(measure(item,{[key]:'10'},1.5).line,'15 fl oz water')
  assert.equal(measure('Cream',{[JSON.stringify(['Mix','Cream'])]:'2 tbsp'}).line,'1 fl oz Cream')
})
