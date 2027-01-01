# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Wonder Jar is a family gratitude-journal PWA for the Ortiz family: kids type a nightly "happy thought" (or dictate it with their keyboard's 🎤) into a glowing jar and earn rewards (Glimmers, badges, sparks, family milestones). It is a **zero-dependency, no-build static site** — four files total:

- `index.html` — the entire app: all CSS in one `<style>` block (~lines 15–488), all JS in one `<script>` block (~lines 605–2621), organized by `// ---------- section ----------` comment headers.
- `questions.js` — the wonder questions and which one is tonight's (`WonderQ.tonight(person, date)`), shared with Stitch, which carries an unchanged copy. Edit it here, then copy it to the stitch repo. Never reword an old question: entries store the exact words.
- `sw.js` — service worker: network-first caching plus nightly reminder notifications via periodic background sync.
- `manifest.webmanifest`, `icon.svg`, `apple-touch-icon.png`, `icon-192/512.png` — PWA install metadata.
- `og-image.png` — 1200×630 link-preview card (Open Graph tags in `<head>`) so shared links look fun in texts.
- `sedona/`, `river/` — each girl's texted link: a tiny page with her own preview card (`og-<id>.png`) that redirects to `../?kid=<id>`. `openFromLink()` opens her jar (claiming an un-owned phone for her); Settings › "Send a jar link" shares them.

## Development

There is no build step, package manager, or linter. To run locally:

```bash
python3 -m http.server 8000   # any static server works
```

Serve over http(s) — service worker and PWA features don't work from `file://`. Verify changes by exercising the app in a browser.

`test.html` is a zero-dependency browser test harness: it loads the real app in an iframe with the Anthropic API stubbed, drives the UI, and asserts on stored records (currently covering the follow-up Q&A flow). Open `http://localhost:8000/test.html` and check for "PASS" — it snapshots and restores real `wonderjar_*` localStorage around the run. It can also be driven headless (`document.title` becomes `PASS`/`FAIL`, `window.__testDone`/`window.__failures` are set). Extend it when changing entry-saving behavior.

When shipping changes to cached assets, bump the `CACHE` version constant in `sw.js` (e.g. `wonderjar-v11` → `wonderjar-v12`) so installed clients pick up the new files.

## Architecture

### Data model: one flat record store

All persistent state lives in a single object `data = { records: {} }`, keyed by record id. Every record carries `id`, `type`, `updatedAt` (epoch ms), and optionally `deleted: true`. Record types:

- `entry` — a night's thought (`kidId`, `text`, `prompt`, `date`); id `entry_<uid>`. Follow-up answers live on the entry as `followUps: [{ q, a }]` — one pair per unique question, never concatenated into `text` (use `followUpsFor`/`entryFullText` helpers).
- `glimmer`, `badge` — earned rewards per kid; deterministic ids like `badge_<kidId>_<badgeId>`
- `wishspent` — a "Wonder Wish" spent to patch a missed streak night
- `question` — a question Mom or Dad wrote for one night (see Our own questions)
- `reaction` — a parent/sibling heart (+ optional note) on an entry
- `profile_<personId>`, `pin_<personId>`, `reward_<milestone>` — customization, PINs, claimed family milestones

Rules that follow from this design:

- **Never hard-delete a record.** Set `deleted: true` and bump `updatedAt` (tombstone). Sync merge purges tombstones older than 60 days. Every read helper (`entriesFor`, `glimmersFor`, etc.) filters `!r.deleted` — new queries must too.
- **Every mutation must set `updatedAt: Date.now()` and then call `syncAfterChange()`** (saves locally, debounces a Gist push by 1.5s). `saveLocal()` alone is only for non-record state.
- Prefer deterministic record ids (e.g. `pin_dad`, `wishspent_<kid>_<date>`) so the same logical record merges cleanly across devices; use `uid()` only for entries.

### Sync: GitHub Gist, offline-first

