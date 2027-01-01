{
const KEY = 'big2.v1', SUITS = ['k', 'r', 'k', 'r'];
const $ = id => document.getElementById(id), main = $('main'), nav = $('nav');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const suit = i => `<svg class="suit ${SUITS[i]}" aria-hidden="true"><use href="#s${i}"/></svg>`;
const fmt = n => n > 0 ? '+' + n : n < 0 ? '\u2212' + -n : '0';
const num = n => `<span class="num ${n < 0 ? 'neg' : ''}">${fmt(n)}</span>`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// game: the one being played. past: finished games, newest first. view: what is on screen.
const blank = {game: null, past: [], setup: {n: 4, names: ['', '', '', '']}, draft: null, tab: 'score', view: null};
let S = blank;
try { S = {...blank, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch {}
let saveFailed = false, err = '';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; } catch { saveFailed = true; } };

// Seats from highest to lowest total, with equal totals sharing a place.
const rank = t => t.map((p, i) => ({i, p, place: 1 + t.filter(q => q > p).length})).sort((a, b) => b.p - a.p || a.i - b.i);
const totals = g => Big2.totals(g.rounds, g.players.length);
const when = t => new Date(t).toLocaleDateString(undefined, {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'});
const newDraft = n => ({edit: null, winner: null, cards: Array(n).fill(null), sf: Array(n).fill(0), quads: Array(n).fill(0)});
const ready = d => d.winner !== null && d.cards.every((c, i) => i === d.winner || c);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

function standings(g, label) {
  const t = totals(g), rk = rank(t), last = g.rounds.length ? Big2.round(g.rounds.at(-1)) : null;
  const a = rk[0], tie = rk.filter(x => x.place === 1).length;
  const row = x => `<div class="row">${suit(x.i)}<div class="grow"><b>${esc(g.players[x.i])}</b>${last && !label ? `<span class="chg">${fmt(last[x.i])} last round</span>` : ''}</div>${num(x.p)}</div>`;
  if (!last || tie > 1) return `<div class="card">${rk.map(row).join('')}</div>`;
  const ix = k => `<span class="ix ${k} ${SUITS[a.i]}" aria-hidden="true">2${suit(a.i)}</span>`;
  return `<div class="card top">${ix('a')}${suit(a.i)}<div class="who">${esc(g.players[a.i])}</div>${num(a.p)}<div class="chg">${label || `Leading, ${fmt(last[a.i])} last round`}</div>${ix('b')}</div>
  <div class="card">${rk.slice(1).map(row).join('')}</div>`;
}

function roundsTable(g, edit) {
  const t = totals(g);
  const note = (r, i) => [i === r.winner ? 'Won' : plural(r.cards[i], 'card'), r.sf[i] ? (r.sf[i] > 1 ? r.sf[i] + '\u00d7 ' : '') + 'SF' : '', r.quads[i] ? (r.quads[i] > 1 ? r.quads[i] + '\u00d7 ' : '') + '4K' : ''].filter(Boolean).map(x => `<small>${x}</small>`).join('');
  const rows = g.rounds.map((r, k) => { const p = Big2.round(r);
    return `<tr><td>${edit ? `<button class="ed" id="ed${k}" data-do="edit" data-v="${k}" aria-label="Edit round ${k + 1}">${k + 1}</button>` : `<span class="num">${k + 1}</span>`}</td>${p.map((x, i) => `<td class="${i === r.winner ? 'w' : ''}">${num(x)}${note(r, i)}</td>`).join('')}</tr>`; }).join('');
  const any = g.rounds.some(r => [...r.sf, ...r.quads].some(Boolean));
  return `<div class="card"><table><thead><tr><th>Round</th>${g.players.map((p, i) => `<th>${suit(i)}<br>${esc(p)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody><tfoot><tr><td>Total</td>${t.map(x => `<td>${num(x)}</td>`).join('')}</tr></tfoot></table>${any ? '<p class="chg">SF is a straight flush, 4K is four of a kind.</p>' : ''}${edit ? '<p class="chg">Tap a round number to correct it.</p>' : ''}</div>`;
}

const fields = (names, n) => names.slice(0, n).map((v, i) => `<div class="field">${suit(i)}<input id="name${i}" data-name="${i}" value="${esc(v)}" placeholder="Player ${i + 1}" aria-label="Player ${i + 1} name" maxlength="14" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="${i < n - 1 ? 'next' : 'done'}"></div>`).join('');
const error = () => err ? `<p class="err" role="alert">${esc(err)}</p>` : '';
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const iPhone = /iPhone|iPad/.test(navigator.userAgent);

const views = {
  setup() {
    const s = S.setup;
    return `<h1>Big 2 score</h1><h2>How many players?</h2><div class="seg">${[2, 3, 4].map(n => `<button id="n${n}" data-do="count" data-v="${n}" aria-pressed="${s.n === n}">${n}</button>`).join('')}</div>
    <h2>Who is playing?</h2>${fields(s.names, s.n)}${error()}<button class="go" id="start" data-do="start">Start game</button>
    ${iPhone && !standalone && self === top ? '<div class="card" style="margin-top:22px"><h3>Put it on your Home Screen</h3><p>In Safari, tap Share, then Add to Home Screen. Start your games from that icon: it keeps its own scores and works with no signal.</p></div>' : ''}`;
  },
  score() {
    const g = S.game, n = g.rounds.length;
    return `<div class="head"><h1>${n ? `After ${plural(n, 'round')}` : 'New game'}</h1><button class="plain" id="ren" data-do="names">Names</button></div>
    ${standings(g)}<div style="margin-top:18px"><button class="go" id="add" data-do="add">${S.draft && S.draft.edit === null ? 'Continue' : 'Score'} round ${n + 1}</button></div>
    <div class="two"><button class="plain" id="undo" data-do="undo" ${n ? '' : 'hidden'}>Undo last round</button><button class="plain" id="end" data-do="end">End game</button></div>`;
  },
  round() {
    const g = S.game, d = S.draft, ok = ready(d), N = g.players.length;
    const p = ok ? Big2.round(d) : null;
    const keys = i => Array.from({length: 13}, (_, k) => k + 1).map(c => `<button id="c${i}-${c}" data-do="cards" data-i="${i}" data-v="${c}" aria-pressed="${d.cards[i] === c}" aria-label="${esc(g.players[i])}, ${plural(c, 'card')} left">${c}</button>`).join('');
    const step = (k, i, l) => `<div class="step"><button id="${k}${i}-" data-do="bonus" data-k="${k}" data-i="${i}" data-v="-1" ${d[k][i] ? '' : 'disabled'} aria-label="Remove ${l} from ${esc(g.players[i])}">\u2212</button><span class="num ${d[k][i] ? 'on' : ''}">${d[k][i]}</span><button id="${k}${i}+" data-do="bonus" data-k="${k}" data-i="${i}" data-v="1" ${d[k][i] > 2 ? 'disabled' : ''} aria-label="Add ${l} for ${esc(g.players[i])}">+</button></div>`;
    const miss = d.winner === null ? 'Choose who won' : 'Enter cards left for ' + list(g.players.filter((_, i) => i !== d.winner && !d.cards[i]));
    return `<div class="head"><h1>Round ${d.edit === null ? g.rounds.length + 1 : d.edit + 1}</h1><button class="plain" id="cancel" data-do="cancel">Cancel</button></div>
    <h2>Who won?</h2><div class="pick">${g.players.map((x, i) => `<button id="w${i}" data-do="winner" data-v="${i}" aria-pressed="${d.winner === i}">${suit(i)}<span>${esc(x)}</span></button>`).join('')}</div>
    ${d.winner === null ? '' : `<h2>Cards left in hand</h2><div class="card">${g.players.map((x, i) => i === d.winner ? '' : `<div class="left"><header>${suit(i)}${esc(x)}<span>${d.cards[i] ? plural(Big2.value(d.cards[i]), 'point') : ''}</span></header><div class="keys">${keys(i)}</div></div>`).join('')}</div>`}
    <h2>Bonus hands</h2><div class="card"><div class="bon"><span></span><span class="h">Straight flush<br>10 from each</span><span class="h">Four of a kind<br>5 from each</span>${g.players.map((x, i) => `<span class="n">${esc(x)}</span>${step('sf', i, 'straight flush')}${step('quads', i, 'four of a kind')}`).join('')}</div></div>
    ${d.edit === null ? '' : '<button class="danger" id="delr" data-do="delround">Delete this round</button>'}
    <div class="bar"><div class="pre" aria-live="polite">${p ? g.players.map((x, i) => `<div><span>${esc(x)}</span><span class="num">${fmt(p[i])}</span></div>`).join('') : ''}</div><button class="go" id="saver" data-do="saveround" aria-disabled="${!ok}">${ok ? (d.edit === null ? 'Save round' : 'Save changes') : esc(miss)}</button></div>`;
  },
  names() {
    return `<div class="head"><h1>Edit names</h1><button class="plain" id="cancel" data-do="cancel">Cancel</button></div>${fields(S.setup.names, S.game.players.length)}${error()}<button class="go" id="saven" data-do="savenames">Save names</button>`;
  },
  games() {
    const g = S.game;
    return `<h1>Games</h1>${g && g.rounds.length ? `<h2>Playing now</h2>${roundsTable(g, true)}` : ''}
    <h2>Finished games</h2>${S.past.length ? S.past.map((p, k) => { const rk = rank(totals(p)), w = rk.filter(x => x.place === 1);
      return `<button class="past" id="p${p.id}" data-do="open" data-v="${p.id}"><span class="grow"><b>${esc(list(w.map(x => p.players[x.i])))} won</b><small>${when(p.ended)}, ${plural(p.rounds.length, 'round')}</small></span>${num(rk[0].p)}</button>`; }).join('') : '<p>When you end a game, its result and every round are kept here.</p>'}`;
  },
  result() {
    const p = S.past.find(x => x.id === S.view.id);
    const w = rank(totals(p)).filter(x => x.place === 1);
    return `<div class="head"><h1>Final score</h1><button class="plain" id="cancel" data-do="cancel">Close</button></div>
    ${w.length > 1 ? `<h3 style="margin-bottom:12px">${esc(list(w.map(x => p.players[x.i])))} tie for first</h3>` : ''}${standings(p, 'Wins the game')}
    <h2>${when(p.ended)}</h2>${roundsTable(p)}
    ${S.game ? '' : '<div class="two"><button class="plain" id="again" data-do="again">Play again</button><button class="plain" id="reopen" data-do="reopen">Carry on this game</button></div>'}
    <button class="danger" id="delg" data-do="delgame">Delete this game</button>`;
  },
  rules() {
    const sc = (a, b) => `<div class="sc"><span>${a}</span><b>${b}</b></div>`;
    return `<h1>How to play</h1>
    <h2>Scoring</h2><div class="card">${sc('1 to 9 cards left', '1 point a card')}${sc('10 to 12 cards left', '2 points a card')}${sc('All 13 cards left', '3 points a card, 39')}${sc('Straight flush', '10 from each player')}${sc('Four of a kind', '5 from each player')}</div>
    <div class="card"><h3>Who pays whom</h3><p>The winner collects every loser's points. Losers also settle with each other: whoever holds fewer points takes the difference. Every round adds up to zero.</p><p>Say A wins, B has 5 cards, C has 4 and D has 13.</p>${sc('A: 5 + 4 + 39', '+48')}${sc('B: \u22125 \u2212 1 + 34', '+28')}${sc('C: \u22124 + 1 + 35', '+32')}${sc('D: \u221239 \u2212 34 \u2212 35', '\u2212108')}</div>
    <h2>The game</h2><div class="card"><h3>Aim</h3><p>Be the first to play all your cards. The round stops as soon as one player is out.</p></div>
    <div class="card"><h3>Order of cards</h3><p>2 is the highest, then A, K, Q, J, 10 and so on down to 3.</p><p>Suits from high to low: ${[0, 1, 2, 3].map(i => suit(i) + ' ' + ['spades', 'hearts', 'clubs', 'diamonds'][i]).join(', ')}.</p></div>
    <div class="card"><h3>Play</h3><ul><li>Deal 13 cards each. The holder of 3 of diamonds starts the first round. Many groups let the last winner start after that.</li><li>Lead a single, a pair, three of a kind or a five-card hand. Some Singapore groups leave out three of a kind.</li><li>The next player must beat it with the same number of cards, or pass.</li><li>When everyone else passes, the last player to play leads anything they like.</li></ul></div>
    <div class="card"><h3>Five-card hands, high to low</h3><ul><li>Straight flush: five in a row in one suit. 10 to A is the royal flush.</li><li>Four of a kind, plus any card</li><li>Full house: three of a kind and a pair</li><li>Flush: five of one suit</li><li>Straight: five in a row</li></ul><p class="chg">Groups differ on where straights with A and 2 rank, so agree before you start.</p></div>`;
  }
};

function render(toTop) {
  let v = S.view?.name || S.tab;
  if (v === 'result' && !S.past.some(p => p.id === S.view.id)) { S.view = null; v = S.tab; }
  if (!S.game && ['score', 'round', 'names'].includes(v)) v = 'setup';
  if (v === 'round' && !S.draft) { S.view = null; v = 'score'; }
  const f = document.activeElement?.id;
  main.innerHTML = (saveFailed ? '<p class="err" role="alert">This browser is not saving scores. Turn off Private Browsing, or they will be lost when you close the page.</p>' : '') + views[v]();
  main.className = v === 'round' ? 'hasbar' : '';
  nav.hidden = v === 'round';
  nav.innerHTML = [['score', 'Score'], ['games', 'Games'], ['rules', 'Rules']].map(([t, l]) => `<button id="t-${t}" data-do="tab" data-v="${t}" ${S.tab === t ? 'aria-current="page"' : ''}>${l}</button>`).join('');
  if (toTop) scrollTo(0, 0); else if (f) $(f)?.focus({preventScroll: true});
}

function ask(text, yes, then) {
  const d = document.createElement('dialog');
  d.innerHTML = `<h3>${esc(text)}</h3><div class="two"><button class="plain" id="no">Cancel</button><button class="go" id="yes">${esc(yes)}</button></div>`;
  d.addEventListener('click', e => { if (e.target.id === 'yes') then(); if (e.target.id) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
}
// Blank names become Player 1, 2...; returns null and sets err if two are the same.
function cleanNames(n) {
  const a = S.setup.names.slice(0, n).map((x, i) => x.trim() || `Player ${i + 1}`);
  const dup = a.find((x, i) => a.findIndex(y => y.toLowerCase() === x.toLowerCase()) !== i);
  err = dup ? `Two players are called ${dup}. Change one of them.` : '';
  return dup ? null : a;
}
const fill = ps => { S.setup.n = ps.length; ps.forEach((p, i) => S.setup.names[i] = p); };
const begin = ps => { S.game = {id: Date.now(), players: ps, rounds: []}; S.draft = null; S.view = null; S.tab = 'score'; navigator.storage?.persist?.().catch(() => {}); };
const go = () => { save(); render(true); };

const acts = {
  tab(v) { S.tab = v; S.view = null; err = ''; go(); },
  count(v) { S.setup.n = +v; err = ''; save(); render(); },
  start() { const a = cleanNames(S.setup.n); if (a) { begin(a); go(); } else render(); },
  names() { fill(S.game.players); S.view = {name: 'names'}; go(); },
  savenames() { const a = cleanNames(S.game.players.length); if (a) { S.game.players = a; fill(a); S.view = null; go(); } else render(); },
  cancel() { if (S.view?.name === 'round') S.draft = null; if (S.view?.name === 'names') fill(S.game.players); S.view = null; err = ''; go(); },
  add() { if (!S.draft || S.draft.edit !== null) S.draft = newDraft(S.game.players.length); S.view = {name: 'round'}; go(); },
  edit(v) { S.draft = {...structuredClone(S.game.rounds[v]), edit: +v}; S.view = {name: 'round'}; go(); },
  winner(v) { S.draft.winner = +v; save(); render(); },
  cards(v, e) { S.draft.cards[e.i] = +v; save(); render(); },
  bonus(v, e) { const a = S.draft[e.k]; a[e.i] = Math.min(3, Math.max(0, a[e.i] + +v)); save(); render(); },
  saveround() {
    const {edit, ...r} = S.draft; if (!ready(r)) return;
    r.cards = r.cards.map((c, i) => i === r.winner ? 0 : c);
    if (edit === null) S.game.rounds.push(r); else S.game.rounds[edit] = r;
    S.draft = null; S.view = null; go();
  },
  delround() { ask(`Delete round ${S.draft.edit + 1}?`, 'Delete', () => { S.game.rounds.splice(S.draft.edit, 1); S.draft = null; S.view = null; go(); }); },
  undo() { ask(`Remove round ${S.game.rounds.length} from the score?`, 'Remove', () => { S.game.rounds.pop(); go(); }); },
  end() {
    const g = S.game, n = g.rounds.length;
    ask(n ? `End the game after ${plural(n, 'round')}?` : 'No rounds scored. Leave this game?', n ? 'End game' : 'Leave', () => {
      fill(g.players); S.game = null; S.draft = null;
      if (n) { S.past.unshift({...g, ended: Date.now()}); S.view = {name: 'result', id: g.id}; }
      go();
    });
  },
  open(v) { S.view = {name: 'result', id: +v}; go(); },
  again() { const ps = S.past.find(x => x.id === S.view.id).players; fill(ps); begin([...ps]); go(); },
  reopen() { const k = S.past.findIndex(x => x.id === S.view.id), {ended, ...g} = S.past.splice(k, 1)[0]; fill(g.players); S.game = g; S.view = null; S.tab = 'score'; go(); },
  delgame() { ask('Delete this game and its rounds?', 'Delete', () => { S.past = S.past.filter(x => x.id !== S.view.id); S.view = null; S.tab = 'games'; go(); }); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) acts[b.dataset.do](b.dataset.v, b.dataset); });
document.addEventListener('input', e => { const i = e.target.dataset.name; if (i !== undefined) { S.setup.names[i] = e.target.value; save(); } });
document.addEventListener('keydown', e => { const i = e.target.dataset?.name; if (i !== undefined && e.key === 'Enter') { const n = $('name' + (+i + 1)); n ? n.focus() : e.target.blur(); } });
render();
if ('serviceWorker' in navigator && self === top) navigator.serviceWorker.register('sw.js').catch(() => {});
}
