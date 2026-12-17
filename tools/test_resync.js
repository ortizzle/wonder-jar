// A thought whose Gist push never happened (app closed within the 1.5s debounce, a sync hiccup)
// is pushed the next time the jar opens, not left stranded on one phone (Dec 17, 2026).
// Run: python3 -m http.server 4530 in this folder, then node tools/test_resync.js 4530
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4530, URL = 'http://localhost:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 412, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  // a fake Gist that already has an older thought from another phone
  let gist = { records: { entry_river: { id: 'entry_river', type: 'entry', kidId: 'river', text: 'Pancakes', date: '2026-12-16', updatedAt: 5 } } };
  let patches = 0;
  await p.route('https://api.github.com/gists/**', async r => {
    if (r.request().method() === 'PATCH') { patches++; gist = JSON.parse(JSON.parse(r.request().postData()).files['wonder-jar-data.json'].content); }
    await r.fulfill({ json: { files: { 'wonder-jar-data.json': { content: JSON.stringify(gist) } } } });
  });
  await p.goto(URL); await p.waitForTimeout(300);
  await p.evaluate(() => {
    localStorage.setItem('wonderjar_phone_owner', JSON.stringify('sedona'));
    localStorage.setItem('wonderjar_gist_token', JSON.stringify('t')); localStorage.setItem('wonderjar_gist_id', JSON.stringify('g'));
    // saved on the phone, never pushed
    localStorage.setItem('wonderjar_data', JSON.stringify({ records: { entry_stranded: { id: 'entry_stranded', type: 'entry', kidId: 'sedona', text: 'Hot cocoa night', date: '2026-12-17', updatedAt: Date.now() } } }));
  });
  await p.goto(URL); await p.waitForTimeout(3500);
  ok(!!gist.records.entry_stranded, 'the stranded thought reaches the Gist on the next open');
  ok(!!gist.records.entry_river, 'the other phone\'s thought is kept');
  ok(await p.evaluate(() => !!data.records.entry_river), 'and pulled onto this phone');
  const before = patches; await p.reload(); await p.waitForTimeout(3500);
  ok(patches === before, 'once in sync, opening the jar doesn\'t push again');
  // no sync keys on her own phone: she's told
  await p.evaluate(() => { localStorage.removeItem('wonderjar_gist_token'); localStorage.removeItem('wonderjar_gist_id'); });
  await p.goto(URL + '?kid=sedona'); await p.waitForTimeout(1500);
  ok(/isn.t linked to the family/.test(await p.evaluate(() => document.body.innerText)), 'an unlinked jar says so on its owner\'s phone');
  ok(errs.length === 0, 'no JS errors ' + JSON.stringify(errs));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
