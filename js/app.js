/* Screens, routing and actions. All ranking lives in engine.js. */
(function () {
  const D = self.WR_DATA, E = self.WR_ENGINE, B = self.WR_BRIEFING, NOW = D.NOW;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'workradar-v1';

  /* ---------- state ---------- */
  const blank = () => ({ owner: {}, done: {}, snoozed: {}, reopened: {}, snoozedAt: {}, decided: {}, log: [], votes: [], briefing: null });
  let state = blank(), undo = null, demo = 'normal', showUpdate = false, busy = false, aiError = '';
  let feed = { filter: 'open', person: '' }, find = { q: '', src: '' }, drafts = {};
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) state = Object.assign(blank(), s); } catch (e) { /* storage is optional */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage is optional */ } };

  const nameOf = (id) => id === D.me.id || id === 'you' ? 'you' : (D.people.find((p) => p.id === id) || { name: id }).name;
  const first = (id) => nameOf(id).split(' ')[0];
  const ownerText = (id) => !id ? 'No owner' : id === D.me.id ? 'You' : nameOf(id);
  const srcName = (id) => D.sources.find((s) => s.id === id).name;

  function all() {
    const news = demo === 'news' ? D.news : null;
    const source = D.items.map((i) => news && i.id === news.item ? Object.assign({}, i, { signals: i.signals.concat(news.signal), lastReply: news.signal.at }) : i);
    const items = E.applyState(source, state);
    return demo === 'clear' ? items.map((i) => Object.assign(i, { doneAt: i.doneAt || NOW, snoozedUntil: null })) : items;
  }
  const active = (items) => E.rank(items.filter((i) => E.isActive(i, NOW)), NOW);

  /* The briefing is stale as soon as the work it describes changes. */
  const mark = () => JSON.stringify([state.owner, state.done, Object.keys(state.snoozed), Object.keys(state.reopened), state.decided]);
  const FRESH = JSON.stringify([{}, {}, [], [], {}]);
  function briefing(items) {
    if (demo === 'clear' || demo === 'noai') return Object.assign(E.ruleBriefing(items, NOW, nameOf), { by: 'rules', stale: false });
    if (state.briefing) return Object.assign({}, state.briefing, { stale: state.briefing.mark !== mark() });
    return Object.assign({}, D.seedBriefing, { by: 'claude', stale: mark() !== FRESH });
  }

  /* ---------- actions ---------- */
  function change(text, fn, id, kind) {
    undo = JSON.stringify(state);
    fn();
    if (kind) state.log.unshift({ at: NOW, kind, item: id, text });
    save(); render(); toast(text, true);
  }
  const itemById = (id) => all().find((i) => i.id === id);
  function finish(id) {
    const i = itemById(id);
    change('You marked "' + i.title + '" done', () => { state.done[id] = NOW; delete state.snoozed[id]; delete state.reopened[id]; }, id, 'done');
  }
  function assign(id, person) {
    change('You assigned "' + itemById(id).title + '" to ' + (person === D.me.id ? 'yourself' : nameOf(person)), () => { state.owner[id] = person; }, id, 'moved');
  }
  function decide(id, n) {
    const i = itemById(id), pick = (i.options || [])[n], freed = i.blocked && i.blocked.by === 'you' ? '. ' + i.blocked.who.map(first).join(' and ') + ' can continue' : '';
    if (pick.done) return finish(id);
    change('You chose "' + pick.name + '"' + freed, () => { state.decided[id] = n; delete drafts[id]; }, id, 'moved');
  }
  function snooze(id, until) {
    change('You snoozed this until ' + E.when(until, NOW), () => { state.snoozed[id] = until; state.snoozedAt[id] = NOW; }, id, 'quiet');
  }
  function reopen(id) {
    change('You reopened "' + itemById(id).title + '"', () => { delete state.done[id]; if (D.items.find((i) => i.id === id).doneAt) state.reopened[id] = true; }, id, 'moved');
  }

  let toastTimer;
  function toast(text, canUndo) {
    const t = $('#toast');
    t.innerHTML = '<span>' + esc(text) + '</span>' + (canUndo ? '<button data-act="undo">Undo</button>' : '<button data-act="hush">Close</button>');
    t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 8000);
  }

  async function newBriefing() {
    if (busy) return;
    busy = true; aiError = ''; render();
    const items = all(), at = mark();
    const done = items.filter((i) => E.isDone(i));
    let next;
    try {
      if (demo === 'noai') throw new Error('unavailable');
      next = Object.assign(await B.ask(B.facts(active(items), done, E, NOW, nameOf), B.totals(active(items), done, E.blockedPeople(items, NOW))), { by: 'claude' });
    } catch (e) {
      next = Object.assign(E.ruleBriefing(items, NOW, nameOf), { by: 'rules' });
      aiError = 'Claude could not be reached, so this version was built from the ranking.';
    }
    state.briefing = Object.assign(next, { mark: at }); busy = false; save(); render();
  }

  /* ---------- shared pieces ---------- */
  const link = (i) => '<a href="#item-' + i.id + '">' + esc(i.title) + '</a>';
  function due(i) {
    const m = E.mins(NOW, i.due);
    return '<span class="' + (m <= 240 ? 'hot' : 'due') + '">' + esc(E.dueText(i, NOW)) + '</span>';
  }
  function meta(i) {
    const why = E.reasons(i, NOW).map((r) => '<span>' + esc(r) + '</span>').join('');
    const back = E.wokenBy(i);
    return (back ? '<p class="back">Back early from snooze. ' + esc(back.who) + ' wrote: ' + esc(back.text) + '</p>' : '') + '<p class="meta">' + due(i) + '<span>' + esc(ownerText(i.owner)) + '</span>' + why + '</p>';
  }
  function actions(i, o) {
    o = o || {};
    if (E.isDone(i)) return demo === 'clear' ? '' : '<div class="acts"><button class="btn" data-act="reopen" data-id="' + i.id + '">Reopen</button></div>';
    if (E.isSnoozed(i, NOW)) return '<div class="acts"><button class="btn" data-act="wake" data-id="' + i.id + '">Bring back now</button></div>';
    const lab = ' aria-label="', on = ': ' + esc(i.title) + '"';
    return '<div class="acts"><span class="pop"><button class="btn' + (o.main ? ' main' : '') + '" data-act="menu" data-menu="assign" data-id="' + i.id + '" aria-haspopup="true" aria-expanded="false"' + lab + (i.owner ? 'Reassign' : 'Assign') + on + '>' + (i.owner ? 'Reassign' : 'Assign') + '</button></span>' +
      '<button class="btn" data-act="done" data-id="' + i.id + '"' + lab + 'Mark done' + on + '>Mark done</button>' +
      '<span class="pop"><button class="btn" data-act="menu" data-menu="snooze" data-id="' + i.id + '" aria-haspopup="true" aria-expanded="false"' + lab + 'Snooze' + on + '>Snooze</button></span></div>';
  }

  const choices = (i) => !i.options ? '' : '<div class="acts pick">' + i.options.map((o, n) => '<button class="btn' + (n ? '' : ' main') + '" data-act="decide" data-n="' + n + '" data-id="' + i.id + '">' + esc(o.name) + '</button>').join('') + '</div>';

  /* ---------- radar: angle = person, distance from the centre = priority ---------- */
  function radar(items) {
    const W = 600, H = 326, cx = 300, cy = 316, R = 250, r = (s) => R - (s / 100) * 215;
    const cols = [{ id: null, name: 'No owner' }].concat(D.people, [{ id: D.me.id, name: 'Yours' }]);
    const step = 180 / cols.length, pt = (deg, rad) => [cx - Math.cos(deg * Math.PI / 180) * rad, cy - Math.sin(deg * Math.PI / 180) * rad];
    const arc = (rad, fill, extra) => '<path d="M' + (cx - rad) + ' ' + cy + 'A' + rad + ' ' + rad + ' 0 0 1 ' + (cx + rad) + ' ' + cy + 'Z" fill="' + fill + '" ' + (extra || '') + '/>';
    let s = arc(R, '#eaf4f8') + arc(r(35), '#b9d9e7') + arc(r(60), '#f9e3ef', 'stroke="#a80f68" stroke-width="1.5" stroke-dasharray="5 4"');
    cols.forEach((c, n) => {
      if (n) { const a = pt(n * step, 26), b = pt(n * step, R); s += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="#8fb4c6" stroke-width="1"/>'; }
      const mid = (n + .5) * step, l = pt(mid, R + 12), anchor = mid < 75 ? 'end' : mid > 105 ? 'start' : 'middle';
      s += '<text class="nm" x="' + l[0].toFixed(1) + '" y="' + (l[1] + 4).toFixed(1) + '" text-anchor="' + anchor + '" font-size="16">' + esc(c.name.split(' ')[0] === 'No' ? 'No owner' : c.name.split(' ')[0]) + '</text>';
      const mine = items.filter((i) => (i.owner || null) === c.id);
      mine.forEach((i, k) => {
        const off = mine.length > 1 ? (k - (mine.length - 1) / 2) * Math.min(9, step / mine.length) : 0;
        const p = pt(mid + off, r(i.score.level === 'now' ? Math.max(62, i.score.total) : i.score.total)), col = i.score.level === 'now' ? '#a80f68' : '#1c5a85';
        const shape = i.blocked
          ? '<rect class="dot" x="' + (p[0] - 8) + '" y="' + (p[1] - 8) + '" width="16" height="16" transform="rotate(45 ' + p[0] + ' ' + p[1] + ')" fill="#f4e5ba" stroke="' + col + '" stroke-width="3"/>'
          : '<circle class="dot" cx="' + p[0] + '" cy="' + p[1] + '" r="8" fill="' + col + '" stroke="#fff" stroke-width="2"/>';
        s += '<a href="#item-' + i.id + '" data-tip="' + esc(i.title) + '" aria-label="' + esc(i.title + ', ' + ownerText(i.owner) + ', ' + E.LEVELS[i.score.level].name + (i.blocked ? ', blocked' : '')) + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="17" fill="transparent"/>' + shape + '</a>';
      });
    });
    s += '<text x="' + cx + '" y="' + (cy - 5) + '" text-anchor="middle" font-size="15" font-weight="600">You</text>';
    const key = '<span class="key"><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="#a80f68"/></svg>Act now</span><span class="key"><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="#1c5a85"/></svg>Can wait</span><span class="key"><svg width="16" height="16" aria-hidden="true"><rect x="4" y="4" width="8" height="8" transform="rotate(45 8 8)" fill="#f4e5ba" stroke="#1c5a85" stroke-width="2"/></svg>Blocked</span><span>Closer to you means more urgent.</span>';
    return '<div class="radar"><svg viewBox="-34 26 ' + (W + 68) + ' ' + (H - 36) + '" role="group" aria-label="Team radar. Each mark is one item, placed under its owner.">' + s + '</svg><p class="cap" id="cap">' + key + '</p></div>';
  }

  /* ---------- screens ---------- */
  function today() {
    const items = all(), act = active(items), b = briefing(items), now = act.filter((i) => i.score.level === 'now');
    const rest = act.filter((i) => i.score.level !== 'now').slice(0, 5);
    const blocked = demo === 'clear' ? [] : E.blockedPeople(items, NOW);
    const holds = [...new Set(blocked.map((r) => r.item))].map((id) => Object.assign({}, blocked.find((r) => r.item === id), { names: blocked.filter((r) => r.item === id).map((r) => nameOf(r.person)) }));
    const stuck = new Set(blocked.map((r) => r.person)).size;
    const cite = (ids) => ids.map((id) => '<a class="cite" href="#item-' + id + '">' + id.toUpperCase() + '</a>').join(', ');
    const by = busy ? '<span>Claude is reading ' + act.length + ' items</span>'
      : '<span>' + (b.by === 'claude' ? 'Written by Claude from the items linked above.' : esc(aiError || (demo === 'noai' ? 'Claude is unavailable, so this version was built from the ranking.' : 'Built from the ranking, without AI.'))) + '</span>' + (b.stale ? '<span class="stale">You have changed things since this was written.</span>' : '');
    const log = state.log.filter((e) => e.kind !== 'quiet').concat(D.events, demo === 'news' ? [{ at: D.news.signal.at, kind: 'moved', item: D.news.item, text: 'Meera warned that release 4.12 could slip' }] : []).sort((x, y) => new Date(y.at) - new Date(x.at));
    const last = state.votes[state.votes.length - 1];
    const vote = '<div class="vote">' + (last ? '<p>You said this order is ' + (last.agree ? 'right.' : 'wrong. Open an item to see what its score is made of.') + '</p>' : '<p>Is this the right order?</p><button class="btn" data-act="vote" data-key="yes">Yes</button><button class="btn" data-act="vote" data-key="no">No</button>') + '</div>';
    const kinds = { problem: 'Problem', done: 'Finished' };

    return '<div class="hero"><div class="wrap"><section class="brief" aria-busy="' + busy + '"><p class="date">Tuesday 15 December, 15:40</p><h1>' + esc(b.headline) + '</h1><ul>' +
      b.points.map((p) => '<li>' + esc(p.text) + ' ' + cite(p.ids) + '</li>').join('') + '</ul><div class="by">' + by +
      (demo === 'clear' ? '' : '<button class="btn plain" data-act="brief"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Writing' : b.stale ? 'Update briefing' : 'Rewrite briefing') + '</button>') + '</div></section>' + radar(act) + '</div></div>' +
      '<div class="wrap cols"><div><section aria-labelledby="h-now"><div class="sechead"><h2 id="h-now">Needs attention now</h2><p>' + now.length + (now.length === 1 ? ' item' : ' items') + '</p></div>' +
      (now.length ? '<div class="urgent">' + now.map((i) => '<article class="row"><h3>' + link(i) + '</h3>' + meta(i) + (i.needsYou ? '<p class="ask"><b>Your call:</b> ' + esc(i.needsYou) + '</p>' + choices(i) : i.blocked ? '<p class="ask"><b>Held by ' + esc(nameOf(i.blocked.by)) + ':</b> ' + esc(i.blocked.on) + '</p>' : '') + actions(i) + '</article>').join('') + '</div>' + vote
        : '<div class="row"><p>Nothing here needs you in the next few hours.</p></div>') + '</section>' +
      '<section aria-labelledby="h-top"><div class="sechead"><h2 id="h-top">Top work for today</h2>' + (act.length ? '<a href="#priorities">See all ' + act.length + '</a>' : '') + '</div>' +
      (rest.length ? rest.map((i) => '<article class="row slim"><div><h3>' + link(i) + '</h3>' + meta(i) + '</div>' + actions(i) + '</article>').join('') : '<div class="row"><p>The list is empty. Everything open has been finished or snoozed.</p></div>') + '</section></div>' +
      '<div><section class="aground" aria-labelledby="h-block"><div class="sechead"><h2 id="h-block">Who is blocked</h2><p>' + stuck + (stuck === 1 ? ' person' : ' people') + '</p></div>' +
      (blocked.length ? '<ul>' + holds.map((r) => { const it = items.find((i) => i.id === r.item); return '<li><b>' + esc(r.names.join(' and ')) + '</b> ' + (r.names.length > 1 ? 'have' : 'has') + ' waited ' + E.span(r.mins) + '<p>Waiting on ' + (r.by === 'you' ? '<b>you</b>' : esc(nameOf(r.by))) + ' for ' + esc(r.on) + '</p>' + (r.by === 'you' ? '<a class="btn plain" style="display:inline-flex;align-items:center" href="#item-' + r.item + '">Decide</a>' : it.draft ? '<button class="btn plain" data-act="nudge" data-id="' + r.item + '">Copy a nudge to ' + esc(r.by === 'IT Security' ? r.by : first(r.by)) + '</button>' : '') + '</li>'; }).join('') + '</ul>' : '<p style="padding:0 0 14px">Nobody is blocked.</p>') + '</section>' +
      '<section aria-labelledby="h-log"><div class="sechead"><h2 id="h-log">What happened today</h2></div>' + (showUpdate ? '<div class="draft" style="margin:0 0 14px"><div><label for="team">Team update</label><button class="btn plain" data-act="copyupdate">Copy update</button></div><textarea id="team" style="min-height:330px">' + esc(E.teamUpdate(items, NOW, nameOf)) + '</textarea></div><p class="by" style="margin:-4px 0 10px">Leave and hiring items are left out.</p>' : '') + '<button class="btn" data-act="update" aria-expanded="' + showUpdate + '" style="margin-bottom:14px">' + (showUpdate ? 'Hide team update' : 'Write a team update') + '</button><ul class="log">' + log.map((e) => '<li><time>' + E.clock(e.at) + '</time><div><a href="#item-' + e.item + '">' + esc(e.text) + '</a> ' + (kinds[e.kind] ? '<span class="tag ' + e.kind + '">' + kinds[e.kind] + '</span>' : '') + '</div></li>').join('') + '</ul></section></div></div>';
  }

  function feedRow(i, extra) {
    const s = i.score || E.score(i, NOW), open = E.isActive(i, NOW);
    const state = E.isDone(i) ? '<span class="tag done">Done</span>' : E.isSnoozed(i, NOW) ? '<span class="tag">Snoozed until ' + esc(E.when(i.snoozedUntil, NOW)) + '</span>' : '';
    return '<article class="feedrow ' + (open ? s.level : '') + '"><div class="pts" title="Priority score out of 100">' + (open ? '<span class="sr">Priority score </span>' + s.total : '') + '</div><div><h3>' + link(i) + '</h3>' +
      (open ? meta(i) + (s.level === 'watch' ? '' : '<p class="since">' + esc(E.moved(i, D.DAY_START, NOW).text) + '</p>') : '<p class="meta"><span>' + esc(ownerText(i.owner)) + '</span></p>') + (state ? '<p style="margin-top:6px">' + state + '</p>' : '') +
      (open && i.needsYou ? '<p class="ask"><b>Your call:</b> ' + esc(i.needsYou) + '</p>' : '') + (extra || '') + '</div>' + actions(i) + '</article>';
  }

  function priorities() {
    const items = all(), list = E.rank(E.filter(items, feed.filter, NOW, feed.person), NOW);
    const chips = Object.keys(E.FILTERS).map((k) => '<button data-act="filter" data-key="' + k + '" aria-pressed="' + (feed.filter === k) + '">' + E.FILTERS[k].name + ' (' + E.filter(items, k, NOW, feed.person).length + ')</button>').join('');
    const people = '<option value="">Everyone</option>' + D.people.concat(D.me).map((p) => '<option value="' + p.id + '"' + (feed.person === p.id ? ' selected' : '') + '>' + (p.id === D.me.id ? 'You' : esc(p.name)) + '</option>').join('');
    let body = '';
    if (!list.length) {
      const all0 = feed.filter === 'open' && !feed.person;
      const word = { open: 'open items', you: 'items that need you', blocked: 'blocked items', unassigned: 'items without an owner', snoozed: 'snoozed items', done: 'finished items' }[feed.filter];
      body = '<div class="empty"><h2>' + (all0 ? 'All clear' : 'No ' + word + (feed.person ? ' for ' + esc(feed.person === D.me.id ? 'you' : first(feed.person)) : '')) + '</h2><p>' + (all0 ? 'Everything is finished or snoozed. New work will show up here when it arrives.' : 'Try another filter, or go back to the full list.') + '</p><div class="acts">' + (all0 ? '<button class="btn" data-act="filter" data-key="done">See what got finished</button>' : '<button class="btn" data-act="clearfilter">Show all open work</button>') + '</div></div>';
    } else if (['snoozed', 'done'].includes(feed.filter)) body = list.map((i) => feedRow(i)).join('');
    else body = ['now', 'today', 'watch'].map((l) => {
      const g = list.filter((i) => i.score.level === l);
      const hint = { now: 'Handle these before anything else', today: 'Should move before the day ends', watch: 'Fine for now' }[l];
      return g.length ? '<section><div class="group"><h2>' + E.LEVELS[l].name + '</h2><p class="lede" style="margin:0">' + hint + '</p></div>' + g.map((i) => feedRow(i)).join('') + '</section>' : '';
    }).join('');
    return '<div class="wrap page"><h1>Priorities</h1><p class="lede">Ranked by impact, time left, people blocked, whether it needs you, and how long it has been quiet. Open any item to see its score.</p><div class="bar"><div class="chips" role="group" aria-label="Filter">' + chips + '</div><label for="who">Owner <select id="who">' + people + '</select></label></div>' + body + '</div>';
  }

  function highlight(text, q) {
    const w = q.toLowerCase().split(/\s+/).filter((x) => x.length > 1).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!w.length) return esc(text);
    return text.split(new RegExp('(' + w.join('|') + ')', 'gi')).map((p, i) => i % 2 ? '<mark>' + esc(p) + '</mark>' : esc(p)).join('');
  }
  function results() {
    const q = find.q.trim();
    const tries = '<div class="acts">' + ['blocked', 'waiting on Kabir', 'Halden', 'overdue', 'PR #904'].map((x) => '<button class="btn" data-act="try" data-q="' + x + '">' + x + '</button>').join('') + '</div>';
    if (!q) return '<div class="empty"><h2>Search everything at once</h2><p>Look for a person, a customer, a ticket number, or words from a message. You can also type words like blocked, overdue or unassigned.</p>' + tries + '</div>';
    const found = E.search(all(), q, NOW, nameOf, find.src);
    if (!found.length) return '<div class="empty"><h2>Nothing matches "' + esc(q) + '"</h2><p>' + (find.src ? 'You are only looking at ' + srcName(find.src) + '. Try all sources, or a shorter search.' : 'Check the spelling, or try a person or ticket number.') + '</p>' + (find.src ? '<div class="acts"><button class="btn" data-act="src" data-key="">Search all sources</button></div>' : tries) + '</div>';
    return '<p class="lede" style="margin:18px 0 10px">' + found.length + (found.length === 1 ? ' item' : ' items') + '</p>' + found.map((f) => feedRow(f.item, f.hit ? '<p class="quote">' + srcName(f.hit.src) + ', ' + highlight(f.hit.who, q) + ': ' + highlight(f.hit.text, q) + '</p>' : '')).join('');
  }
  function searchPage() {
    const chips = [['', 'All sources']].concat(D.sources.map((s) => [s.id, s.name])).map((s) => '<button data-act="src" data-key="' + s[0] + '" aria-pressed="' + (find.src === s[0]) + '">' + s[1] + '</button>').join('');
    return '<div class="wrap page"><h1>Search</h1><div class="bar"><div class="chips" role="group" aria-label="Source">' + chips + '</div></div><div id="results" aria-live="polite">' + results() + '</div></div>';
  }

  function detail(id) {
    const items = all(), i = items.find((x) => x.id === id);
    if (!i) return '<div class="wrap page"><div class="empty"><h2>This item does not exist</h2><p>The link may be old, or the item was removed.</p><div class="acts"><a class="btn main" style="display:inline-flex;align-items:center" href="#priorities">Go to priorities</a></div></div></div>';
    const s = E.score(i, NOW), open = !E.isDone(i), text = drafts[id] != null ? drafts[id] : i.draft;
    const jiraOld = demo === 'jira' && i.signals.some((x) => x.src === 'jira');
    const status = !open ? '<span class="tag done">Done</span>' : E.isSnoozed(i, NOW) ? '<span class="tag">Snoozed until ' + esc(E.when(i.snoozedUntil, NOW)) + '</span>' : '<span class="tag ' + (s.level === 'now' ? 'now' : '') + '" ' + (s.level === 'now' ? '' : 'style="background:#fff"') + '>' + E.LEVELS[s.level].name + '</span>';
    const facts = [['Owner', ownerText(i.owner)], [open ? 'Due' : 'Finished', open ? E.when(i.due, NOW) + ' (' + i.dueWhat.toLowerCase() + ')' : E.when(i.doneAt, NOW)]];
    if (open && i.blocked) facts.push(['Blocked', i.blocked.who.map(nameOf).join(' and ')], ['Waiting on', (i.blocked.by === 'you' ? 'You' : nameOf(i.blocked.by)) + ', for ' + E.span(E.mins(i.blocked.since, NOW))]);
    const linked = (i.linked || []).map((l) => [items.find((x) => x.id === l.id), l.why]).filter((l) => l[0] && !E.isDone(l[0]));
    const mine = state.log.filter((e) => e.item === id);
    facts.push(['Found in', [...new Set(i.signals.map((x) => srcName(x.src)))].join(', ')], ['Item', i.id.toUpperCase()]);
    return '<div class="' + (open ? s.level : '') + '"><div class="pagehead"><div class="wrap"><a href="#priorities">Back to priorities</a><h1>' + esc(i.title) + '</h1><p class="meta">' + status + (open ? (i.blocked ? '<span class="tag blocked">Blocked</span>' : '') + due(i) : '') + '<span>' + esc(ownerText(i.owner)) + '</span></p>' + actions(i, { main: !i.owner }) + '</div></div>' +
      '<div class="wrap item"><div>' + (open && i.needsYou ? '<div class="call"><h2>Your call</h2><p>' + esc(i.needsYou) + '</p>' + (i.options ? choices(i) : '<p>Use Assign above.</p>') + '</div>' : '') +
      (open && i.decision ? '<div class="call made"><h2>You chose: ' + esc(i.decision.name) + '</h2><p>Now tell ' + esc(i.draftTo.split(' ')[0]) + '. The message below matches your choice.</p></div>' : '') +
      '<section><h2>What is going on</h2><p>' + esc(i.summary) + '</p><p class="by">Summary by Claude, from the ' + i.signals.length + (i.signals.length === 1 ? ' message' : ' messages') + ' below.</p></section>' +
      '<section><h2>Suggested next step</h2><p>' + esc(!open ? 'Nothing left to do.' : i.decision ? 'Send the message below, then mark this done when it is finished.' : i.next) + '</p>' + (open && i.draft ? '<div class="draft"><div><label for="draft">Draft for ' + esc(i.draftTo) + '</label><button class="btn plain" data-act="copy" data-id="' + id + '">Copy message</button></div><textarea id="draft" data-id="' + id + '">' + esc(text) + '</textarea></div><p class="by">WorkRadar never sends messages for you.</p>' : '') + '</section>' +
      '<section><h2>Where this came from</h2>' + (jiraOld ? '<p class="by">Jira messages may be out of date.</p>' : '') + '<ol class="trail">' + i.signals.slice().sort((a, b) => new Date(b.at) - new Date(a.at)).map((x) => '<li><div><span class="src">' + srcName(x.src) + '</span><br><small>' + esc(E.when(x.at, NOW)) + '</small></div><div><p>' + esc(x.text) + '</p><small>' + esc(x.who) + ', ' + esc(x.ref) + '</small></div></li>').join('') + '</ol></section></div>' +
      '<div><section><h2>Details</h2><dl class="facts">' + facts.map((f) => '<dt>' + f[0] + '</dt><dd>' + esc(f[1].charAt(0).toUpperCase() + f[1].slice(1)) + '</dd>').join('') + '</dl></section>' +
      (linked.length ? '<section><h2>Connected work</h2><ul class="log one">' + linked.map((l) => '<li><div>' + link(l[0]) + '<br><small>' + esc(l[1]) + '</small></div></li>').join('') + '</ul></section>' : '') +
      (mine.length ? '<section><h2>Your changes</h2><ul class="log">' + mine.map((e) => '<li><time>' + E.clock(e.at) + '</time><div>' + esc(e.text) + '</div></li>').join('') + '</ul></section>' : '') +
      (open ? '<section class="score"><h2>Why it scores ' + s.total + ' out of 100</h2><p class="since">' + esc(E.moved(i, D.DAY_START, NOW).text) + '</p>' + (s.rule ? '<p class="rule"><b>Always urgent:</b> ' + esc(s.rule.toLowerCase()) + '.</p>' : '') + '<ul>' + s.parts.map((p) => '<li><div class="ln"><span>' + p.name + '</span><span>' + p.pts + ' of ' + p.max + '</span></div><div class="tr"><i style="width:' + (p.pts / p.max * 100) + '%"></i></div><small>' + esc(p.why) + '</small></li>').join('') + '</ul><p class="by">Fixed rules set this score. AI does not. A new comment alone can never raise it.</p></section>' : '') + '</div></div></div>';
  }

  const fault = () => '<div class="fault"><div class="wrap" style="width:100%"><h1>WorkRadar can\'t reach your tools</h1><p>Slack, Jira, GitHub and Email all stopped answering at 15:38. This is usually a network problem. Your assignments and snoozes are safe.</p><div class="acts"><button class="btn main" data-act="retry">Try again</button></div></div></div>';

  /* ---------- render and routing ---------- */
  let lastRoute = '';
  function render() {
    const route = (location.hash || '#today').slice(1);
    const main = $('#main'), keep = document.activeElement && main.contains(document.activeElement) ? document.activeElement : null;
    const back = keep && (keep.id ? '#' + keep.id : keep.dataset.act ? '[data-act="' + keep.dataset.act + '"]' + (keep.dataset.id ? '[data-id="' + keep.dataset.id + '"]' : '') + (keep.dataset.n ? '[data-n="' + keep.dataset.n + '"]' : '') + (keep.dataset.key != null ? '[data-key="' + keep.dataset.key + '"]' : '') + (keep.dataset.menu ? '[data-menu="' + keep.dataset.menu + '"]' : '') : null);
    let html, title;
    if (demo === 'down') { html = fault(); title = 'Can\'t reach your tools'; }
    else if (route.startsWith('item-')) { html = detail(route.slice(5)); title = (itemById(route.slice(5)) || { title: 'Not found' }).title; }
    else if (route === 'priorities') { html = priorities(); title = 'Priorities'; }
    else if (route === 'search') { html = searchPage(); title = 'Search'; }
    else { html = today(); title = 'Today'; }
    main.innerHTML = html;
    document.title = title === 'Today' ? 'WorkRadar' : title + ' | WorkRadar';
    document.querySelectorAll('.nav a').forEach((a) => { if (a.hash === '#' + (route === 'main' ? 'today' : route)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#notice').innerHTML = demo === 'jira' ? '<div class="notice"><div class="wrap"><p><b>Jira stopped syncing at 13:10.</b> Slack, GitHub and Email are up to date. Ticket changes since then are missing.</p><button class="btn" data-act="retry">Reconnect Jira</button></div></div>' : '';
    $('#sync').textContent = demo === 'down' ? 'Last sync 15:38' : 'Sample data. Slack, ' + (demo === 'jira' ? '' : 'Jira, ') + 'GitHub and Email synced at 15:38.';
    if (route !== lastRoute) { if (lastRoute === 'search') $('#q').value = find.q = ''; if (lastRoute) { scrollTo(0, 0); if (route !== 'search') main.focus({ preventScroll: true }); } lastRoute = route; }
    else if (back) { const el = main.querySelector(back); if (el) el.focus({ preventScroll: true }); }
  }

  function closeMenu(refocus) {
    const m = $('.menu'); if (!m) return;
    const b = m.parentElement.querySelector('[data-act=menu]'); m.remove(); b.setAttribute('aria-expanded', 'false'); if (refocus) b.focus();
  }
  function openMenu(btn) {
    const same = btn.getAttribute('aria-expanded') === 'true'; closeMenu(); if (same) return;
    const id = btn.dataset.id, load = (p) => active(all()).filter((i) => i.owner === p).length, cur = itemById(id).owner;
    const m = document.createElement('div'); m.className = 'menu';
    m.innerHTML = btn.dataset.menu === 'assign'
      ? D.people.concat(D.me).filter((p) => p.id !== cur).map((p) => [p, load(p.id)]).sort((a, b) => a[1] - b[1]).map(([p, n]) => '<button data-act="assign" data-id="' + id + '" data-to="' + p.id + '"><span>' + (p.id === D.me.id ? 'You' : esc(p.name)) + '</span><small>' + n + ' open</small></button>').join('')
      : E.snoozeOptions(NOW).map((o) => '<button data-act="snooze" data-id="' + id + '" data-until="' + o.until + '">' + o.name + '</button>').join('');
    btn.after(m); btn.setAttribute('aria-expanded', 'true');
    if (m.getBoundingClientRect().right > innerWidth - 8) m.classList.add('right');
    $('button', m).focus({ preventScroll: true }); m.scrollIntoView({ block: 'nearest' });
  }

  async function copy(text, ok) {
    try { await navigator.clipboard.writeText(text); toast(ok); }
    catch (e) { toast('Copying is blocked in this browser. Open the item and select the text.'); }
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) { if (!e.target.closest('.menu')) closeMenu(); return; }
    const d = b.dataset, id = d.id;
    ({
      menu: () => openMenu(b), done: () => finish(id), decide: () => decide(id, +d.n), vote: () => { state.votes.push({ at: NOW, agree: d.key === 'yes', top: active(all()).slice(0, 3).map((i) => i.id) }); save(); render(); toast('Saved in this browser'); },
      update: () => { showUpdate = !showUpdate; render(); }, copyupdate: () => copy($('#team').value, 'Team update copied'), assign: () => assign(id, d.to), snooze: () => snooze(id, d.until),
      wake: () => change('Back on your list', () => { delete state.snoozed[id]; }), reopen: () => reopen(id),
      undo: () => { if (undo) { state = JSON.parse(undo); undo = null; save(); render(); toast('Undone'); } },
      hush: () => { $('#toast').hidden = true; },
      filter: () => { feed.filter = d.key; render(); }, clearfilter: () => { feed = { filter: 'open', person: '' }; render(); },
      src: () => { find.src = d.key; render(); }, try: () => { find.q = d.q; $('#q').value = d.q; render(); },
      brief: newBriefing, copy: () => copy($('#draft').value, 'Message copied. Paste it where you want to send it.'),
      nudge: () => copy(drafts[id] || itemById(id).draft, 'Nudge copied. Paste it where you want to send it.'),
      retry: () => { const was = demo; demo = 'normal'; $('#demo').value = demo; render(); toast(was === 'jira' ? 'Jira is connected again' : 'Connected again'); },
      reset: () => { state = blank(); undo = null; drafts = {}; aiError = ''; feed = { filter: 'open', person: '' }; demo = 'normal'; $('#demo').value = demo; save(); render(); toast('Sample data reset'); }
    }[d.act] || (() => {}))();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu(true);
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.closest('.menu')) { e.preventDefault(); const n = e.key === 'ArrowDown' ? e.target.nextElementSibling : e.target.previousElementSibling; if (n) n.focus(); }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('#q').focus(); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'q') { find.q = e.target.value; if (location.hash !== '#search') location.hash = 'search'; else if ($('#results')) $('#results').innerHTML = results(); }
    if (e.target.id === 'draft') drafts[e.target.dataset.id] = e.target.value;
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'who') { feed.person = e.target.value; render(); }
    if (e.target.id === 'demo') { demo = e.target.value; aiError = ''; render(); scrollTo(0, 0); if (demo === 'news') toast('New message from Meera Iyer on release 4.12'); }
  });
  document.addEventListener('submit', (e) => { e.preventDefault(); location.hash = 'search'; });
  const tip = (e) => { const a = e.target.closest && e.target.closest('[data-tip]'), c = $('#cap'); if (!c) return; if (a) { if (!c.dataset.key) { c.dataset.key = c.innerHTML; } c.textContent = a.dataset.tip; } else if (c.dataset.key) { c.innerHTML = c.dataset.key; delete c.dataset.key; } };
  document.addEventListener('mouseover', tip); document.addEventListener('focusin', tip);
  addEventListener('hashchange', () => { if (location.hash === '#main') return; closeMenu(); render(); });
  render();
})();
