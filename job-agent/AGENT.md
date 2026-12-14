# Daily routine (run every morning until Daniel says he is hired)

## Note on repo access
Scheduled sessions can only push if the repository is among the routine's sources (set in claude.ai/code/routines, Edit, Repository). `add_repo` does not exist in scheduled sessions. If `git push` returns 403, say so in ONE line inside the email.

Read first: `profile.md` (goal, constraints, rules), `cv/master_en.md` (only source of CV facts), `companies.yaml`, `tracker/applications.csv`.

## Steps
1. **Search.** Run `python3 tools/search_jsearch.py --max-queries 6`. It makes 6 JSearch requests (free plan is capped monthly: never loop or re-run it the same day). Results: `output/candidates.json`.
   - Also check 3-5 target companies per day from `companies.yaml` (rotate): use WebSearch for "<company> careers remote <tier A role>", and public ATS endpoints (greenhouse/lever/ashby) if the host is reachable. Record the detected `ats` in companies.yaml.
2. **Judge.** The script's score is only a first pass. Read each top candidate's description yourself and keep only real fits: tier A/B role, remote from Ecuador or global/LatAm, pay >= USD 1,000/month or unknown, not senior-only. Drop geo-restricted ones.
3. **Prepare (top 3-5 only).** For each: save a tailored CV to `prepared/<date>/<company>-<role>/cv.md` and the note to `prepared/<date>/<company>-<role>/cover_note.md` (tracked in git; NO phone or email in these files) (reorder and re-word `master_en.md`; never invent; remove `[ADD METRIC]`/`[TBC]` lines) and a short cover note (5-7 sentences, specific to the company, honest about AI-assisted development). Do NOT submit anything. Do NOT fill in phone/email in committed files.
4. **Track.** Append rows to `tracker/applications.csv` with status `prepared` (or `listed` for manual-only boards).
5. **Email summary** (this session's FINAL message is the email body; it must always be the offers summary, with any error mentioned in one short line inside it, never as a separate last message), format in `profile.md`. Be short. End with: "Reply with which ones to send."
6. **Persist.** `git add job-agent && git commit` and push to branch `claude/kind-meitner-f1waob` (tracker, companies.yaml, seen_jobs.json and `prepared/`; `output/` and contact data are gitignored). Do not send any message after the email summary..

## When Daniel approves one
Open a live session: fill the form (Playwright is preinstalled), attach the tailored CV, stop at the final button, show a screenshot, and submit only after a second explicit "send".

## Which CV to send (say it for every recommended offer)
Variants in Daniel's files: product-owner, customer-success, solutions-presales, growth-marketing (English); field-sales Spanish and English (for in-person consumer-goods sales roles in Ecuador).
