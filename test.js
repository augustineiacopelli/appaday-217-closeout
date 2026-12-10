// Closeout (AppADay 217) core tests. Run: node test.js
// Reads index.html, pulls out the CORE region, runs it in a Node vm. No dependencies.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const m = html.match(/\/\* CORE-START \*\/([\s\S]*?)\/\* CORE-END \*\//);
assert(m, 'CORE region not found');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(m[1] + '\nthis.CORE = CORE;', ctx);
const C = ctx.CORE;
let passed = 0;
function t(name, fn) { fn(); passed++; console.log('ok  ' + name); }
const deq = (a, b, msg) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, msg);
const sum = (a) => a.reduce((x, y) => x + y, 0);

t('code 128 pattern table is valid', () => {
  assert.strictEqual(C.C128.length, 107);
  C.C128.slice(0, 106).forEach((p, i) => { assert.strictEqual(p.length, 6, 'len ' + i); assert.strictEqual(sum(p.split('').map(Number)), 11, 'sum ' + i); });
  assert.strictEqual(sum(C.C128[106].split('').map(Number)), 13);
  assert.strictEqual(new Set(C.C128).size, 107);
});

t('code 128 AI-0042 switches B to C', () => {
  const v = Array.from(C.code128Values('AI-0042'));
  // Start B, A, I, -, Code C, 00, 42, checksum
  deq(v, [104, 33, 41, 13, 99, 0, 42, 82]);
});

t('code 128 all digits uses set C', () => {
  const v = Array.from(C.code128Values('12345678'));
  deq(v, [105, 12, 34, 56, 78, 47]);
});

t('code 128 mixed string switches B, C, B', () => {
  const v = Array.from(C.code128Values('X123456Y'));
  // B: X, Code C, 12 34 56, Code B, Y
  deq(v.slice(0, -1), [104, 56, 99, 12, 34, 56, 100, 57]);
  let s = v[0]; for (let i = 1; i < v.length - 1; i++) s += v[i] * i;
  assert.strictEqual(v[v.length - 1], s % 103);
});

t('code 128 odd digit run keeps one digit in B', () => {
  const v = Array.from(C.code128Values('A12345'));
  deq(v.slice(0, -1), [104, 33, 17, 99, 23, 45]);
});

t('code 128 short digit run stays in B', () => {
  const v = Array.from(C.code128Values('AB12'));
  deq(v.slice(0, -1), [104, 33, 34, 17, 18]);
});

t('code 128 module count is 11 per symbol plus 13', () => {
  ['AI-0042', '12345678', 'X123456Y', 'hello world'].forEach((s) => {
    const n = C.code128Values(s).length;
    assert.strictEqual(sum(Array.from(C.code128Widths(s))), n * 11 + 13);
  });
  assert(/<svg/.test(C.code128Svg('AI-0042')));
});

t('label grid 5160 positions', () => {
  let p = C.labelPos('5160', 1); deq([p.page, p.x, p.y], [0, 0.1875, 0.5]);
  p = C.labelPos('5160', 3); deq([p.page, p.x, p.y], [0, 5.6875, 0.5]);
  p = C.labelPos('5160', 30); deq([p.page, p.x, p.y], [0, 5.6875, 9.5]);
  p = C.labelPos('5160', 31); deq([p.page, p.x, p.y], [1, 0.1875, 0.5]);
  const lay = C.labelLayout('5160', 3, 5);
  deq(lay.map((q) => [q.row, q.col]), [[1, 1], [1, 2], [2, 0]]);
  p = C.labelPos('5163', 10); deq([p.x, p.y], [4.34375, 8.5]);
  p = C.labelPos('5167', 80); deq([p.x, p.y], [6.46875, 10]);
  // every 5160 label stays on the sheet
  for (let i = 1; i <= 30; i++) { const q = C.labelPos('5160', i); assert(q.x + q.w <= 8.5 && q.y + q.h <= 11); }
});

const it = (o) => Object.assign({ uid: 'u1', updatedAt: 100, updatedBy: 'AA' }, o);
const doc = (items) => ({ schema: 1, projects: {}, rooms: {}, items });

t('merge: remote newer wins, local newer wins', () => {
  let m2 = C.mergeDocs(doc({ u1: it({ description: 'old', updatedAt: 100 }) }), doc({ u1: it({ description: 'new', updatedAt: 200 }) }), 1000);
  assert.strictEqual(m2.items.u1.description, 'new');
  m2 = C.mergeDocs(doc({ u1: it({ description: 'mine', updatedAt: 300 }) }), doc({ u1: it({ description: 'theirs', updatedAt: 200 }) }), 1000);
  assert.strictEqual(m2.items.u1.description, 'mine');
});

