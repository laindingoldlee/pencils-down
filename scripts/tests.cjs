'use strict';
// Select the installed engines' own tests and a room smoke test. No central game list.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const selected = process.argv.slice(2);
const folders = fs.readdirSync(path.join(root, 'games'), { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name);
for (const slug of selected) {
  if (!folders.includes(slug)) throw new Error('Unknown game folder: ' + slug);
}
const files = new Set();
function add(dir) {
  if (!fs.existsSync(dir)) return;
  for (const file of fs.readdirSync(dir)) {
    if (file.endsWith('.test.js')) files.add(path.join(dir, file));
  }
}
add(path.join(root, 'test'));
if (!selected.length) add(path.join(root, 'voice'));
for (const slug of selected.length ? selected : folders) {
  const dir = path.join(root, 'games', slug);
  const game = require(path.join(dir, 'game.js'));
  add(path.join(dir, 'test'));
  if (game.shared) add(path.join(game.shared.publicDir, '..', 'test'));
}
const env = { ...process.env };
if (selected.length) env.GAME_MODULES = selected.join(',');
else delete env.GAME_MODULES;
const result = spawnSync(process.execPath, ['--test', ...files], { cwd: root, stdio: 'inherit', env });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
