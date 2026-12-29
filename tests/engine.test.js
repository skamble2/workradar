const test = require('node:test'), assert = require('node:assert');
const D = require('../js/data.js'), E = require('../js/engine.js'), B = require('../js/briefing.js');
const NOW = D.NOW, name = (id) => (D.people.find((p) => p.id === id) || { name: id }).name;
const none = { owner: {}, done: {}, snoozed: {}, reopened: {} };
const base = () => E.applyState(D.items, none);
const active = (i) => E.rank(i.filter((x) => E.isActive(x, NOW)), NOW);

test('four items need attention now, duplicate refunds first', () => {
  const now = active(base()).filter((i) => i.score.level === 'now').map((i) => i.id);
  assert.equal(now[0], 'wr-1'); assert.deepEqual([...now].sort(), ['wr-1', 'wr-2', 'wr-3', 'wr-4']);
});
test('scores stay in range and equal the sum of their parts', () => {
  for (const i of base()) { const s = E.score(i, NOW); assert.equal(s.total, s.parts.reduce((a, p) => a + p.pts, 0)); assert.ok(s.total >= 0 && s.total <= 100); s.parts.forEach((p) => assert.ok(p.pts <= p.max)); }
});
test('five people are blocked, two of them by the manager, manager ones first', () => {
  const b = E.blockedPeople(base(), NOW);
  assert.equal(new Set(b.map((x) => x.person)).size, 5); assert.deepEqual(b.map((x) => x.by === 'you').slice(0, 3), [true, true, false]);
});
test('marking done unblocks people; snoozing does not', () => {
  assert.equal(E.blockedPeople(E.applyState(D.items, { ...none, done: { 'wr-2': NOW } }), NOW).length, 3);
  const s = E.applyState(D.items, { ...none, snoozed: { 'wr-2': '2026-12-16T09:00' } });
  assert.equal(E.blockedPeople(s, NOW).length, 5); assert.ok(!active(s).some((i) => i.id === 'wr-2'));
});
test('recording a decision frees the person waiting on the manager', () => {
  const s = E.applyState(D.items, { ...none, decided: { 'wr-1': 0 } });
  assert.ok(!E.blockedPeople(s, NOW).some((b) => b.person === 'ananya'));
  assert.ok(E.score(s.find((i) => i.id === 'wr-1'), NOW).total < 60);
});
test('a snoozed item comes back when its time passes', () => {
  const s = E.applyState(D.items, { ...none, snoozed: { 'wr-2': '2026-12-16T09:00' } }).find((i) => i.id === 'wr-2');
  assert.ok(E.isActive(s, '2026-12-16T09:01'));
});
test('giving the customer escalation an owner removes the decision and lowers its score', () => {
  const i = E.applyState(D.items, { ...none, owner: { 'wr-3': 'arjun' } }).find((x) => x.id === 'wr-3');
  assert.equal(i.needsYou, null); assert.ok(E.score(i, NOW).total < 60);
});
test('search finds people, refs and state words', () => {
  const q = (s, src) => E.search(base(), s, NOW, name, src).map((r) => r.item.id);
  assert.deepEqual(q('who is blocked').sort(), ['wr-1', 'wr-2', 'wr-4', 'wr-5']);
  assert.equal(q('PR #904')[0], 'wr-2'); assert.ok(q('halden').includes('wr-3')); assert.equal(q('waiting on Kabir')[0], 'wr-2');
  assert.deepEqual(q('overdue'), ['wr-6']); assert.deepEqual(q('zzzz'), []); assert.ok(!q('kabir', 'email').includes('wr-2'));
});
test('rules briefing works for a full and an empty list', () => {
  assert.match(E.ruleBriefing(base(), NOW, name).headline, /4 items need attention now and 5 people are blocked/);
  assert.equal(E.ruleBriefing(base().map((i) => ({ ...i, doneAt: NOW })), NOW, name).headline, 'Nothing urgent right now.');
});
const rows = () => B.facts(active(base()), base().filter(E.isDone), E, NOW, name);
const sums = () => B.totals(active(base()), base().filter(E.isDone), E.blockedPeople(base(), NOW));
test('AI answers are rejected or trimmed when they cite unknown items', () => {
  assert.equal(B.check({ headline: 'x', points: [{ text: 'made up', ids: ['wr-99'] }] }, rows(), sums()), null);
  assert.equal(B.check('hello', rows(), sums()), null);
  const ok = B.check({ headline: 'x', points: [{ text: 'a', ids: ['wr-1', 'wr-99'] }, { text: 'b', ids: [] }] }, rows(), sums());
  assert.deepEqual(ok.points, [{ text: 'a', ids: ['wr-1'] }]);
});
test('AI answers with invented numbers or times are dropped', () => {
  const ok = B.check({ headline: '4 items need attention', points: [{ text: '41 customers were paid twice before 16:30', ids: ['wr-1'] }, { text: '57 customers were paid twice', ids: ['wr-1'] }, { text: 'The run is at 17:30', ids: ['wr-1'] }] }, rows(), sums());
  assert.equal(ok.points.length, 1);
  assert.equal(B.check({ headline: '9 people are blocked', points: [{ text: 'a', ids: ['wr-1'] }] }, rows(), sums()), null);
});
test('the saved first briefing passes the same checks', () => {
  assert.equal(B.check(D.seedBriefing, rows(), sums()).points.length, D.seedBriefing.points.length);
});
test('a decision swaps in the matching message', () => {
  const i = E.applyState(D.items, { ...none, decided: { 'wr-1': 1 } }).find((x) => x.id === 'wr-1');
  assert.equal(i.decision.name, 'Pause all refunds'); assert.match(i.draft, /pause all refunds/);
});
test('the team update leaves out private items', () => {
  const u = E.teamUpdate(base(), NOW, name);
  assert.match(u, /Finished today/); assert.match(u, /Dev Patel, waiting on IT Security/); assert.doesNotMatch(u, /leave|Interview/i);
});
test('every link between items points at a real item', () => {
  D.items.forEach((i) => (i.linked || []).forEach((l) => assert.ok(D.items.some((x) => x.id === l.id))));
});
test('the API route refuses bad input and passes a checked answer through', async () => {
  const h = require('../api/briefing.js');
  const call = async (method, body) => { let out = {}; const res = { status(c) { out.code = c; return this; }, json(j) { out.body = j; return this; } }; await h({ method, body }, res); return out; };
  delete process.env.ANTHROPIC_API_KEY; assert.equal((await call('POST', { rows: [{ id: 'wr-1' }] })).code, 503);
  process.env.ANTHROPIC_API_KEY = 'test'; assert.equal((await call('GET')).code, 405); assert.equal((await call('POST', { prompt: 'hi' })).code, 400);
  const real = global.fetch;
  global.fetch = async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: '```json\n{"headline":"H","points":[{"text":"T","ids":["wr-1"]}]}\n```' }] }) });
  const r = await call('POST', { rows: [{ id: 'wr-1' }] }); global.fetch = real; delete process.env.ANTHROPIC_API_KEY;
  assert.equal(r.code, 200); assert.equal(r.body.headline, 'H');
});

