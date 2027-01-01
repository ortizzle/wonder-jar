// Mom and Dad write their own question for a night in Settings (Dec 31, 2026).
// Run: python3 -m http.server 4530 in this folder, then node tools/test_own_questions.js 4530
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4530, URL = 'http://localhost:' + PORT + '/', SHOT = process.env.SHOTS;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = []; let gist = { records: {} };
  const phone = async (owner) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOT ? 2 : 1 }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.route('https://api.github.com/gists/**', async r => { if (r.request().method() === 'PATCH') gist = JSON.parse(JSON.parse(r.request().postData()).files['wonder-jar-data.json'].content); await r.fulfill({ json: { files: { 'wonder-jar-data.json': { content: JSON.stringify(gist) } } } }); });
    await p.goto(URL); await p.waitForTimeout(300);
    await p.evaluate(o => { localStorage.setItem('wonderjar_phone_owner', JSON.stringify(o)); localStorage.setItem('wonderjar_gist_token', '"t"'); localStorage.setItem('wonderjar_gist_id', '"g"'); }, owner);
    await p.goto(URL); await p.waitForTimeout(900); return p;
  };
  const add = async (p, text, back, who) => { await p.fill('#own-q-text', text); if (back != null) await p.fill('#own-q-date', await p.evaluate(n => addDays(AZ.today(), n), back)); if (who) await p.selectOption('#own-q-who', who); await p.click('#own-q-save'); await p.waitForTimeout(150); };
  const recs = p => p.evaluate(() => questionRecs().map(r => [r.text, r.date === AZ.today() ? 0 : r.date === addDays(AZ.today(), 1) ? 1 : r.date, r.who, r.by].join('|')));
  const D = await phone('dad'), S = await phone('sedona');
  // she already has her jar open when Dad adds one
  await S.goto(URL + '?kid=sedona'); await S.waitForTimeout(900);
  const usual = await S.evaluate(() => WonderQ.tonight('sedona', AZ.today())), q = () => S.locator('#prompt-text').innerText();
  ok(await q() === usual, 'with none written, the usual question');
  await D.click('#ph-settings'); await D.waitForTimeout(200);
  await D.click('#own-q-save'); ok((await recs(D)).length === 0, 'an empty one isn’t saved');
  await add(D, 'What was the best part\nof the cabin?'); await add(D, 'What’s your birthday wish?', 1, 'sedona'); await add(D, 'Family night: best memory of the year?', 1, 'all');
  ok((await recs(D)).sort().join() === ['What was the best part of the cabin?|0|girls|dad', 'What’s your birthday wish?|1|sedona|dad', 'Family night: best memory of the year?|1|all|dad'].sort().join(), 'three saved, each with its night, who, and from Dad');
  await add(D, 'Another for tonight?', 0, 'girls'); ok((await recs(D)).length === 3 && /already has a question for both girls/.test(await D.evaluate(() => document.body.innerText)), 'a second one for the same night and girls is stopped, and says why');
  await add(D, 'Too late?', -1, 'river'); ok((await recs(D)).length === 3, 'not for a night that’s gone');
  if (SHOT) { await D.waitForTimeout(3000); await D.locator('#own-q-text').scrollIntoViewIfNeeded(); await D.screenshot({ path: SHOT + '/ownq-settings.png' }); }
  await D.waitForTimeout(2200); ok(Object.values(gist.records).filter(r => r.type === 'question').length === 3, 'they reach the family Gist');
  ok(await D.evaluate(() => [...document.querySelectorAll('.settings-section')].find(s => /own questions/.test(s.innerText)).querySelectorAll('button:not([style*="none"]),input:not([type=checkbox]),.toggle-row,select,textarea').values().every(e => e.getBoundingClientRect().height >= 44) && document.querySelector('.settings-box').scrollWidth <= document.querySelector('.settings-box').clientWidth), '44px to tap, nothing runs off the side');
  // her phone pulls
  await S.evaluate(() => pullAndRender()); await S.waitForTimeout(300);
  ok(await q() === 'What was the best part of the cabin?' && /from dad/i.test(await S.locator('#prompt-label').innerText()), 'it shows in the jar she already had open, “from Dad”'); if (SHOT) await S.screenshot({ path: SHOT + '/ownq-jar.png' });
  await S.evaluate(() => showPromptListPicker()); const picks = await S.locator('.prompt-list-btn').allInnerTexts(); await S.locator('.modal-overlay .btn-secondary').click();
  ok(picks[0] === 'What was the best part of the cabin?' && picks.length === 57 && !picks.some(x => /birthday wish|Family night/.test(x)), 'the question list has tonight’s; later ones stay a surprise');
  const T = (k, n) => S.evaluate(([k, n]) => WonderQ.tonight(k, addDays(AZ.today(), n), data.records), [k, n]);
  ok(/birthday wish/.test(await T('sedona', 1)) && /Family night/.test(await T('river', 1)) && /Family night/.test(await T('mom', 1)), 'one just for her beats the family one; everyone else gets the family one');
  ok(await S.evaluate(() => [0, 2, 3, 9].every(n => WonderQ.tonight('dad', addDays(AZ.today(), n), data.records) === WonderQ.tonight('dad', addDays(AZ.today(), n))) && [2, 3, 9].every(n => WonderQ.tonight('sedona', addDays(AZ.today(), n), data.records) === WonderQ.tonight('sedona', addDays(AZ.today(), n)))), 'every other night keeps the usual question');
  // she is typing: a change doesn't swap the question under her
  await S.fill('#transcript-box', 'The hot cocoa'); await D.locator('[data-q] button:has-text("Change")').first().click(); await D.fill('#own-q-text', 'What was the coziest part of the cabin?'); await D.click('#own-q-save'); await D.waitForTimeout(2200);
  ok((await recs(D)).length === 3, 'Change edits it, no copy'); await S.evaluate(() => pullAndRender()); await S.waitForTimeout(300); ok(await q() === 'What was the best part of the cabin?', 'while she’s writing, her question stays put');
  await S.click('#save-btn'); await S.waitForTimeout(600); ok(await S.evaluate(() => entriesFor('sedona')[0].prompt) === 'What was the best part of the cabin?', 'her thought keeps the question she answered');
  await S.waitForTimeout(2200); await D.evaluate(() => pullAndRender()); await D.waitForTimeout(300);
  await D.locator('[data-q] button:has-text("Change")').first().click(); await D.click('#own-q-save'); await D.waitForTimeout(150); ok(/Sedona already wrote tonight/.test(await D.evaluate(() => document.body.innerText)), 'Dad is told when she already wrote tonight');
  // remove, undo, ask again
  await D.locator('[data-q] button:has-text("Remove")').first().click(); await D.waitForTimeout(150); ok((await recs(D)).length === 2, 'Remove'); await D.locator('button:has-text("Undo")').last().click(); await D.waitForTimeout(150); ok((await recs(D)).length === 3, 'and Undo');
  await D.evaluate(() => { for (let i = 1; i < 6; i++) data.records['question_p' + i] = { id: 'question_p' + i, type: 'question', text: 'Old ' + i, who: 'river', date: addDays(AZ.today(), -i), by: 'mom', updatedAt: Date.now() }; saveLocal(); document.querySelector('.modal-overlay').remove(); openSettings(); });
  ok(await D.locator('button:has-text("Ask again")').count() === 3, 'the last 3 already asked, the rest behind Show all'); await D.click('button:has-text("Show all 5")'); await D.locator('button:has-text("Ask again")').last().click(); await D.fill('#own-q-date', await D.evaluate(() => addDays(AZ.today(), 5))); await D.click('#own-q-save'); await D.waitForTimeout(150);
  ok((await recs(D)).filter(x => /^Old 5/.test(x)).length === 2 && (await recs(D)).some(x => /^Old 5.*river\|dad/.test(x)), 'Ask again makes a new one and leaves the old');
  ok(errs.length === 0, 'no JS errors ' + JSON.stringify(errs));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
