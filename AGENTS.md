# Testing Wortschatz

Run `npm test` before changing application code. If the baseline fails, investigate and resolve the failure before adding features. Preserve existing assertions unless the intended behaviour changes.

Add regression tests for bug fixes and cover new interactions and edge cases. Run `npm test`, `npm run build` and `npm run test:e2e` in order after edits. See README.md for Playwright setup. Fix failures before publishing.

Run `npm run check`, `npm run mutation`, `npm run budget` after building and `npm run coverage` before release. Keep the 30-second browser test limit. Use `npm run test:live` to verify an authorised release after Pages finishes. Keep the workbook as the vocabulary source. Preserve existing progress keys and cover schema migrations with an older backup fixture.