test('a blocked release that went quiet is always urgent, and only then', () => {
  const i = base().find((x) => x.id === 'wr-4'), s = E.score(i, NOW);
  assert.ok(s.total < 60); assert.equal(s.level, 'now'); assert.ok(s.rule);
  assert.equal(E.score({ ...i, lastReply: NOW }, NOW).rule, null); assert.equal(E.score({ ...i, blocked: null }, NOW).rule, null);
});
test('a new message ends a snooze early', () => {
  const st = { ...none, snoozed: { 'wr-2': '2026-12-15T17:00' }, snoozedAt: { 'wr-2': NOW } };
  const quiet = E.applyState(D.items, st).find((i) => i.id === 'wr-2'); assert.ok(E.isSnoozed(quiet, NOW));
  const items = D.items.map((i) => i.id === 'wr-2' ? { ...i, signals: i.signals.concat(D.news.signal) } : i);
  const back = E.applyState(items, st).find((i) => i.id === 'wr-2'); assert.ok(E.isActive(back, NOW)); assert.equal(E.wokenBy(back).who, 'Meera Iyer');
});
test('every score change since 09:00 has a reason', () => {
  base().filter((i) => !E.isDone(i)).forEach((i) => { const m = E.moved(i, D.DAY_START, NOW); assert.ok(m.isNew || !m.diff || /: ./.test(m.text), i.id); });
});
test('a comment on its own never raises a score', () => {
  base().filter((i) => !E.isDone(i)).forEach((i) => assert.ok(E.score({ ...i, lastReply: NOW }, NOW).total <= E.score(i, NOW).total));
});
