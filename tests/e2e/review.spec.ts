import { test, expect } from '@playwright/test'
import {
  openLibrary,
  press,
  button,
  navigate,
  fits,
  tapHere,
  typeText,
  choose,
  scrollToControl,
  startExercise,
  stubSpeech,
} from './helpers'
test.beforeEach(openLibrary)
test('a due word is reviewed once and stays scheduled after a reload', async ({ page }) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await choose(page.getByLabel('Learning status', { exact: true }), 'Learning')
  await navigate(page, 'Review')
  await press(button(page, 'Start review'))
  await expect(page.getByRole('heading', { name: 'der Fall' })).toBeVisible()
  await typeText(page.getByLabel('Your answer'), 'case')
  await press(button(page, 'Check answer'))
  await expect(page.getByText('case, instance, fall', { exact: true })).toBeVisible()
  await press(button(page, 'Continue'))
  await expect(page.getByText('1 reviewed')).toBeVisible()
  await page.reload()
  await expect(page.getByText('No scheduled reviews due')).toBeVisible()
  await expect(page.getByText(/Next review ·/)).toBeVisible()
  await expect(page.getByText('1 / 20 answers')).toBeVisible()
})

test('an exported backup restores a favorite after it is removed', async ({ page }, info) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await press(button(page, 'Favorite'))
  await navigate(page, 'Progress')
  await scrollToControl(button(page, 'Export JSON'))
  const download = page.waitForEvent('download')
  await tapHere(button(page, 'Export JSON'))
  const path = info.outputPath('backup.json')
  await (await download).saveAs(path)
  await navigate(page, 'Words')
  await press(button(page, 'Favorite'))
  await expect(button(page, 'Favorite')).toHaveAttribute('aria-pressed', 'false')
  await navigate(page, 'Progress')
  const confirmation = page.waitForEvent('dialog')
  const upload = page.getByText('Import JSON', { exact: true })
  await scrollToControl(upload)
  const picker = page.waitForEvent('filechooser')
  await tapHere(upload)
  const selection = (await picker).setFiles(path)
  const prompt = await confirmation
  expect(prompt.type()).toBe('confirm')
  expect(prompt.message()).toContain('Replace all progress')
  await prompt.accept()
  await selection
  await expect(page.getByText('Backup imported.')).toBeVisible()
  await page.reload()
  await navigate(page, 'Words')
  await expect(button(page, 'Favorite')).toHaveAttribute('aria-pressed', 'true')
})

test('review lets learners choose formal phrase mistakes even before they are due', async ({
  page,
}) => {
  await navigate(page, 'Phrases')
  await typeText(page.getByLabel('Search phrases'), 'Can I help you?')
  await press(button(page, /^Practice/))
  await startExercise(page, 'Informal → Formal')
  await typeText(page.getByLabel('Your answer'), 'Kann ich dir helfen?')
  await press(button(page, 'Check answer'))
  await press(button(page, 'Needs work'))
  await navigate(page, 'Review')
  await expect(button(page, 'Previous mistakes 1')).toBeEnabled()
  await expect(button(page, 'Grammar 0')).toBeDisabled()
  await press(button(page, 'Everyday phrases 1'))
  await expect(page.getByText('Informal → Formal', { exact: true })).toBeVisible()
  await typeText(page.getByLabel('Your answer'), 'Kann ich Ihnen helfen?')
  await press(button(page, 'Check answer'))
  await press(button(page, 'Continue'))
  await expect(page.getByText('100%', { exact: true })).toBeVisible()
  await expect(page.getByText('2 / 20 answers')).toBeVisible()
})

test('review recommends an early mistake and offers a second chance after skipping', async ({
  page,
}) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await press(button(page, /^Practice/))
  await scrollToControl(button(page, 'Start practice'))
  await tapHere(button(page, 'Start practice'))
  await press(button(page, 'Reveal answer'))
  await press(button(page, /Again/))
  await navigate(page, 'Review')
  await expect(page.getByText('Review your mistakes')).toBeVisible()
  await tapHere(button(page, 'Start review'))
  await press(button(page, 'I don’t know'))
  await expect(page.getByText('Correct answer')).toBeVisible()
  await press(button(page, 'Continue'))
  await expect(page.getByText('Second chance')).toBeVisible()
  await typeText(page.getByLabel('Your answer'), 'case')
  await press(button(page, 'Check answer'))
  await press(button(page, 'Continue'))
  await expect(page.getByText('0%', { exact: true })).toBeVisible()
  await expect(page.getByText('100%', { exact: true })).toBeVisible()
  await expect(page.getByText('3 / 20 answers')).toBeVisible()
  await fits(page)
})
test('listening and transcription use German audio without showing the answer first', async ({
  page,
}) => {
  await typeText(page.getByLabel('Search words'), 'der Fall')
  await press(button(page, /^Practice/))
  await choose(page.getByLabel('Practice mode', { exact: true }), 'Listening')
  await scrollToControl(button(page, 'Start practice'))
  await tapHere(button(page, 'Start practice'))
  await stubSpeech(page)
  for (const phase of ['Listen', 'Transcribe']) {
    await expect(page.getByText('der Fall', { exact: true })).toHaveCount(0)
    await press(button(page, 'Play German audio'))
    await expect(page.locator('body')).toHaveAttribute('data-played', 'de-DE der Fall')
    if (phase === 'Listen') {
      await press(button(page, 'Reveal answer'))
      await expect(page.getByText('case, instance, fall')).toBeVisible()
      await press(button(page, /Got it/))
      await navigate(page, 'Review')
      await page.evaluate(() => delete document.body.dataset.played)
      await press(button(page, 'Transcription 1'))
    }
  }
  await typeText(page.getByLabel('Your answer'), 'der Fall')
  await press(button(page, 'Check answer'))
  await expect(page.getByText('Correct!')).toBeVisible()
  await press(button(page, 'Continue'))
  await expect(page.getByText('2 / 20 answers')).toBeVisible()
})

test('verb review moves from choosing a conjugation to typing one', async ({ page }) => {
  await typeText(page.getByLabel('Search words'), 'anfangen')
  await choose(page.getByLabel('Learning status', { exact: true }), 'Learning')
  await navigate(page, 'Review')
  const forms: Record<string, string[]> = {
    Präsens: ['fange an', 'fängst an', 'fängt an', 'fangen an', 'fangt an', 'fangen an'],
    Perfekt: ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'].map((f) => f + ' angefangen'),
    Präteritum: ['fing an', 'fingst an', 'fing an', 'fingen an', 'fingt an', 'fingen an'],
    'Futur I': ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'].map((f) => f + ' anfangen'),
  }
  for (const round of [1, 2]) {
    await press(button(page, 'Verb forms 1'))
    const tense = (
      await page.getByText(/^(Präsens|Perfekt|Präteritum|Futur I) · anfangen/).innerText()
    ).split(' · ')[0]
    const person = (await page.getByRole('heading', { level: 2 }).innerText()).split(' ')[0]
    const response =
      forms[tense][['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'].indexOf(person)]
    if (round === 1) await press(button(page, response))
    else {
      await typeText(page.getByLabel('Your answer'), response)
      await press(button(page, 'Check answer'))
    }
    await expect(page.getByText('Correct!')).toBeVisible()
    await press(button(page, 'Continue'))
    await expect(page.getByText('100%', { exact: true })).toBeVisible()
    await press(button(page, 'Back to daily review'))
  }
  await expect(page.getByText('2 / 20 answers')).toBeVisible()
})
