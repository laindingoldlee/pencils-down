const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const manifest = require('./asset-hashes.json')

if (!process.argv[2]) throw new Error('Pass the extracted Dune-Print-Assets-v3 folder as an argument.')
const root = path.resolve(process.argv[2])
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

// Verify the full set before copying. Only the listed data files are read.
// The archive contains its own older build scripts, which stay outside the checkout.
const files = []
for (const [file, expected] of Object.entries(manifest)) {
  const bytes = fs.readFileSync(path.join(root, file))
  if (sha256(bytes) !== expected) throw new Error('Unexpected v3 file contents in ' + file)
  const out = path.join(__dirname, file)
  if (fs.existsSync(out)) {
    if (sha256(fs.readFileSync(out)) !== expected) {
      throw new Error('Move the existing local version aside before importing ' + file)
    }
  } else {
    files.push([out, bytes])
  }
}
for (const [out, bytes] of files) {
  fs.mkdirSync(path.dirname(out), {recursive: true})
  fs.writeFileSync(out, bytes, {flag: 'wx'})
}
console.log('Verified %d local assets, imported %d.', Object.keys(manifest).length, files.length)
