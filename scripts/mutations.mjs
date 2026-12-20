// Each edit must make a specific regression assertion fail. A broken import
// or a syntax error is a test infrastructure failure, never a successful kill.
import { cpSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
const mutations = [
  ['progress/identity.ts', 'a.person === b.person', 'true', 'a different person or tense'],
  ['progress/identity.ts', 'a.register === b.register', 'true', 'Listening restores formal audio'],
  [
    'progress/scheduling.ts',
    'const retryMinutes = 10',
    'const retryMinutes = 11',
    'a different person or tense',
  ],
  [
    'study/session.ts',
    'new Set(grades).size !== grades.length',
    'false',
    'reject duplicate error indices',
  ],
]
const cwd = mkdtempSync(resolve('.coverage-work-mutations-'))
try {
  for (const file of ['package.json', 'src', 'tests/identity.test.ts'])
    cpSync(file, resolve(cwd, file), { recursive: true })
  for (const [file, original, change, expected] of mutations) {
    const source = readFileSync('src/' + file, 'utf8')
    if (source.split(original).length !== 2) throw Error('Update mutation for ' + original)
    const path = resolve(cwd, 'src', file)
    writeFileSync(path, source.replace(original, change))
    const result = spawnSync(
      process.execPath,
      ['--test', '--test-reporter=tap', 'tests/identity.test.ts'],
      { cwd, encoding: 'utf8' },
    )
    writeFileSync(path, source)
    if (
      result.status !== 1 ||
      !result.stdout
        .split('\n')
        .some((line) => line.startsWith('not ok ') && line.includes(expected)) ||
      !result.stdout.includes('ERR_ASSERTION')
    ) {
      console.error(result.stdout, result.stderr)
      throw Error('Mutation not detected by expected test: ' + original)
    }
    console.log('Detected mutation in', file, original)
  }
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