t('merge: tombstone versus edit', () => {
  let m2 = C.mergeDocs(doc({ u1: it({ updatedAt: 100 }) }), doc({ u1: it({ deletedAt: 200, updatedAt: 200 }) }), 1000);
  assert(m2.items.u1.deletedAt);
  m2 = C.mergeDocs(doc({ u1: it({ updatedAt: 200 }) }), doc({ u1: it({ deletedAt: 200, updatedAt: 200 }) }), 1000);
  assert(m2.items.u1.deletedAt, 'tie goes to the delete');
  m2 = C.mergeDocs(doc({ u1: it({ updatedAt: 300, description: 'edited later' }) }), doc({ u1: it({ deletedAt: 200, updatedAt: 200 }) }), 1000);
  assert(!m2.items.u1.deletedAt);
});

t('merge: tie broken by updatedBy', () => {
  const m2 = C.mergeDocs(doc({ u1: it({ updatedBy: 'AB', description: 'a' }) }), doc({ u1: it({ updatedBy: 'ZZ', description: 'z' }) }), 1000);
  assert.strictEqual(m2.items.u1.description, 'z');
});

t('merge: new on both sides, photoIds kept from local only', () => {
  const m2 = C.mergeDocs(
    doc({ a: it({ uid: 'a', photoIds: ['p1'] }), b: it({ uid: 'b', updatedAt: 50, photoIds: ['p2'] }) }),
    doc({ c: it({ uid: 'c', photoIds: ['remote'] }), b: it({ uid: 'b', updatedAt: 90, description: 'remote' }) }), 1000);
  deq(Object.keys(m2.items).sort(), ['a', 'b', 'c']);
  deq(Array.from(m2.items.a.photoIds), ['p1']);
  assert.strictEqual(m2.items.b.description, 'remote');
  deq(Array.from(m2.items.b.photoIds), ['p2']);
  assert.strictEqual(m2.items.c.photoIds, undefined);
  assert.strictEqual(C.stripLocal(m2).items.a.photoIds, undefined);
});

t('merge: tombstones purged after 90 days', () => {
  const now = Date.UTC(2027, 5, 1);
  const old = now - 91 * 86400000, recent = now - 10 * 86400000;
  const m2 = C.mergeDocs(doc({ a: it({ uid: 'a', deletedAt: old, updatedAt: old }), b: it({ uid: 'b', deletedAt: recent, updatedAt: recent }) }), null, now);
  deq(Object.keys(m2.items), ['b']);
});

const WSU = C.wsuDispositions();
const mk = (n, o) => Array.from({ length: n }, (_, i) => Object.assign({ uid: 'x' + i, description: 'Chair ' + i, disposition: 'E', qty: 1 }, o || {}));

t('disposal pagination 0, 13, 14, 27 items', () => {
  [[0, 0], [13, 1], [14, 2], [27, 3]].forEach(([n, pages]) => assert.strictEqual(C.disposalPages(mk(n), WSU).length, pages, n + ' items'));
  const p = C.disposalPages(mk(27), WSU);
  deq(p.map((x) => x.rows.length), [13, 13, 1]);
  assert.strictEqual(p[2].parts, 3);
});

t('disposal: qty above 1 stays one row, grouped by code, transfers left out', () => {
  const items = [{ uid: 'a', description: 'Stacking chair', qty: 24, disposition: 'P' }, { uid: 'b', description: 'PC', make: 'Dell', model: 'OptiPlex 7010', qty: 1, disposition: 'E' }, { uid: 'c', description: 'Desk', disposition: 'TR' }];
  const p = C.disposalPages(items, WSU);
  deq(p.map((x) => x.code), ['P', 'E'].sort((x, y) => WSU.findIndex((d) => d.code === x) - WSU.findIndex((d) => d.code === y)));
  assert.strictEqual(p.reduce((n, x) => n + x.rows.length, 0), 2);
  assert.strictEqual(C.disposalItemText(items[0]), 'Stacking chair x 24');
  assert.strictEqual(C.disposalItemText(items[1]), 'PC, Dell OptiPlex 7010');
});

t('transfer grouping by destination', () => {
  const project = { dispositions: WSU, destinations: [{ uid: 'd1', label: 'RSC 201' }, { uid: 'd2', label: 'Facilities warehouse' }] };
  const items = [
    { uid: 'a', disposition: 'TR', destinationUid: 'd1', qty: 2 },
    { uid: 'b', disposition: 'TR', destinationUid: 'd2' },
    { uid: 'c', disposition: 'TR', destinationUid: 'd1' },
    { uid: 'd', disposition: 'TR' },
    { uid: 'e', disposition: 'RD', destNote: 'Chemistry' },
    { uid: 'f', disposition: 'E' }
  ];
  const g = C.groupTransfer(items, project);
  deq(g.map((x) => x.title), ['Facilities warehouse', 'Return to department: Chemistry', 'RSC 201', 'No destination set']);
  assert.strictEqual(g.find((x) => x.title === 'RSC 201').qty, 3);
});

