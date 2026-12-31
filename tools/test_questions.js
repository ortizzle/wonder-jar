// Tonight's question: no repeats for 55 nights, the same in Stitch, and "last time you said" when one returns (Dec 31, 2026).
// Run: python3 -m http.server 4530 in this folder, then node tools/test_questions.js 4530
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4530, URL = 'http://localhost:' + PORT + '/', SHOT = process.env.SHOTS;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 412, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  await p.goto(URL); await p.waitForTimeout(300);
  const r = await p.evaluate(() => ['sedona', 'river', 'mom', 'dad'].map(k => { const L = WonderQ.listFor(k).length, last = {}; let min = 999, d = '2026-12-31', first = new Set(), same = 0; for (let i = 0; i < 800; i++) { const q = WonderQ.tonight(k, d); if (last[q] != null) { min = Math.min(min, i - last[q]); if ((i - last[q]) % 7 === 0) same++; } last[q] = i; if (i < L) first.add(q); d = addDays(d, 1); } return { k, L, min, seen: Object.keys(last).length, first: first.size }; }));
  ok(r[0].L === 56 && r.every(x => x.min >= x.L - 1 && x.seen === x.L && x.first >= x.L - 1), 'every question comes round, none sooner than the whole list: ' + JSON.stringify(r));
  ok(await p.evaluate(() => new Set(WonderQ.QUESTIONS).size === 56 && WonderQ.tonight('sedona', '2026-12-01') && !WonderQ.listFor('dad').some(q => /your sister/.test(q))), 'no doubles, earlier dates work, and the girls-only ones stay out of a parent’s jar');
  // an earlier answer to tonight's question, one to another question, and River's
  const t = await p.evaluate(() => { const today = AZ.today(), q = WonderQ.tonight('sedona', today), E = (id, kidId, date, text, prompt, x) => [id, Object.assign({ id, type: 'entry', kidId, date, text, prompt, updatedAt: 5 }, x)];
    localStorage.setItem('wonderjar_phone_owner', '"sedona"');
    localStorage.setItem('wonderjar_data', JSON.stringify({ records: Object.fromEntries([E('a', 'sedona', addDays(today, -120), 'The oldest one', q), E('b', 'sedona', addDays(today, -60), 'We made cinnamon rolls', q), E('c', 'sedona', addDays(today, -58), 'Deleted one', q, { deleted: true }), E('d', 'river', addDays(today, -3), 'River’s words', q), E('e', 'sedona', addDays(today, -2), 'Another', WonderQ.QUESTIONS.find(x => x !== q))]) })); return q; });
  await p.goto(URL + '?kid=sedona'); await p.waitForTimeout(1200);
  ok(await p.locator('#prompt-text').innerText() === t, 'her jar opens with tonight’s question');
  const recent = await p.evaluate(() => data.records.e.prompt); let hit = 0; for (let i = 0; i < 80; i++) { await p.evaluate(() => pickPrompt(true)); if (await p.evaluate(() => currentPrompt) === recent) hit++; }
  ok(hit === 0, 'Shuffle skips one she answered this month'); await p.evaluate(() => pickPrompt(false));
  await p.fill('#transcript-box', 'Played cards by the fire'); await p.click('#save-btn');
  let seen = ''; for (let i = 0; i < 14 && !seen; i++) { await p.waitForTimeout(500); const m = p.locator('.modal-overlay').last(); if (await m.count()) { const x = await m.innerText(); if (/different day/.test(x)) { seen = x; if (SHOT) await p.screenshot({ path: SHOT + '/last.png' }); } await m.locator('.btn-primary').click(); } }
  ok(/We made cinnamon rolls/.test(seen) && !/oldest|Deleted|River/.test(seen), 'after she writes, she sees her own last answer: ' + seen.replace(/\n+/g, ' | '));
  await p.waitForTimeout(800); while (await p.locator('.modal-overlay').count()) { await p.locator('.modal-overlay .btn-primary').last().click(); await p.waitForTimeout(300); }
  await p.fill('#transcript-box', 'And cocoa'); await p.click('#save-btn'); await p.waitForTimeout(2500);
  ok(!/different day/.test(await p.evaluate(() => document.body.innerText)), 'adding more tonight doesn’t show it again');
  ok(await p.evaluate(() => entriesFor('sedona').find(e => e.date === AZ.today()).text) === 'Played cards by the fire\nAnd cocoa', 'both parts are saved in tonight’s glow');
  ok(errs.length === 0, 'no JS errors ' + JSON.stringify(errs));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
