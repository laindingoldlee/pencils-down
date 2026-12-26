// Verify the web lobby dependencies and optional physics study at their pinned revisions.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('./vendor/', import.meta.url);
const sha = b => createHash('sha256').update(b).digest('hex');
const list = JSON.parse(await readFile(new URL('dependencies.json', import.meta.url), 'utf8'));
for (const { file, url, sha256 } of list) {
  const target = new URL(file, root);
  if (!target.href.startsWith(root.href) || new URL(url).origin !== 'https://raw.githubusercontent.com') {
    throw Error('Unexpected distribution path');
  }
  const local = await readFile(target).catch(() => null);
  if (local && sha(local) === sha256) continue;
  if (process.argv.includes('--check')) throw Error('Missing or mismatched '+file);
  const response = await fetch(url);
  if (!response.ok) throw Error(response.status+' fetching '+file);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sha(bytes) !== sha256) throw Error('Unexpected distribution for '+file);
  await mkdir(new URL('.',target),{recursive:true});
  await writeFile(target,bytes);
}
console.log('Verified', list.length, 'browser dependencies.');
