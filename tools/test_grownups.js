// The grown-up view, where each phone opens, and questions that come back every year (Jan 1, 2027).
// Run: python3 -m http.server 4530 in this folder, then node tools/test_grownups.js 4530
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4530, URL = 'http://localhost:' + PORT + '/', SHOT = process.env.SHOTS;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const E = (id, kidId, date, text, prompt, x) => [id, Object.assign({ id, type: 'entry', kidId, date, text, prompt, updatedAt: Date.parse(date + 'T20:00:00-07:00') }, x)];
  const NY = 'What do you want to remember from 2026?';
  const base = () => Object.fromEntries([E('a', 'sedona', '2026-12-31', 'The cabin with everybody', NY), E('b', 'river', '2026-12-31', 'Learning to skate', NY, { questionId: 'question_ny' }), E('c', 'sedona', '2026-12-30', 'Cocoa', 'When did time fly today?'), E('d', 'river', '2026-12-12', 'Just some words', ''), E('e', 'dad', '2026-12-30', 'Dad words', 'When did time fly today?'),
    ['question_ny', { id: 'question_ny', type: 'question', text: NY, date: '2026-12-31', who: 'girls', by: 'dad', yearly: true, updatedAt: 5 }]]);
  const phone = async (owner, when, recs, q = '') => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOT ? 2 : 1 }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.(googleapis|gstatic)|accounts\.google/, r => r.abort()); await p.clock.setFixedTime(new Date(when));
    await p.addInitScript(([o, d]) => { if (localStorage.getItem('wonderjar_data')) return; if (o) localStorage.setItem('wonderjar_phone_owner', JSON.stringify(o)); localStorage.setItem('wonderjar_data', JSON.stringify({ records: d })); window.print = () => {}; }, [owner, recs || base()]);
    await p.goto(URL + q); await p.waitForTimeout(500); return p;
  };
  const scr = p => p.evaluate(() => document.querySelector('.screen.active').id), txt = (p, s) => p.locator(s).innerText();
  const D = await phone('dad', '2027-01-01T18:00:00-07:00');
  ok(await scr(D) === 'screen-parent' && /Hi, Dad/.test(await txt(D, '#ph-title')), 'Dad’s phone opens on the grown-up view');
  ok(/2026 · 4/.test(await D.locator('#ph-year [aria-pressed=true]').innerText()), 'on Jan 1 with nothing written yet, it opens on 2026');
  ok(await D.locator('[data-tonight]').count() === 2 && /Nothing yet · last wrote Thu, Dec 31, 2026/.test(await txt(D, '[data-tonight=sedona]')), 'Tonight, a card per girl');
  const qs = await D.locator('#ph-list .ph-q').allInnerTexts(), l = await txt(D, '#ph-list');
  ok(qs[0] === NY && /cabin[\s\S]*Learning to skate|skate[\s\S]*cabin/.test(l) && !/Dad words/.test(l), 'both girls’ answers sit under the same question'); ok(qs.includes('✍️ Writing freely'), 'free writing has its own place');
  if (SHOT) { await D.screenshot({ path: SHOT + '/gu-top.png' }); await D.evaluate(() => document.getElementById('ph-who').scrollIntoView()); await D.screenshot({ path: SHOT + '/gu-answers.png' }); }
  await D.locator('#ph-list button:has-text("Love it")').first().click(); ok(await D.evaluate(() => Object.values(data.records).some(r => r.type === 'reaction' && r.from === 'dad')), 'a heart from there is from Dad');
  await D.click('#ph-who button:has-text("River")'); ok(!/cabin/.test(await txt(D, '#ph-list')) && /skate/.test(await txt(D, '#ph-list')), 'just River'); await D.click('#ph-who button:has-text("Everyone")'); ok(/Dad words/.test(await txt(D, '#ph-list')), 'everyone');
  await D.click('#ph-who button:has-text("Both girls")'); await D.fill('#ph-search', 'skate'); ok(await D.locator('#ph-list .entry-row').count() === 1, 'search'); await D.fill('#ph-search', '');
  await D.click('#ph-by button:has-text("By night")'); ok(await D.locator('#ph-list .ph-q').count() === 0 && await D.locator('#ph-list .entry-row').count() === 4, 'by night');
  await D.click('#ph-year button:has-text("Print 2026")'); const bk = await D.evaluate(() => document.getElementById('print-book').textContent); ok(/Sedona & River's Wonder Jar · 2026/.test(bk) && !/Dad words/.test(bk), 'Print makes the girls’ 2026 book');
  ok(/No parent code yet/.test(await txt(D, '#ph-note')), 'it says when there’s no parent code');
  ok(await D.evaluate(() => [...document.querySelectorAll('#screen-parent button')].every(e => e.getBoundingClientRect().height >= 43.5) && document.getElementById('screen-parent').scrollWidth <= 390), '44px to tap, nothing off the side');
  await D.click('text=My jar'); ok(await scr(D) === 'screen-journal', 'his own jar is one tap'); await D.click('#back-btn'); ok(await scr(D) === 'screen-parent', 'and ← comes back');
  // write one: yearly, from an idea
  await D.click('#ph-add'); ok(/2027/.test(await D.locator('#own-q-list').innerText()) && /every year/.test(await D.locator('#own-q-list').innerText()) && /remember from 2027\?/.test(await D.locator('#own-q-list').innerText()), 'the New Year question is set for Dec 31, 2027, about 2027');
  await D.click('button:has-text("New Year’s Day")'); ok(await D.inputValue('#own-q-text') === NY && await D.inputValue('#own-q-date') === '2027-01-01' && await D.isChecked('#own-q-yearly'), 'an idea fills in the form: tonight, about 2026, every year');
  if (SHOT) await D.screenshot({ path: SHOT + '/gu-form.png' });
  await D.click('button:has-text("Birthday")'); ok(await D.inputValue('#own-q-date') === '', 'a birthday asks for its date'); await D.click('#own-q-save'); ok(await D.evaluate(() => questionRecs().length) === 1, 'and can’t be saved without one');
  await D.fill('#own-q-date', '2027-03-04'); await D.selectOption('#own-q-who', 'river'); await D.click('#own-q-save'); await D.waitForTimeout(100);
  ok(await D.evaluate(() => questionRecs().some(r => r.yearly && r.who === 'river' && r.date === '2027-03-04' && r.by === 'dad')), 'then it’s saved, every year');
  await D.locator('.modal-box button:has-text("Done")').click(); ok(/birthday/.test(await txt(D, '#ph-own')) && /1 more/.test(await txt(D, '#ph-own')), 'the next one shows on the grown-up view');
  // the rules
  const R = (who, date, recs) => D.evaluate(([w, d, r]) => WonderQ.tonight(w, d, r), [who, date, recs]), y = { q: { id: 'q', type: 'question', text: 'In 2026, and the trip in 2019?', date: '2026-12-31', who: 'girls', yearly: true }, l: { id: 'l', type: 'question', text: 'Leap?', date: '2028-02-29', who: 'all', yearly: true } };
  ok(await R('river', '2028-12-31', y) === 'In 2028, and the trip in 2019?' && !/2026/.test(await R('river', '2025-12-31', y)), 'the year moves along, other years don’t, and never before its first night');
  ok(await R('dad', '2029-02-28', y) === 'Leap?' && await R('dad', '2032-02-29', y) === 'Leap?' && await R('dad', '2032-02-28', y) !== 'Leap?', 'Feb 29 comes on the 28th in other years');
  ok(await R('river', '2027-12-31', Object.assign({ o: { id: 'o', type: 'question', text: 'Once', date: '2027-12-31', who: 'girls' } }, y)) === 'Once', 'one for a single night goes ahead of a yearly one');
  // a year later, her phone: her own jar, her last answer
  const S = await phone('sedona', '2027-12-31T19:00:00-07:00');
  ok(await scr(S) === 'screen-journal' && await txt(S, '#who-name') === 'Sedona', 'Sedona’s phone opens in her own jar'); ok(await txt(S, '#prompt-text') === 'What do you want to remember from 2027?', 'the question is back, about 2027');
  await S.fill('#transcript-box', 'The ocean'); await S.click('#save-btn');
  let seen = ''; for (let i = 0; i < 14 && !seen; i++) { await S.waitForTimeout(400); const m = S.locator('.modal-overlay').last(); if (await m.count()) { const x = await m.innerText(); if (/different day/.test(x)) seen = x; await m.locator('.btn-primary').click(); } }
  ok(/Dec 31, 2026 you said/.test(seen) && /cabin/.test(seen), 'and she sees what she said for 2026: ' + seen.replace(/\n+/g, ' | '));
  const both = await S.evaluate(() => data.records); const D2 = await phone('mom', '2027-12-31T21:00:00-07:00', both); ok(/The ocean/.test(await txt(D2, '[data-tonight=sedona]')), 'Mom sees tonight’s answer'); await D2.click('#ph-year button:has-text("All years")'); const g = await txt(D2, '#ph-list'); ok((await D2.locator('#ph-list .ph-q').allInnerTexts()).filter(x => /want to remember/.test(x)).length === 1 && /ocean/.test(g) && /cabin/.test(g), 'both years under one question');
  // who may open it
  await S.click('#back-btn'); ok(await scr(S) === 'screen-profiles', '← on her phone goes to everyone’s jars'); await S.click('#parent-btn'); ok(await scr(S) === 'screen-profiles' && /A parent can set a code first/.test(await S.evaluate(() => document.body.innerText)), 'no parent code: her phone can’t open the grown-up view');
  const K = await phone('river', '2027-01-01T18:00:00-07:00', Object.assign(base(), { pin_dad: { id: 'pin_dad', type: 'pin', personId: 'dad', pin: '1234', updatedAt: 5 }, pin_sedona: { id: 'pin_sedona', type: 'pin', personId: 'sedona', pin: '9999', updatedAt: 5 } }));
  await K.click('#back-btn'); await K.click('#parent-btn'); ok(await K.locator('.pin-input').count() > 0 && await scr(K) === 'screen-profiles', 'with a code, it asks for it');
  const F = await phone('family', '2027-01-01T18:00:00-07:00'); ok(await scr(F) === 'screen-profiles', 'a shared phone opens on everyone’s jars'); await F.click('#parent-btn'); ok(await scr(F) === 'screen-parent' && await F.locator('button:has-text("Love it")').count() === 0, 'and can open the view, without hearts from nobody');
  const L = await phone('dad', '2027-01-01T18:00:00-07:00', null, '?kid=river'); ok(await scr(L) === 'screen-journal' && await txt(L, '#who-name') === 'River', 'a girl’s link still opens her jar');
  ok(errs.length === 0, 'no JS errors ' + JSON.stringify(errs));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e.message); process.exit(1); });
