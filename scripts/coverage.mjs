// Use the same source counters for Node, jsdom and all browser engines.
// Instrument a disposable copy so deployed assets never include coverage code.
import {
  cpSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  appendFileSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import createInstrumenterLib from 'istanbul-lib-instrument'
const { createInstrumenter } = createInstrumenterLib
import createCoverageMapLib from 'istanbul-lib-coverage'
const { createCoverageMap } = createCoverageMapLib
import createContextLib from 'istanbul-lib-report'
const { createContext } = createContextLib
import createLib from 'istanbul-reports'
const { create } = createLib

const dir = mkdtempSync(resolve('.coverage-work-'))
const raw = resolve(dir, 'counters')
const map = createCoverageMap({})
function run(command, ...args) {
  execFileSync(command, args, {
    cwd: dir,
    stdio: 'inherit',
    env: { ...process.env, WORT_COUNTERS: raw },
  })
}
function instrument() {
  mkdirSync(raw)
  for (const name of [
    'src',
    'index.html',
    'tests',
    'package.json',
    'tsconfig.json',
    ...globSync('*.config.ts'),
  ])
    cpSync(name, resolve(dir, name), { recursive: true })
  for (const file of globSync('src/**/*.{ts,tsx}')) {
    const inst = createInstrumenter({
      esModules: true,
      compact: false,
      coverageGlobalScope: 'globalThis',
      coverageGlobalScopeFunc: false,
      parserPlugins: ['typescript', 'jsx', 'importAttributes'],
    })
    writeFileSync(
      resolve(dir, file),
      inst.instrumentSync(readFileSync(file, 'utf8'), resolve(file)),
    )
    map.addFileCoverage(inst.lastFileCoverage())
  }
}
function collect(prefix) {
  const snapshots = globSync(prefix + '-*.json', { cwd: raw })
  if (!snapshots.length) throw Error('Missing coverage for ' + prefix)
  for (const path of snapshots) {
    const snapshot = JSON.parse(readFileSync(resolve(raw, path), 'utf8'))
    for (const [key, counters] of Object.entries(snapshot)) {
      const source = map.fileCoverageFor(key)
      source.merge({ ...source.toJSON(), ...counters })
    }
  }
}
function report(name, thresholds) {
  const context = createContext({ dir: resolve('coverage', name), coverageMap: map })
  for (const format of ['html', 'text', 'json-summary']) create(format).execute(context)
  const totals = map.getCoverageSummary()
  for (const [key, floor] of Object.entries(thresholds)) {
    if (totals[key].pct < floor) {
      console.error(name, key, totals[key].pct, 'below', floor)
      process.exitCode = 1
    }
  }
}
try {
  instrument()
  writeFileSync(
    resolve(dir, 'exit.cjs'),
    `process.on('exit',()=>{if(globalThis.__coverage__)require('node:fs').writeFileSync('counters/unit-'+process.pid+'.json',JSON.stringify(globalThis.__coverage__))})`,
  )
  appendFileSync(
    resolve(dir, 'tests/setup.ts'),
    `
 import {afterAll} from 'vitest'
 import {writeFileSync} from 'node:fs'
 afterAll(()=>writeFileSync('counters/component-'+crypto.randomUUID()+'.json',JSON.stringify(globalThis.__coverage__)))
 `,
  )
  run(
    process.execPath,
    '--require',
    './exit.cjs',
    '--test',
    ...globSync('tests/**/*.test.ts', { cwd: dir }),
  )
  run('vitest', 'run')
  collect('unit')
  collect('component')
  report('unit-components', { lines: 91, statements: 89, functions: 89, branches: 84 })
  if (!process.argv.includes('--unit')) {
    // A reload discards the old document's counters. Capture them first.
    for (const file of globSync('tests/e2e/**/*.spec.ts', { cwd: dir })) {
      const path = resolve(dir, file)
      writeFileSync(
        path,
        readFileSync(path, 'utf8').replaceAll(
          'await page.reload()',
          'await captureCounters(page); await page.reload()',
        ) +
          `
 import {writeFileSync as writeSnapshot} from 'node:fs'
 async function captureCounters(page){
 const data=await page.evaluate(()=>Object.fromEntries(Object.entries(globalThis.__coverage__).map(([k,v])=>[k,{s:v.s,f:v.f,b:v.b}])))
 writeSnapshot(process.env.WORT_COUNTERS+'/browser-'+crypto.randomUUID()+'.json',JSON.stringify(data))
 }
 test.afterEach(async({page})=>captureCounters(page))
 `,
      )
    }
    run('vite', 'build')
    run('playwright', 'test')
    collect('browser')
    report('combined', { lines: 94, statements: 92, functions: 92, branches: 88 })
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
