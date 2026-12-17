// Wonder Jar keeps thoughts and sync keys when the shared localStorage is full (Dec 17, 2026).
// Run: python3 -m http.server 4530 in this folder, then node tools/test_storage.js 4530
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4530, URL = 'http://localhost:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fill = () => { let i = 0; const big = 'x'.repeat(100000); try { while (true) localStorage.setItem('filler_' + i++, big); } catch (e) {} try { while (true) localStorage.setItem('fills_' + i++, 'x'.repeat(500)); } catch (e) {} };
const sedonaEntries = () => Object.values(data.records).filter(r => r.type === 'entry' && r.kidId === 'sedona' && !r.deleted).map(r => r.text);
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 412, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  await p.goto(URL); await p.waitForTimeout(300);
  await p.evaluate(() => { localStorage.setItem('wonderjar_phone_owner', JSON.stringify('sedona')); localStorage.setItem('wonderjar_data', JSON.stringify({ records: { entry_old: { id: 'entry_old', type: 'entry', kidId: 'sedona', text: 'From before', date: '2026-12-01', updatedAt: 1 } } })); });
  await p.goto(URL + '?kid=sedona'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => KV.ok && !!(KV.mem.data && KV.mem.data.records.entry_old)), 'the jar is copied into IndexedDB on first open');
  await p.evaluate(fill);
  await p.fill('#transcript-box', 'Sunset walk with the dogs'); await p.click('#save-btn'); await p.waitForTimeout(800);
  await p.goto(URL + '?kid=sedona'); await p.waitForTimeout(1500);
  ok((await p.evaluate(sedonaEntries)).includes('Sunset walk with the dogs'), 'with localStorage full, a new thought is still there after reopening');
  ok((await p.evaluate(sedonaEntries)).includes('From before'), 'older thoughts are kept');
  ok(await p.evaluate(() => { Store.set('gist_id', 'g_full'); return Store.get('gist_id') === 'g_full'; }), 'a sync key saved while localStorage is full is kept');
  await p.reload(); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => Store.get('gist_id') === 'g_full'), 'and survives a reopen');
  ok(errs.length === 0, 'no JS errors ' + JSON.stringify(errs));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