t('AI normalizer: fenced JSON, clamps, unknown category, IT flag, threshold', () => {
  const raw = '```json\n' + JSON.stringify({ items: [
    { description: 'Desktop computer', make: 'Dell', model: 'OptiPlex', category: 'Computer', qty: '1', condition: 'Good', tag: '', serial: '', isIT: true, suggestedDisposition: 'Surplus', photos: [1], bbox: { photo: 1, x: 0.1, y: 0.2, w: 0.3, h: 0.4 }, confidence: { description: 1.4, make: 0.9, model: 0.74, qty: 0.75, condition: -2, category: 0.95 } },
    { description: 'Stacking chairs', category: 'Seating thing', qty: 0, condition: 'excellent', suggestedDisposition: 'Transfer', confidence: { description: 0.9, qty: 0.8, category: 0.9 } },
    { description: '', make: '', model: '' }
  ], roomNotes: 'north wall' }) + '\n```';
  const r = C.normalizeAI(raw, { dispositions: WSU, autoIT: true });
  assert.strictEqual(r.items.length, 2);
  const pc = r.items[0], ch = r.items[1];
  assert.strictEqual(pc.confidence.description, 1);
  assert.strictEqual(pc.confidence.condition, 0);
  assert(!pc.review.description && !pc.review.make && !pc.review.qty, 'at or above threshold is clean');
  assert(pc.review.model, 'model under threshold flagged');
  assert(pc.review.condition, 'zero confidence flagged');
  assert(pc.review.tag, 'computer without tag flagged');
  assert(pc.review.disposition);
  assert.strictEqual(pc.dataErased, 'needed');
  assert(/E e-Cycle/.test(pc.note));
  assert.strictEqual(pc.disposition, 'SU');
  assert.strictEqual(ch.category, 'Other');
  assert(ch.review.category);
  assert.strictEqual(ch.qty, 1);
  assert.strictEqual(ch.condition, '');
  assert(ch.review.condition);
  assert(!ch.review.tag, 'furniture without tag not flagged');
  assert.strictEqual(ch.disposition, 'TR');
  assert(ch.review.destinationUid);
  assert.strictEqual(ch.dataErased, 'NA');
  assert.strictEqual(r.roomNotes, 'north wall');
  const off = C.normalizeAI(raw, { dispositions: C.genericDispositions(), autoIT: false });
  assert.strictEqual(off.items[0].dataErased, '');
  assert(!/e-Cycle/.test(off.items[0].note));
  assert.strictEqual(C.normalizeAI('no json here'), null);
});

t('duplicate check by tag or make and model', () => {
  const cands = [{ uid: 'a', make: 'HP', model: 'LaserJet M404', tag: '' }, { uid: 'b', make: '', model: '', tag: 'WSU-0012' }];
  assert.strictEqual(C.findDuplicate({ uid: 'n', make: 'hp', model: 'Laserjet-M404' }, cands), 'a');
  assert.strictEqual(C.findDuplicate({ uid: 'n', tag: 'wsu 0012' }, cands), 'b');
  assert.strictEqual(C.findDuplicate({ uid: 'n', make: 'HP', model: '' }, cands), null);
});

t('CSV quoting and formula neutralizing', () => {
  const csv = C.buildCsv(['a', 'b', 'c', 'd'], [['=SUM(A1)', 'say "hi", ok', '-5', 'plain'], ['@x', 'line\nbreak', '+1', '']]);
  assert.strictEqual(csv, 'a,b,c,d\r\n\'=SUM(A1),"say ""hi"", ok",\'-5,plain\r\n\'@x,"line\nbreak",\'+1,\r\n');
});

t('item IDs skip existing', () => {
  let r = C.nextItemId('ai', 41, {});
  deq([r.id, r.counter], ['AI-0042', 42]);
  r = C.nextItemId('AI', 41, { 'AI-0042': 1, 'AI-0043': 1 });
  deq([r.id, r.counter], ['AI-0044', 44]);
  assert.strictEqual(C.nextItemId('a.b.c.d', 0, {}).id, 'ABC-0001');
});

t('countdown days', () => {
  assert.strictEqual(C.daysUntil('2026-12-20', new Date(2026, 11, 10, 15)), 10);
  assert.strictEqual(C.daysUntil('2026-12-10', new Date(2026, 11, 10, 23)), 0);
  assert.strictEqual(C.daysUntil('', new Date()), null);
});

t('QR encoder picks versions and draws finder patterns', () => {
  assert.strictEqual(C.qrEncode('hi').version, 1);
  assert.strictEqual(C.qrEncode('x'.repeat(14)).version, 1);
  assert.strictEqual(C.qrEncode('x'.repeat(15)).version, 2);
  assert.strictEqual(C.qrEncode('x'.repeat(213)).version, 10);
  assert.strictEqual(C.qrEncode('x'.repeat(214)), null);
  const q = C.qrEncode('https://script.google.com/macros/s/ABC/exec#pass=closeout-team-pass');
  assert.strictEqual(q.size, 17 + 4 * q.version);
  const row0 = q.modules[0].slice(0, 7).map((b) => (b ? 1 : 0)).join(''), row1 = q.modules[1].slice(0, 7).map((b) => (b ? 1 : 0)).join('');
  assert.strictEqual(row0, '1111111'); assert.strictEqual(row1, '1000001');
  assert.strictEqual(q.modules[q.size - 8][8], true, 'dark module');
  assert(/<svg/.test(C.qrSvg('hello')));
});

console.log('\n' + passed + ' tests passed');
