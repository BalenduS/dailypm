# Daily generation instructions

The scheduled task runs at 5:13, 6:13 and 7:13 AM IST. The first run normally does everything; the later two finish the job if an earlier one was cut short, and stop at once if the quiz is already out. These steps live in the repo so the routine can be refined without recreating the task.

## 1. Get context
- Run `python3 tools/quiz.py status`. It gives the quiz date (IST), whether today is new, half done or done, and what is still missing.
- If it says DONE, stop.
- If it lists an earlier unpublished draft, publish that as it is with the command shown (a partial quiz is fine), then carry on with today.
- **Never open or print `ledger/asked.jsonl`.** It holds thousands of past questions and loading it can end the run. Use `python3 tools/quiz.py seen "holdout|novelty" "school fee"` instead: one pattern per idea, many per call.
- **Never repeat a concept or re-word an old question.** Before writing each batch, run `seen` on the key words of its concepts, and replace any idea that already appears, even under different wording. The scripts only catch exact concept tags and near-identical text, so this check is on you.
- Lean on specific, scenario-led concepts (a concrete product, user and situation) rather than bare framework names; they are far less likely to collide and closer to real interview prompts.

## 2. Research what's current (for the news questions)
Use web search for the last ~2 weeks of product-management and AI-product news: model/platform launches, notable product decisions, pricing changes, regulation (EU AI Act, India DPDP rules), commerce/messaging platform changes (WhatsApp Business, Shopify). Only use facts you can confirm from the sources; record a `source` URL on those questions.

## 3. Write 30 questions to `drafts/<date>.json`
Work in small batches, so an interrupted run loses little:
- Set a theme with `python3 tools/quiz.py theme "..."` if there is none yet.
- Write **four questions** at a time to `/tmp/batch.json` as a JSON list, mixing areas, then run `python3 tools/quiz.py add /tmp/batch.json`. It checks them and saves them to `drafts/<date>.json`. If it reports a problem, fix the batch and run it again.
- After every batch, commit the draft (`Draft <date> (<n>/30)`) and push to `main`. The next run starts from a fresh clone and picks it up. Drafts don't show on the live site.
- Use the exact topic names that `status` lists.
- At 30, go to step 4. If you can't finish, do what `status` says: leave the pushed draft for the next run, or on the last run publish what exists.

The saved draft looks like this (a batch is just the list of questions):

```json
{"date": "YYYY-MM-DD", "theme": "Short day theme", "questions": [
  {"topic": "...", "concept": "short unique tag", "difficulty": "easy|medium|hard",
   "question": "...", "options": ["A","B","C","D"], "answer": 0,
   "explanation": "Why the correct answer is right (2-4 sentences, teach the idea)",
   "rationales": ["why option A is right/wrong", "...B", "...C", "...D"],
   "interview_tip": "How this comes up in PM interviews and what a strong answer signals",
   "source": "https://... (only for news questions)"}
]}
```

## Purpose
Balendu is preparing for Product Manager interviews at top-tier companies (Google, Meta, Amazon, OpenAI and similar). Every question should build a skill those loops test, at that bar. Scenario-style questions should feel like real interview prompts.

Mix for each day (30 total):
| Area (interview loop it trains) | Count |
|---|---|
| Product sense / design — users, pain points, solutions, trade-offs (Google, Meta "product sense") | 4 |
| Analytical & metrics — success metrics, North Star, funnels, root-causing metric changes (Meta "execution", Google "analytical") | 4 |
| Experimentation — A/B design, stats pitfalls, reading results | 2 |
| Estimation & guesstimates — market sizing, back-of-envelope (one numeric answer, show the method in the explanation) | 2 |
| Strategy & business — positioning, moats, business models, market entry, competition, pricing | 3 |
| Execution & delivery — prioritization, roadmaps, specs, launches, incidents | 3 |
| Behavioural & leadership — stakeholders, conflict, influence, ownership (Amazon Leadership Principles style) | 3 |
| AI product management — LLMs, evals, RAG, agents, cost/latency, safety, ML metrics, AI product strategy | 5 |
| Technical fluency — APIs, system design basics, data, scaling, security | 2 |
| Growth & GTM — acquisition, activation, retention, monetisation | 1 |
| Current events in product/AI (from step 2) | 1 |

Rules:
- Difficulty mix: about 8 easy, 14 medium, 8 hard. Behavioural, product-sense and root-cause scenarios should be the hard ones.
- Exactly one defensibly correct answer. Distractors must be plausible — the answers weaker candidates actually give, not jokes.
- Every rationale explains *why* that option is right or wrong, so a wrong pick teaches something.
- Every question has an `interview_tip`: one or two sentences on how this shows up in a PM interview and what a strong answer signals.
- No "all of the above" / "none of the above". Keep options similar in length.
- Vary contexts: big-tech consumer products, marketplaces, B2B SaaS, WhatsApp/Shopify commerce, Indian D2C, AI assistants.
- Don't worry about answer positions — the finalize script balances them.

## 4. Validate and publish
```
python3 tools/finalize.py drafts/<date>.json
```
It checks the structure, rejects repeated concepts or near-duplicate wording against the ledger, balances answer positions, writes `quizzes/<date>.json`, and updates `quizzes/index.json` and `ledger/asked.jsonl`. If it reports problems, replace those questions and re-run until it prints `OK`.

## 5. Ship and notify
- Commit everything (`Daily quiz <date>`) and push to `main`.
- Confirm `https://balendus.github.io/dailypm/quizzes/<date>.json` returns the new quiz (Pages can take a minute or two).
- Notify Balendu: "Today's 30 PM questions are ready — <theme>. https://balendus.github.io/dailypm/" On a partial day, give the real count instead of 30.

Scores are saved by the page through the `dailypm-scores` Supabase Edge Function (table `public.dailypm_attempts`). The page holds no keys.