`Sync` (in index.html) pulls a JSON file from a Gist, merges per-record by last-write-wins on `updatedAt`, and PATCHes back. Local always works without network; sync status shows via `setSyncDot('pending'|'ok'|'err')`. `pullAndRender()` runs at startup and on tab visibility; if the merge shows this phone holds records the Gist lacks (`Sync.localAhead` — a push cut short when the app closed inside the 1.5s debounce, or a failed sync), it pushes them, so a saved thought can't stay stranded on one phone. A kid's own phone with no sync keys gets a toast on opening her jar (the grey dot alone went unnoticed). `tools/test_resync.js` covers both. Sync is configured through Settings (`gist_token` + `gist_id` in `Store`).

### Storage: IndexedDB too (Dec 17, 2026)

Every app on ortizzle.github.io shares one ~5 MB localStorage, and on Sedona's phone it was full: thoughts (and the sync keys) didn't stick, so her entries never reached the family jar. Now `KV` keeps everything in IndexedDB as well (`wonderjar_db`, store `kv`, key `data`, the same shape Ad Astra and Stitch use). `Store.set('data')` writes to both; any other key localStorage refuses goes to IndexedDB, and `Store.get` reads it back. At start-up (`(async () => { await KV.load(); data = loadStoredData(); … })()`) the two copies are merged, each record's newest `updatedAt` winning. Opening or reading IndexedDB gives up after 3 s; a failed read is never treated as an empty jar. The "out of space" toast only shows when both fail. **Stitch reads both copies** to tick its "Wonder Jar happy thought" task (only the entry's date, never its words). `test.html` sets `window.__noIDB` (its scenarios read localStorage); `tools/test_storage.js` (Playwright) covers the full-storage case.

### Local storage split

`Store` wraps localStorage with the `wonderjar_` prefix. **Device-local** keys: `data` (the record cache), `gist_token`, `gist_id`, `anthropic_key`, `trust_device`, `phone_owner`, `haptics`, `dark_nebula`, `game_high_*`, `seen_reactions_<kid>`. Anything that should follow the family across phones (avatars, tints, PINs) goes in **synced records**, not bare Store keys.

### Time: Arizona is canonical

All date logic goes through the `AZ` helper (`America/Phoenix`, no DST). Dates are `YYYY-MM-DD` strings from `AZ.today()` / `AZ.dateKey()`. Never derive a date key from raw `new Date()` — device timezones would break streaks. `sw.js` has its own copies (`azToday`, `azHour`) since it can't share code with the page.

### Screens and rendering

Five `<section class="screen">`s toggled by `show(screenId)`: `screen-parent` (grown-up view, see below), `screen-profiles` (person picker), `screen-journal` (the jar + capture UI), `screen-sky` (family constellation of shared milestones), `screen-admin` (parent-only entry browser). Rendering is manual re-render functions (`renderProfiles`, `renderStats`, `renderJarFireflies`, `renderAdminList`…); `refreshCurrentView()` re-renders whichever screen is active after a sync pull.

### Key behaviors to preserve

