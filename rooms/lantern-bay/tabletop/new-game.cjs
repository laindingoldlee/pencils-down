'use strict';
// Generate the smallest editable game layer. The room stays shared.
const fs = require('node:fs');
const path = require('node:path');
const base = path.resolve(__dirname, '..');
function scaffold(id, seats) {
  if (!/^[a-z][a-z0-9-]{0,22}[a-z0-9]$/.test(id || '') || id.includes("--") || id === 'harbor') {
    throw Error('Use 2 to 24 lowercase letters, digits and hyphens, starting with a letter. The example owns harbor.');
  }
  const client = path.join(base, 'bay/games', id);
  const server = path.join(base, 'tabletop/games', id);
  if (fs.existsSync(client) || fs.existsSync(server)) throw Error('Existing game preserved. Pick a fresh ID.');
  const read = p => fs.readFileSync(path.join(base,p),'utf8');
  const settings = JSON.parse(read('bay/tabletop/table.json'));
  if (seats !== undefined) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(seats);
    if (!m || +m[1]<1 || +(m[2]||m[1])>20 || +m[1]>+(m[2]||m[1])) throw Error('Choose seats like 6 or 3-8, within 1 to 20.');
    settings.minSeats = +m[1];
    settings.maxSeats = +(m[2]||m[1]);
    settings.defaultSeats = Math.min(settings.maxSeats,Math.max(settings.minSeats,settings.defaultSeats));
  }
  const title = id.split('-').map(w=>w[0]?.toUpperCase()+w.slice(1)).join(' ').trim();
  const files = [
    [client, 'table.json', JSON.stringify(settings,null,2)+'\n'],
    [client, 'table.tscn',read('bay/tabletop/harbor.tscn')
      .replace('res://tabletop/harbor.gd','res://games/'+id+'/view.gd')],
    [client, 'view.gd',read('bay/tabletop/harbor.gd')
      .replace('"harbor"',JSON.stringify(id)).replace('"Lantern Bay"',JSON.stringify(title))],
    [server, 'rules.cjs',read('tabletop/harbor.cjs')
      .replace('../bay/tabletop/table.json','../../../bay/games/'+id+'/table.json')
      .replace("'harbor'",JSON.stringify(id))
      .replace('privateSeats:false','privateSeats:true')]
  ];
  for (const directory of [client,server]) fs.mkdirSync(directory,{recursive:true});
  for (const [dir,name,body] of files) fs.writeFileSync(path.join(dir,name),body,{flag:'wx'});
  console.log('Created shared-room example. Replace the sailing rules and pieces.');
  console.log('node tabletop/server.cjs tabletop/games/'+id+'/rules.cjs');
  console.log('godot --path bay res://games/'+id+'/table.tscn');
}
if (require.main === module) scaffold(process.argv[2], process.argv[3]);
module.exports = scaffold;
