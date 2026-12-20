import { globSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
for (const [extension, budget] of Object.entries({ js: 230, css: 16 })) {
  const assets = globSync('dist/assets/*.' + extension)
  if (!assets.length) throw Error('Build the production assets first')
  const kb = assets.reduce((size, path) => size + gzipSync(readFileSync(path)).length, 0) / 1024
  console.log(extension, kb.toFixed(1), 'KiB compressed, limit', budget)
  if (kb > budget) process.exitCode = 1
}
