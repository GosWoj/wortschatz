import test from 'node:test'
import assert from 'node:assert/strict'
import { words } from '../src/model.ts'
import { conjugate } from '../src/study/conjugation.ts'

const verbs = words.flatMap((w) => w.verbs)
const tables = (verb: string) => conjugate(verbs.find((v) => v.verb === verb)!)

void test('all workbook verbs have six forms and a matching example in each tense', () => {
  assert.equal(verbs.length, 237)
  for (const v of verbs) {
    const tenses = conjugate(v)
    assert.deepEqual(
      tenses.map((t) => t.name),
      ['Präsens', 'Perfekt', 'Präteritum', 'Futur I'],
    )
    assert.equal(new Set(tenses.map((t) => t.example)).size, 4, v.verb)
    for (const t of tenses) {
      assert.equal(t.forms.length, 6)
      assert.ok(
        t.forms.every((f) => f && !/undefined|  |[.]/.test(f)),
        v.verb,
      )
      const person = t.example.startsWith('Ich ') ? 0 : 2
      assert.ok(
        t.example.slice(0, -1).split(' ').includes(t.forms[person].split(' ')[0]),
        v.verb + ' ' + t.example,
      )
    }
  }
})

void test('auxiliaries, reflexive pronouns and separable particles follow the person and tense', () => {
  assert.deepEqual(tables('gehen')[1].forms, [
    'bin gegangen',
    'bist gegangen',
    'ist gegangen',
    'sind gegangen',
    'seid gegangen',
    'sind gegangen',
  ])
  assert.deepEqual(tables('werden')[2].forms, [
    'wurde',
    'wurdest',
    'wurde',
    'wurden',
    'wurdet',
    'wurden',
  ])
  assert.deepEqual(
    tables('sich entscheiden').map((t) => t.forms[1]),
    ['entscheidest dich', 'hast dich entschieden', 'entschiedest dich', 'wirst dich entscheiden'],
  )
  assert.deepEqual(
    tables('anfangen').map((t) => t.forms[2]),
    ['fängt an', 'hat angefangen', 'fing an', 'wird anfangen'],
  )
  assert.equal(tables('finden')[2].forms[4], 'fandet')
  assert.equal(tables('lesen')[2].forms[1], 'lasest')
  assert.equal(tables('arbeiten')[2].forms[1], 'arbeitetest')
  assert.equal(tables('können')[1].forms[0], 'habe gekonnt')
  assert.equal(tables('können')[1].example, 'Ich habe früher anfangen können.')
})
