/* Ranking, filtering, search and the no-AI briefing. Pure functions, no page access.
   Rule for this file: a manager must be able to see why any item is where it is. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.WR_ENGINE = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const IMPACT = {
    critical: { pts: 30, label: 'Money or data at risk' },
    customer: { pts: 25, label: 'A customer is affected' },
    release: { pts: 20, label: 'A release depends on it' },
    normal: { pts: 14, label: 'Planned team work' },
    internal: { pts: 8, label: 'Internal task' }
  };
  const LEVELS = { now: { min: 60, name: 'Act now' }, today: { min: 35, name: 'Today' }, watch: { min: 0, name: 'Watch' } };
  const MIN = 60000;

  const t = (s) => new Date(s).getTime();
  const mins = (from, to) => Math.round((t(to) - t(from)) / MIN);
  const dayDiff = (from, to) => {
    const a = new Date(from), b = new Date(to);
    return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / (1440 * MIN));
  };
  const pad = (n) => String(n).padStart(2, '0');
  const clock = (s) => { const d = new Date(s); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function span(m) {
    m = Math.abs(m);
    if (m < 60) return m + 'm';
    if (m < 1440) return Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '');
    const h = Math.floor((m % 1440) / 60);
    return Math.floor(m / 1440) + 'd' + (h ? ' ' + h + 'h' : '');
  }
  function when(s, now) {
    const d = dayDiff(now, s);
    const day = d === 0 ? 'today' : d === 1 ? 'tomorrow' : d === -1 ? 'yesterday' : DAYS[new Date(s).getDay()];
    return day + ' ' + clock(s);
  }
  function dueText(item, now) {
    if (!item.due) return 'No due date';
    const m = mins(now, item.due);
    if (m < 0) return 'Overdue by ' + span(m);
    if (dayDiff(now, item.due) === 0) return 'Due in ' + span(m);
    return 'Due ' + when(item.due, now);
  }

  /* Priority score, 0 to 100. Five parts, each with a visible reason. */
  function score(item, now) {
    const parts = [];
    const imp = IMPACT[item.impact];
    parts.push({ key: 'impact', name: 'Impact', pts: imp.pts, max: 30, why: imp.label });

    let tp = 0;
    if (item.due) {
      const m = mins(now, item.due), d = dayDiff(now, item.due);
      tp = m < 0 ? 25 : m <= 240 ? 22 : d === 0 ? 18 : d === 1 ? 12 : d <= 7 ? 6 : 0;
    }
    parts.push({ key: 'time', name: 'Time left', pts: tp, max: 25, why: dueText(item, now) });

    const n = item.blocked ? item.blocked.who.length : 0;
    parts.push({ key: 'blocking', name: 'People blocked', pts: item.blocked ? Math.min(20, 10 + 5 * n) : 0, max: 20,
      why: n === 0 ? 'Nobody is blocked' : n === 1 ? '1 person can\'t continue' : n + ' people can\'t continue' });

    parts.push({ key: 'you', name: 'Needs you', pts: item.needsYou ? 15 : 0, max: 15, why: item.needsYou || 'No decision needed from you' });

    const quiet = item.lastReply ? mins(item.lastReply, now) : 0;
    const silent = quiet >= 1440;
    parts.push({ key: 'silence', name: 'Gone quiet', pts: silent ? 10 : 0, max: 10, why: silent ? 'No reply for ' + span(quiet) : 'Last update ' + span(quiet) + ' ago' });

    const total = parts.reduce((a, p) => a + p.pts, 0);
    // A blocked release that nobody has answered for a day is always urgent, whatever it adds up to.
    const rule = item.impact === 'release' && item.blocked && silent ? 'A release is stuck and nobody has replied for a day' : null;
    const level = rule || total >= LEVELS.now.min ? 'now' : total >= LEVELS.today.min ? 'today' : 'watch';
    return { total, level, parts, rule };
  }

  /* What moved an item since the start of the day, in words. Replays the score with only what was known then. */
  function moved(item, since, now) {
    const seen = item.signals.map((s) => s.at).filter((a) => t(a) <= t(since)).sort();
    if (!seen.length) return { isNew: true, text: 'First message today at ' + clock(item.signals.map((s) => s.at).sort()[0]) };
    const then = score(Object.assign({}, item, { lastReply: seen[seen.length - 1], blocked: item.blocked && t(item.blocked.since) <= t(since) ? item.blocked : null }), since);
    const cur = score(item, now), diff = cur.total - then.total;
    if (!diff) return { diff, text: 'No change since ' + clock(since) };
    const why = cur.parts.map((p, n) => [p.key, p.pts - then.parts[n].pts]).filter((x) => x[1]).map(([k, d]) =>
      ({ time: 'the deadline is closer', blocking: d > 0 ? 'someone got blocked' : 'nobody is blocked now', silence: d > 0 ? 'it went quiet' : 'someone replied' }[k]));
    return { diff, text: (diff > 0 ? 'Up ' : 'Down ') + Math.abs(diff) + ' since ' + clock(since) + ': ' + why.join(' and ') };
  }

  /* Short reason shown under each title. Biggest contributors first, two at most plus the deadline. */
  function reasons(item, now) {
    const s = score(item, now);
    const out = s.parts.filter((p) => p.key !== 'time' && p.key !== 'you' && p.pts >= 10)
      .sort((a, b) => b.pts / b.max - a.pts / a.max).slice(0, 2).map((p) => p.why);
    return out.length ? out : [IMPACT[item.impact].label];
  }

  /* Merge the manager's own actions over the source data. */
  function applyState(items, state) {
    return items.map((i) => {
      const o = Object.assign({}, i);
      if (state.owner && i.id in state.owner) {
        o.owner = state.owner[i.id];
        if (o.owner && i.needsOwner) o.needsYou = null; // naming an owner was the decision
      }
      if (state.decided && state.decided[i.id] != null) { // the manager has answered: nobody waits on her here any more
        o.needsYou = null;
        o.decision = (i.options || [])[state.decided[i.id]] || null;
        if (o.decision && o.decision.draft) o.draft = o.decision.draft;
        if (o.blocked && o.blocked.by === 'you') o.blocked = null;
      }
      if (state.done && state.done[i.id]) o.doneAt = state.done[i.id];
      if (state.reopened && state.reopened[i.id]) o.doneAt = null;
      if (state.snoozed && state.snoozed[i.id]) { o.snoozedUntil = state.snoozed[i.id]; o.snoozedAt = (state.snoozedAt || {})[i.id]; }
      return o;
    });
  }
  const isDone = (i) => !!i.doneAt;
  /* A new message ends a snooze early. */
  const wokenBy = (i) => !isDone(i) && i.snoozedUntil && i.snoozedAt ? i.signals.find((s) => t(s.at) > t(i.snoozedAt)) || null : null;
  const isSnoozed = (i, now) => !isDone(i) && !!i.snoozedUntil && t(i.snoozedUntil) > t(now) && !wokenBy(i);
  const isActive = (i, now) => !isDone(i) && !isSnoozed(i, now);

  function rank(items, now) {
    return items.map((i) => Object.assign({}, i, { score: score(i, now) }))
      .sort((a, b) => (b.score.level === 'now') - (a.score.level === 'now') || b.score.total - a.score.total || t(a.due || '2100-01-01') - t(b.due || '2100-01-01') || a.id.localeCompare(b.id));
  }

  const FILTERS = {
    open: { name: 'All open', test: (i, now) => isActive(i, now) },
    you: { name: 'Needs you', test: (i, now) => isActive(i, now) && (!!i.needsYou || !!(i.blocked && i.blocked.by === 'you')) },
    blocked: { name: 'Blocked', test: (i, now) => isActive(i, now) && !!i.blocked },
    unassigned: { name: 'No owner', test: (i, now) => isActive(i, now) && !i.owner },
    snoozed: { name: 'Snoozed', test: (i, now) => isSnoozed(i, now) },
    done: { name: 'Done', test: (i) => isDone(i) }
  };
  const filter = (items, key, now, person) => items.filter((i) => FILTERS[key].test(i, now) && (!person || i.owner === person));

  /* One row per blocked person, people waiting on the manager first, then longest wait.
     Snoozed items still count: hiding a card does not unblock anyone. */
  function blockedPeople(items, now) {
    const rows = [];
    items.filter((i) => !isDone(i) && i.blocked).forEach((i) => i.blocked.who.forEach((p) =>
      rows.push({ person: p, item: i.id, by: i.blocked.by, on: i.blocked.on, mins: mins(i.blocked.since, now) })));
    return rows.sort((a, b) => (b.by === 'you') - (a.by === 'you') || b.mins - a.mins);
  }

  /* Search. Plain words match text; a few words such as "blocked" or "overdue" act as filters. */
  const INTENTS = {
    blocked: (i, now) => !isDone(i) && !!i.blocked, stuck: (i, now) => !isDone(i) && !!i.blocked,
    overdue: (i, now) => !isDone(i) && i.due && t(i.due) < t(now), late: (i, now) => !isDone(i) && i.due && t(i.due) < t(now),
    unassigned: (i) => !isDone(i) && !i.owner, done: (i) => isDone(i), snoozed: (i, now) => isSnoozed(i, now)
  };
  const STOP = new Set(['who', 'is', 'are', 'the', 'a', 'an', 'what', 'whats', 'on', 'of', 'for', 'to', 'in', 'my', 'me', 'show', 'items', 'work', 'with', 'by', 'and']);
  function search(items, q, now, nameOf, src) {
    const words = q.toLowerCase().replace(/[^\p{L}\p{N}#.\-\s]/gu, ' ').split(/\s+/).filter((w) => w && !STOP.has(w));
    if (!words.length) return [];
    const intents = words.filter((w) => w in INTENTS), terms = words.filter((w) => !(w in INTENTS));
    const out = [];
    items.forEach((i) => {
      if (src && !i.signals.some((s) => s.src === src)) return;
      if (!intents.every((w) => INTENTS[w](i, now))) return;
      const fields = [
        [i.title, 6], [i.id, 6], [i.owner ? nameOf(i.owner) : 'no owner', 4], [i.summary, 2],
        [i.blocked ? 'waiting on ' + nameOf(i.blocked.by) + ' ' + i.blocked.on + ' ' + i.blocked.who.map(nameOf).join(' ') : '', 3]
      ].concat(i.signals.map((s) => [s.ref + ' ' + s.who + ' ' + s.src + ' ' + s.text, 2]));
      let pts = intents.length;
      const all = terms.every((w) => {
        let best = 0;
        fields.forEach(([f, weight]) => { if (f.toLowerCase().includes(w)) best = Math.max(best, weight); });
        pts += best; return best > 0;
      });
      if (!all) return;
      const hit = terms.length ? i.signals.find((s) => terms.some((w) => (s.ref + ' ' + s.who + ' ' + s.text).toLowerCase().includes(w))) : null;
      out.push({ item: i, pts, hit });
    });
    return out.sort((a, b) => b.pts - a.pts || score(b.item, now).total - score(a.item, now).total);
  }

  /* Plain briefing built from rules. Used when Claude can't be reached. */
  function ruleBriefing(items, now, nameOf) {
    const active = rank(items.filter((i) => isActive(i, now)), now);
    const urgent = active.filter((i) => i.score.level === 'now');
    const blocked = blockedPeople(items, now);
    const people = new Set(blocked.map((b) => b.person));
    const onYou = new Set(blocked.filter((b) => b.by === 'you').map((b) => b.person));
    const done = items.filter((i) => isDone(i) && dayDiff(now, i.doneAt) === 0);
    const things = (n) => n + (n === 1 ? ' item needs' : ' items need');
    const count = (n) => n + (n === 1 ? ' person is' : ' people are');
    let headline = 'Nothing urgent right now.';
    if (urgent.length && people.size) headline = things(urgent.length) + ' attention now and ' + count(people.size) + ' blocked.';
    else if (urgent.length) headline = things(urgent.length) + ' attention now.';
    else if (people.size) headline = 'Nothing urgent, but ' + count(people.size) + ' blocked.';
    const points = urgent.slice(0, 4).map((i) => ({ text: i.title + '. ' + dueText(i, now) + (i.needsYou ? '. ' + i.needsYou : '') + '.', ids: [i.id] }));
    if (onYou.size) points.push({ text: [...onYou].map(nameOf).join(' and ') + (onYou.size === 1 ? ' is' : ' are') + ' waiting on you.', ids: [...new Set(blocked.filter((b) => b.by === 'you').map((b) => b.item))] });
    if (done.length) points.push({ text: done.length + (done.length === 1 ? ' item was' : ' items were') + ' finished today.', ids: done.slice(0, 3).map((i) => i.id) });
    return { headline, points };
  }

  /* Plain text a manager can paste into Slack. Private items, such as leave and hiring, never appear. */
  function teamUpdate(items, now, nameOf) {
    const open = items.filter((i) => !i.private), out = ['Checkout team, ' + DAYS[new Date(now).getDay()] + ' update'];
    const part = (name, rows) => { if (rows.length) out.push('', name, ...rows.map((r) => '- ' + r)); };
    part('Finished today', open.filter((i) => isDone(i) && dayDiff(now, i.doneAt) === 0).map((i) => i.doneAs || i.title));
    part('Most important now', rank(open.filter((i) => isActive(i, now)), now).slice(0, 3).map((i) =>
      i.title + ' (' + (i.owner ? nameOf(i.owner) : 'no owner yet') + ', ' + dueText(i, now).replace(/^Due in .*/, 'due ' + when(i.due, now)).replace(/^D/, 'd').replace(/^O/, 'o') + ')'));
    const held = {};
    blockedPeople(open, now).forEach((b) => { (held[b.item] = held[b.item] || { b, who: [] }).who.push(nameOf(b.person)); });
    part('Blocked', Object.values(held).map((h) => h.who.join(' and ') + ', waiting on ' + (h.b.by === 'you' ? 'me' : nameOf(h.b.by)) + ' for ' + h.b.on.replace(/^your /, 'my ')));
    return out.join('\n');
  }

  function snoozeOptions(now) {
    const at = (days, h) => { const d = new Date(now); d.setDate(d.getDate() + days); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(h) + ':00'; };
    const toMonday = ((8 - new Date(now).getDay()) % 7) || 7;
    const list = [];
    if (new Date(now).getHours() < 17) list.push({ name: 'Later today, 17:00', until: at(0, 17) });
    list.push({ name: 'Tomorrow, 09:00', until: at(1, 9) });
    if (toMonday > 1) list.push({ name: 'Monday, 09:00', until: at(toMonday, 9) });
    return list;
  }

  return { IMPACT, LEVELS, FILTERS, score, moved, wokenBy, reasons, applyState, isDone, isSnoozed, isActive, rank, filter, blockedPeople, search, ruleBriefing, teamUpdate, snoozeOptions, span, when, clock, dueText, mins, dayDiff };
});
