# Wortschatz

[Open Wortschatz online](https://goswoj.github.io/wortschatz/)

A personal German vocabulary explorer and study app built with React, TypeScript and Vite. All study data stays in the browser. The production site serves static files and uses the device’s speech synthesis service for German audio.

## Run locally

Use Node.js 26.15.1 (see `.nvmrc`) with npm and Python 3.10+ available as `python3`. Conversion uses only the Python standard library.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. To check a production build, run these commands in order.

```sh
npm test
npm run build
npm run preview
```

## Testing

Run `npm test` before changing the app and again after your edits. It regenerates the vocabulary, runs the Node tests for data and learning logic, then runs the React component tests with Vitest, Testing Library and jsdom. The Pages workflow runs these tests before building, then tests the built site before deployment.

Use `npm run test:components` for a quicker check while editing components. These tests simulate browser storage, scrolling and speech services. Check visual layout and actual audio playback in a browser. Run `npm run build` to type-check the app and tests and produce the production bundle.

### End-to-end tests

Install the Playwright browsers after `npm ci` and after upgrading Playwright. On Linux, add `--with-deps` to the install command if browser system libraries are missing.

```sh
npx playwright install chromium webkit
npm run build
npm run test:e2e
```

Playwright starts a local preview of `dist` under `/wortschatz/` on port 4173. Each test uses fresh browser storage. The suite covers browsing, saved filters, practice, review, goals and backup recovery in desktop Chromium, iPhone 13 emulation in WebKit and Pixel 5 emulation in Chromium. To run one profile, append `-- --project=desktop`, `-- --project=mobile` or `-- --project=android` to the test command.

The tests use wheel input on desktop, touch swipes on Android and incremental scrolling in mobile WebKit. They check that a real tap or click reaches the dropdown, verify its open state where the browser exposes it, and select with the keyboard. Tapping Import must open the file chooser. A reduced viewport simulates the keyboard. The speech test checks the requested German text and voice and the missing-voice warning. Use physical devices to confirm audio quality and native keyboard and picker behaviour.

Each test has a 30-second limit locally and in CI. All three profiles must pass before GitHub Actions uploads the tested build to Pages. Failed tests save screenshots and traces in `test-results/`. GitHub Actions keeps the `playwright-failures` artifact for seven days.

## Study

Words and Phrases each start with 25 entries and add up to 25 more each time you reach the bottom. Searching, filtering or changing sort order resets the list. Inline details are the default on desktop and mobile. Select a word to see its core grammar, then expand individual sections for forms, examples or expressions. Each verb shows all six persons in Präsens, Perfekt, Präteritum and Futur I, with one spoken example per tense. The Perfekt heading shows the auxiliary for the meaning in the example. The palette button in the header changes the site colors and switches between inline details and a side panel. These settings stay in your browser.

Choose **Cards** for larger German words, **List** for a table or **Compact** for denser rows. **Hide English** hides translations in Words and Phrases, including expanded entries. **Reveal** shows one translation at a time. **Show English** restores them all. The browser remembers the layout and English visibility. These choices leave flashcard and exercise answers unchanged.

- Search in German or English. Exact matches come first within a frequency search. Combine filters, then choose **Practice words** to study that result set. Use **Favorites** to study starred entries. Open a row for grammar, usage and examples. Click its status to change it.
- **Phrases** groups 150 everyday expressions into ten situations. 60 have separate informal and formal versions, and 90 use the same wording for both. Choose informal, formal or both forms. Shared wording appears in all three views. The formality filter separates paired and shared entries. Related vocabulary opens words from the workbook.
- **Practice** includes flashcards and exercises for both collections. Choose a session of 5, 10, 20 or 50 items, limited by the number available. Each rating is saved immediately.
- In **Exercises**, type translations in either direction for words or phrases, or switch between formal and informal German. Compare a different answer with the example before marking it equivalent or in need of work.
- Tap the card or press Space to flip either way. Audio buttons play sound without flipping. Choose **Mixed directions** to alternate between German and English prompts. Use **Listening** to recall the meaning of spoken German or **Sentence gaps** to complete a Präteritum example with its English translation. Use a hint before flipping, then expand **Examples and notes** for more context. `src/exampleTranslations.json` pairs workbook sentences with English translations.
- Rate the answer with **Again** (1), **Hard** (2) or **Got it** (3). Again and Hard bring the card back once after up to three other cards. The main progress bar counts the original cards. Extra practice has a separate counter. The summary compares first and final accuracy, lists recovered items and lets you practise the remaining ones.
- Word exercises use workbook forms and examples. For typed plurals you can include *die*. **Plural → Singular** requires the article, for example *die Fälle* → *der Fall*. The checker accepts listed alternatives and ignores case and extra spaces. Sentence gaps ask for the workbook wording. Missing comparisons, plural-only entries and ambiguous articles are excluded from the corresponding drills.
- **Review** combines due items with recent mistakes, counting each item once. Change the limit under **Session settings**. Expand **Upcoming reviews** for a seven-day forecast. Focused sessions can include items due later.
- Choose **Previous mistakes**, **Difficult words**, **Grammar**, **Everyday phrases**, **Verb forms** or **Transcription**. Verb forms cover Präsens, Perfekt, Präteritum and Futur I, moving from choices to typing after success. Transcription asks you to write the German you hear.
- **Show a hint** gives more help after repeated mistakes. **I don’t know** reveals the answer and counts as a miss. Review offers one second chance after the first round, sometimes with a related prompt such as a different grammatical person.
- Pronunciation requires an available German system voice. Install one in the operating system if needed. The browser may use an online voice.

## Continuing a session

- Practice and Review each save one unfinished session in this browser. Use **Pause** or leave the page, then choose **Resume** to return to the same question. A graded answer stays graded. **Discard** removes the session without deleting completed reviews.
- Words and Phrases remember their filters, search and place in the list independently. **Reset all** clears that collection’s filters and search. Select **Not learned only** to hide both Learning and Mastered. Change the word layout in Appearance.
- **Progress → Edit goal** changes the default of 20 answers a day. Each graded answer and flashcard rating counts, including retries. The day changes at local midnight.
- Retry outstanding mistakes from the summary. **Frequently missed** in Practice orders words and phrases by total misses, with recent attempts first.

## Scheduling and storage

All modes share one schedule per word or phrase. Again counts as a miss and schedules review in 10 minutes. Hard counts as remembered and uses 60% of the previous interval with a 12-hour minimum. Got it doubles the interval with a one-day minimum. Intervals cap at 365 days. Exercises record Got it or Again. Success in one skill cannot delay a missed skill on the same item. Older records keep their schedules and start tracking individual skills on the next answer.

Intervals of 21 days or longer count as mastered. A manual change to Learning schedules immediate review. Mastered schedules 30 days. Not learned clears the schedule. Manual changes preserve review history. Studied counts ranks with a review or an active status. Accuracy counts correct answers across all reviews. A word with multiple classes contributes to each relevant class. Daily counts use local dates.

The browser stores theme, practice mode and progress in localStorage. Different devices, browsers and origins have separate storage. Use **Progress → Export JSON** before moving to another browser or clearing site data. **Import JSON** validates the backup and asks before replacing progress, favorites and activity. The backup includes the goal. Theme, filters, list positions and paused sessions stay local. Importing replaces progress and clears paused sessions. Avoid simultaneous edits in separate tabs.

## Update phrases

Edit `src/phrases.json` independently of the workbook. Preserve each phrase ID. Progress keys use 1–1,000 for word ranks and 1,000 plus the numeric phrase ID for phrases. Each phrase has a shared form or an informal and formal pair. Related links use workbook ranks. Existing word-only backups remain compatible.

## Update vocabulary

1. Replace `data/German_1000_Frequency_Words.xlsx` with the revised workbook. Keep the four worksheet names and column headers. Keep each rank attached to the same entry so existing progress still maps correctly.
2. Run `npm run data`. The converter finds tables by their Rank header, joins entries by rank and pairs verb examples by rank and infinitive. It checks ranks 1–1000, noun fields, six present forms, three tense examples, comparison links and German encoding. The converter uses the matching subjects in the three workbook examples to derive the Präsens sentence, Perfekt auxiliary and past stem. It supplies standalone participles for modal verbs that appear with another infinitive. Check these forms when updating verb examples.
3. Review the changes, run `npm test` and `npm run build`, and commit the workbook and generated `src/words.json` together. Edit only the workbook to change vocabulary. CEFR levels and topics are estimates.

The source workbook stays out of the site build. The generated vocabulary is readable by site visitors. Anyone with repository access can read the original workbook.
