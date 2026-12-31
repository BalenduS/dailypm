#!/usr/bin/env python3
"""Helpers for the daily run, so it never has to load the whole ledger.

  python3 tools/quiz.py status              what to do now: date, progress, what is still missing
  python3 tools/quiz.py seen "a|b" "c d"    past questions matching each pattern (regex, any case)
  python3 tools/quiz.py add batch.json      check a small batch (a JSON list of questions) and save it to today's draft
  python3 tools/quiz.py theme "Day theme"   set today's theme
"""
import json, re, sys
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

from finalize import INDEX, LEDGER, ROOT, fail, find_problems

MIX = {"Product Sense": 4, "Metrics": 4, "Experimentation": 2, "Estimation": 2, "Strategy": 3, "Execution": 3,
       "Behavioural": 3, "AI Product": 5, "Technology": 2, "Growth": 1, "Current Events": 1}
TOTAL = sum(MIX.values())
LAST_RUN_HOUR = 7  # from 7 AM IST, publish whatever exists rather than wait for another run
NOW = datetime.now(timezone(timedelta(hours=5, minutes=30)))
TODAY = NOW.strftime("%Y-%m-%d")
DRAFT = ROOT / "drafts" / f"{TODAY}.json"


def ledger():
    return [json.loads(l) for l in LEDGER.read_text().splitlines() if l.strip()]


def load():
    return json.loads(DRAFT.read_text()) if DRAFT.exists() else {"date": TODAY, "theme": "", "questions": []}


def save(d):
    DRAFT.write_text(json.dumps(d, ensure_ascii=False, indent=1))


def missing(qs):
    have = Counter(q["topic"] for q in qs)
    return {t: n - have[t] for t, n in MIX.items() if n > have[t]}


def status():
    print("date:", TODAY, "| IST time:", NOW.strftime("%H:%M"))
    for f in sorted((ROOT / "drafts").glob("*.json")):
        if f.stem < TODAY and not (ROOT / "quizzes" / f.name).exists():
            print(f"earlier unpublished draft: {f.stem} -> python3 tools/finalize.py drafts/{f.name}")
    if (ROOT / "quizzes" / f"{TODAY}.json").exists():
        print("state: DONE, today's quiz is already published")
        return
    d = load()
    n = len(d["questions"])
    print(f"state: {'RESUME, an earlier run stopped' if n else 'NEW'} at {n}/{TOTAL}" if n < TOTAL else "state: READY to finalize")
    print("theme:", d["theme"] or "(not set)")
    print("still needed:", missing(d["questions"]))
    print("difficulty so far:", dict(Counter(q["difficulty"] for q in d["questions"])), "(target 8 easy, 14 medium, 8 hard)")
    print("already in draft:", [q["concept"] for q in d["questions"]])
    print("recent themes to avoid:", [q["theme"] for q in json.loads(INDEX.read_text())["quizzes"][:7]])
    print("if this run cannot finish:", "PUBLISH what exists" if NOW.hour >= LAST_RUN_HOUR else "leave the pushed draft for the next run")


def seen(patterns):
    past = ledger()
    for pat in patterns:
        hits = [p for p in past if re.search(pat, p["concept"] + " " + p["question"], re.I)]
        print(f"[{pat}] {len(hits)} past")
        for p in hits[-6:]:
            print("   ", p["date"], "|", p["concept"])


def add(path):
    batch = json.loads(Path(path).read_text())
    if not isinstance(batch, list) or not batch:
        fail("batch must be a non-empty JSON list of questions")
    d = load()
    qs = d["questions"] + batch
    problems = find_problems(qs, [p for p in ledger() if p["date"] != TODAY])
    have = Counter(q.get("topic") for q in qs)
    problems += [f"topic '{t}' has {n}, allowed {MIX.get(t, 0)}" for t, n in have.items() if n > MIX.get(t, 0)]
    if problems:
        print("\n".join(problems))
        fail("nothing saved; fix the batch and run add again")
    save({**d, "questions": qs})
    print(f"SAVED {len(qs)}/{TOTAL}; still needed: {missing(qs)}")


if __name__ == "__main__":
    cmd, args = (sys.argv[1] if len(sys.argv) > 1 else ""), sys.argv[2:]
    if cmd == "status":
        status()
    elif cmd == "seen" and args:
        seen(args)
    elif cmd == "add" and len(args) == 1:
        add(args[0])
    elif cmd == "theme" and args:
        save({**load(), "theme": " ".join(args)})
    else:
        fail(__doc__)
