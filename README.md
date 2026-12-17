# Wortschatz

A personal German vocabulary explorer and study app built with React, TypeScript and Vite. All study data stays in the browser. The production site serves static files and uses the device’s speech synthesis service for German audio.

## Run locally

Use Node.js 24.12+ with npm and Python 3.10+ available as `python3`. Conversion uses only the Python standard library.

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

Tests regenerate the data and check rank relationships, filters, questions, scheduling and storage. The production build regenerates the JSON and runs TypeScript before bundling.

## Study

Choose **Cards** for larger German words, **List** for a table or **Compact** for denser rows. **Hide English** hides translations in Vocabulary, including expanded entries. **Reveal** shows one translation at a time. **Show English** restores them all. The browser remembers the layout and English visibility. These choices leave flashcard and exercise answers unchanged.

- Search in German or English. Exact matches come first within a frequency search. Combine filters, then choose **Practice words** to study that result set. Use **Favorites** to study starred entries. Open a row for grammar, usage and examples. Click its status to change it.
- Flashcards and exercises sample up to 20 eligible ranks. Space reveals a flashcard, then 1–4 rate it. Space also submits Good after reveal. When a button has keyboard focus, Space activates that button.
- Exercises use workbook forms and examples. For typed plurals you can include *die*. The checker accepts listed alternatives and ignores case and extra spaces. Sentence gaps ask for the workbook wording. Missing comparisons, plural-only entries and ambiguous articles are excluded from the corresponding drills.
- **Daily review** takes all due ranks in due-date order and uses German-to-English recall. Start another review to pick up newly due words.
- Pronunciation requires an available German system voice. Install one in the operating system if needed. The browser may use an online voice.

## Scheduling and storage

All modes share one record per workbook rank. Again counts as a miss and schedules a retry in 10 minutes. Hard counts as correct and uses 60% of the previous interval with a 12-hour minimum. Good doubles it with a one-day minimum. Easy triples it with a four-day minimum. Intervals cap at 365 days. Exercises record Good or Again immediately.

Intervals of 21 days or longer count as mastered. A manual change to Learning schedules immediate review. Mastered schedules 30 days. Not learned clears the schedule. Manual changes preserve review history. Studied counts ranks with a review or an active status. Accuracy counts correct answers across all reviews. A word with multiple classes contributes to each relevant class. Daily counts use local dates.

The browser stores theme, practice mode and progress in localStorage. Different devices, browsers and origins have separate storage. Use **Progress → Export JSON** before moving to another browser or clearing site data. **Import JSON** validates the backup and asks before replacing progress, favorites and activity. Theme stays local. Avoid simultaneous edits in separate tabs.

## Update vocabulary

1. Replace `data/German_1000_Frequency_Words.xlsx` with the revised workbook. Keep the four worksheet names and column headers. Keep each rank attached to the same entry so existing progress still maps correctly.
2. Run `npm run data`. The converter finds tables by their Rank header, joins entries by rank and pairs verb examples by rank and infinitive. It checks ranks 1–1000, noun fields, six present forms, three tense examples, comparison links and German encoding.
3. Review the changes, run `npm test` and `npm run build`, and commit the workbook and generated `src/words.json` together. Edit only the workbook to change vocabulary. CEFR levels and topics are estimates.

The source workbook stays out of the site build. The generated vocabulary is readable by site visitors. Anyone with repository access can read the original workbook.

## Deploy to GitHub Pages

Deployment requires a manual run. After approving publication, push the project to the default branch. In the repository’s **Settings → Pages**, select **GitHub Actions** as the source. Under **Actions → Deploy Wortschatz**, choose **Run workflow** on the default branch. The workflow tests, builds, checks for stale JSON and deploys only `dist/`.

Vite uses a relative base and the five views use URL hashes, so direct links such as `/german-high-frequency-words/#flashcards` work without server rewrites. Confirm the deployment URL in the workflow summary and check the vocabulary and review views there.
