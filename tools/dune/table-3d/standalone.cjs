'use strict'
const fs = require('node:fs/promises')
const path = require('node:path')
const get = (file,enc = 'utf8') => fs.readFile(path.join(__dirname,file),enc)

// The room server and the offline build use the same fixed files. No network
// requests or server-side room state are needed once the table has loaded.
module.exports = async function standalone() {
  const boards = JSON.parse(await get('pack/boards/boards.json')).boards
  await Promise.all(Object.entries(boards).map(async ([key,board]) => {
    board.img = 'data:image/webp;base64,' + await get('build/' + key + '.webp','base64')
  }))
  const [pieces, faces, cards, icons, html, ...scripts] = await Promise.all([
    get('blender/pieces.json'), get('game/faces.json'), get('build/cards.json',null),
    get('game/icons.json'), get('game/shell.html'),
    ...['render','pieces','state','scene','ui','control'].map(id => get('game/' + id + '.js'))
  ])
  const [head,tail] = html.split('/*BUNDLE*/')
  if (!tail) throw new Error('Missing table placeholder')
  return Buffer.concat([
    Buffer.from(head+'const PIECES='+pieces+',FACES='+faces+';\nconst CARDS='),
    cards,
    Buffer.from(',BOARDS='+JSON.stringify(boards)+',ICONS='+icons+';\n'+scripts.join('\n;\n')+tail)
  ])
}
