// Tester round 6 (11 Dec) — seqCustK (customer run key): "&" alone = blank; Ł ł Ø ø Đ đ ß Æ æ Œ œ folded. Pairs that must be the
// same run / different runs. Fake Supabase only. Run: node tests/seq3/r6-c-custkey.test.js
const X = require('../seq/fixs.js');
const { H, rec } = X;
(async () => {
  const browser = await H.chromium.launch();
  const S = X.makeServer(); const a = await X.dev(browser, S, 'office');
  const K = await a.page.evaluate(() => { const L = ['&', ' & ', '&&', '& Sons', 'Smith & Sons', 'Smith and Sons', 'Smith Sons', 'Łukasz Builders', 'Lukasz Builders', 'łukasz builders', 'Øster Homes', 'Oster Homes', 'Đorđe Ltd', 'Dorde Ltd', 'Straße Homes', 'Strasse Homes', 'Æon Homes', 'AEon Homes', 'Œuvre Ltd', 'OEuvre Ltd', 'Homes 🏠', 'Homes', '🏠', '', null, '   ', 'O\'Grady Ltd', 'OGrady Ltd', 'O Grady Ltd', 'Murphy Ltd', 'Murphy Limited', 'Cairn Homes', 'Cairn Homes Ltd', 'Sons'];
    const o = {}; L.forEach(c => { try { o[String(c)] = seqCustK(c); } catch (e) { o[String(c)] = 'ERR ' + e.message; } }); return o; });
  console.log(JSON.stringify(K, null, 1));
  const same = (x, y) => rec('same run: "' + x + '" = "' + y + '"', K[x] === K[y] && K[x] !== '', K[x] + ' / ' + K[y]);
  const diff = (x, y) => rec('different runs: "' + x + '" ≠ "' + y + '"', K[x] !== K[y], K[x] + ' / ' + K[y]);
  const blank = x => rec('"' + x + '" → (no customer) blank key', K[x] === '', JSON.stringify(K[x]));
  ['&', ' & ', '&&', '🏠', '', 'null', '   '].forEach(blank);
  rec('no errors from odd customers', !Object.values(K).some(v => /^ERR/.test(v)), JSON.stringify(K));
  same('Łukasz Builders', 'Lukasz Builders'); same('łukasz builders', 'Lukasz Builders'); same('Øster Homes', 'Oster Homes'); same('Đorđe Ltd', 'Dorde Ltd');
  same('Straße Homes', 'Strasse Homes'); same('Æon Homes', 'AEon Homes'); same('Œuvre Ltd', 'OEuvre Ltd'); same('Smith & Sons', 'Smith and Sons'); same('Homes 🏠', 'Homes');
  same("O'Grady Ltd", 'O Grady Ltd'); rec('INFO "O\'Grady Ltd" vs "OGrady Ltd": ' + (K["O'Grady Ltd"] === K['OGrady Ltd'] ? 'same' : 'different') + ' runs (unchanged behaviour)', true);
  diff('Smith & Sons', 'Smith Sons'); diff('& Sons', 'Smith & Sons'); diff('Cairn Homes', 'Murphy Ltd');
  rec('"& Sons": nothing before "&" → "and" blank (PLAN round 6) → key of "Sons", not "and sons"', K['& Sons'] === K['Sons'] || !/^and\b/.test(K['& Sons']), JSON.stringify(K['& Sons']));
  await a.close(); await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
