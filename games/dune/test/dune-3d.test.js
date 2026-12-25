'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const root = path.join(__dirname, '../../../tools/dune/table-3d')
const read = file => fs.readFileSync(path.join(root, file))
const json = file => JSON.parse(read(file).toString())

test('Dune Blender library matches each physical piece in the three boxes', () => {
  const { accessories } = require('../../../tools/dune/Dune-Imperium-Inventory.json')
  const expected = Object.fromEntries(accessories
    .filter(item => ['token','player'].includes(item.group)).map(item => [item.id,item.copies]))
  const { counts, pieces } = json('blender/inventory.json')
  assert.deepEqual(counts, expected)
  const glb = read('blender/Dune-Pieces.glb')
  assert.equal(glb.toString('ascii',0,4), 'glTF')
  assert.equal(glb.readUInt32LE(8), glb.length)
  const scene = JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
  const instances = scene.nodes.map(o => o.extras.inventory_id)
  assert.equal(pieces.length, 200)
  assert.deepEqual(instances.sort(), pieces.map(p => p.id).sort())
  for (const [id,n] of Object.entries(expected)) assert.equal(instances.filter(k => k === id).length,n)
})

test('Dune game meshes have complete triangles and valid vertex references', () => {
  const meshes = json('blender/pieces.json')
  for (const name of ['agent','cube','mentat','score','water','freighter','dreadnought','research']) assert(meshes[name])
  for (const {v,i} of Object.values(meshes)) {
    assert.equal(v.length%6,0)
    assert.equal(i.length%3,0)
    assert(i.length && i.every(k => Number.isInteger(k) && k >= 0 && k < v.length/6))
    assert(v.every(Number.isFinite))
  }
})

test('Standalone table builds with the artwork, board variants and complete browser script', async () => {
  const html = (await require('../../../tools/dune/table-3d/standalone.cjs')()).toString()
  assert(!html.includes('/*BUNDLE*/'))
  assert(html.includes('const PIECES='))
  assert(html.includes('const CARDS='))
  assert.equal(Object.keys(json('build/cards.json')).length,244)
  assert.equal(json('pack/symbols/index.json').length,81)
  const {boards} = json('pack/boards/boards.json')
  assert.equal(Object.keys(boards).length,4)
  for (const key of Object.keys(boards)) assert(html.includes(read('build/'+key+'.webp').toString('base64')))
  assert(!/<script[^>]*\bsrc=/.test(html))
  const script = html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'))
  assert(script.includes('activate(savedKey)'))
  new Function(script)
})