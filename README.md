# Daily PM

30 product-management multiple-choice questions every morning at 8:00 AM IST — strategy, discovery, metrics, experimentation, execution, stakeholders, AI products, technology, growth, and current events. No question concept repeats.

**Take today's quiz:** https://balendus.github.io/dailypm/

- Answer all 30, submit, and every question shows the correct answer, an explanation, and — if you missed it — why your pick was wrong.
- Scores, topic breakdowns, and streaks are saved online and shown on the home page.
- Tap **Save** on any question to add it to the **Question Dump** for later revision (answers stay hidden until you pick one).

## How it works
| Part | Where |
|---|---|
| Quiz page | `index.html` (static, GitHub Pages) |
| Daily questions | `quizzes/<date>.json`, listed in `quizzes/index.json` |
| No-repeat ledger | `ledger/asked.jsonl` |
| Validation & publishing | `tools/finalize.py` |
| Daily routine | `GENERATE.md`, run by a Claude scheduled task at 5:13 AM IST, with catch-up runs at 6:13 and 7:13 |
| Run helpers | `tools/quiz.py` (progress, repeat search, saving batches) |
| Score + bookmark storage | Supabase Edge Function `dailypm-scores` → tables `dailypm_attempts`, `dailypm_bookmarks` |