- **One glowing thought per night per kid**: saving when today's entry exists appends to it (newline-joined) rather than creating a second entry. Glimmer/badge/follow-up rewards only fire for genuinely new entries (`isNew`).
- **Follow-up Q&A**: answering a follow-up stores a `{ q, a }` pair on the entry (via `pendingFollowUp`), then invites one more question — capped at `MAX_FOLLOWUPS = 3` per night, and a question the model repeats is silently skipped so each unique question keeps exactly one answer.
- **Tonight's question** (Chris, Dec 31, 2026: the same questions came back too soon; the old date hash looped, 16 of 26 in a month for Sedona). `WonderQ.tonight` walks the whole list (56) before any question repeats, at least 55 nights apart, on a different weekday, and look-alikes at least 6 nights apart. Only the person and the date decide it, so Stitch's "close your day" shows the same one. Shuffle skips anything she wrote about in the last 4 weeks. Two questions are for the girls only (`KIDS_ONLY`).
- **Our own questions** (Chris, Dec 31, 2026): Settings has **✍️ Our own questions**. A `question` record (`text`, `date`, `who`: a person / `girls` / `all`, `by`) takes that night's place in `WonderQ.tonight(person, date, data.records)`; just-her beats both girls beats everyone. The rotation isn't shifted. Later nights never show in a jar (`showPromptListPicker` lists only nights that have come). One that arrives with a sync replaces the question on screen unless she picked her own or is typing (`promptAuto`). **Stitch reads these records too** (never entries' words), so keep the fields. `tools/test_own_questions.js`.
- **Every year** (Jan 1, 2027): `yearly: true` asks again on the same date each year (`nextNight`, `lastNight`; a one-night question beats a yearly one of the same rank), and a year in the words within one of the first year moves along (`textOn`). An entry keeps `questionId`, so `lastTimeFor` finds last year's answer even when the words moved. `QUESTION_IDEAS` only fills in the form.
- **Where a phone opens** (`goHome`; Chris, Jan 1, 2027: “a child and adult version or entry point”): a parent's phone on the **grown-up view**, a girl's own phone in her own jar, a shared phone on everyone's jars; a `?kid=` link still wins. The grown-up view (`renderParentHome`) has tonight for each girl, our own questions, and **Their answers** by person, year (opens on the newest year with any) and question or night, with hearts, search and Print for that year. From a girl's phone it needs the parent code, and is refused if none is set. `tools/test_grownups.js`.
- **Same question, different day**: after a new entry, `lastTimeFor` finds her last answer to the same question and `revealLastTime` shows it (in the celebration queue, before the follow-up). Her own jar only. `tools/test_questions.js` covers both.
- **Streaks** (`statsFor`): today gets grace if not yet filled; an available Wonder Wish (earned every `WISH_EVERY = 7` glowing nights) patches a missing night inside a chain. **`statsFor` is pure** — it reports the nights a wish *would* patch as `pendingWishes` so the streak reads right on every screen, and only `commitWishes()` (called from `renderStats`, i.e. the kid's own jar) writes the `wishspent` records and toasts. Don't reintroduce writes into `statsFor`: it runs for all four people on every profile render, which doesn't save. It also counts distinct *nights*, not entry records, so a cross-device duplicate can't inflate rewards.
- **Celebration queue**: reveals (glimmer, badge, reaction, follow-up) show one at a time via `queueCeleb`/`nextCeleb` — don't stack overlays directly.
- **Phone ownership**: each device remembers whose it is (`phone_owner`, local — a person id or `'family'`), asked once at first launch via `showOwnerPicker` and changeable in Settings. The owner's own jar opens with no code; a parent-owned phone opens every jar and the admin view. PINs (4-digit synced records) are the fallback for borrowed/shared phones: a parent PIN opens any kid's jar, `requireParentPin` gates Settings, and `trust_device` (local) bypasses every prompt. The admin entry browser opens from the Family tab inside a parent's jar.
- **Reminders**: the page pushes `lastEntryByKid` to the service worker (`updateSWMeta` → postMessage → IndexedDB `wonderjar-sw`), and `sw.js` nudges via periodic sync only after 4pm Arizona time.

## Conventions

- **Build DOM with `createElement` + `textContent` only** — the codebase contains zero `innerHTML`. Entry text, notes, and names are user content; keep it that way.
- **No native dialogs** — never `alert`/`confirm`/`prompt`. Use `showModal`, `showInputModal`, `showPinModal`, `showTextModal`, and `toast(msg)` for transient feedback. `toast(msg, { label, onClick })` adds a button and holds 7s instead of 2.6s — that's how delete offers Undo (records are tombstones, so restoring is a flag flip).
- **Entry lists go through `attachEntryList`** (Thoughts and Family tabs) — it provides search across text/follow-ups/prompt/date plus 30-at-a-time paging, and redraws only the list so the search box keeps focus. Don't hand-roll a capped `slice()` list again; older entries become unreachable.
- **Anthropic API is strictly optional.** `askClaude` powers follow-up questions and the Wonder Report/Week of Wonder insights, but every AI path must silently no-op when `anthropic_key` is missing or the request fails — the app fully works without a key. Because failures are silent, a malformed request looks like "nothing happened": verify a real follow-up after changing the call. It targets `claude-sonnet-5` with `thinking: { type: 'disabled' }` — thinking is on by default on current models and shares the `max_tokens` budget, which would truncate a 60-token follow-up question to nothing.
- Tone: all user-facing copy is warm and kid-friendly (ages ~9–12), emoji-rich, never babyish or negative — match the existing voice in prompts, toasts, and badge names.
- `PEOPLE` (Sedona, River, Mom, Dad) is a hardcoded constant; per-person customization layers on top via `profile_*`/`pin_*` records, not by editing the constant shape.
