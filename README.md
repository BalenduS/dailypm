# Daily PM

30 product-management multiple-choice questions every morning at 8:00 AM IST — strategy, discovery, metrics, experimentation, execution, stakeholders, AI products, technology, growth, and current events. No question concept repeats.

**Take today's quiz:** https://dailypm.balendu.me/

- Pick an answer and you see straight away whether it's right, why, and (if you missed it) why your pick was wrong. Your first pick is final. Submit at the end to save your score.
- Scores, topic breakdowns, and streaks are saved online and shown on the home page.
- Tap the bookmark on any question to keep it in **Saved questions** for later revision (answers stay hidden until you pick one).
- **Settings** switches between the Dial and Deck designs, and light or dark.

## How it works
| Part | Where |
|---|---|
| Quiz app | `index.html`, `app.css`, `app.js` (static, GitHub Pages). Two designs, Dial and Deck, switched in Settings |
| Calendar | `calendar.html` (answers in a chat; same scores and drafts) |
| Daily questions | `quizzes/<date>.json`, listed in `quizzes/index.json` |
| No-repeat ledger | `ledger/asked.jsonl` |
| Validation & publishing | `tools/finalize.py` |
| Daily routine | `GENERATE.md`, run by a Claude scheduled task at 5:13 AM IST, with catch-up runs at 6:13 and 7:13 |
| Run helpers | `tools/quiz.py` (progress, repeat search, saving batches) |
| Score + bookmark storage | Supabase Edge Function `dailypm-scores` → tables `dailypm_attempts`, `dailypm_bookmarks` |
