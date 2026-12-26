// What the THINGS TO DO board, the results card and the welcome look like. They only draw what they're given: index.html knows
// the scores, and does the starting and stopping. The styles are in fun.css.
import { ICONS } from './fun.mjs?v=2';

export const esc = t => String(t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
export const pic = (name, cls = '') => `<svg class="fn-i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
// up: how many of them are new, so they can pop in one after the other
export const starRow = (n, up = 0) => `<span class="fn-stars" role="img" aria-label="${n} of 3 stars">` + [1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}${i <= n && i > n - up ? ' new' : ''}" style="--n:${i - (n - up) - 1}"></i>`).join('') + '</span>';
const bar = f => `<span class="fn-bar"><i style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i></span>`;

/* ---------- the board ----------
   games and jobs: [{ id, icon, name, line, who, stars, best, next, fresh }]. today: { id, icon, text, done }. tries: [{ name, hint, done, go, id }].
   Tap a game and you're in it, so the whole card is the button. */
const game = g => `<button type="button" class="fn-card${g.fresh ? ' fresh' : ''}" data-play="${g.id}">${pic(g.icon)}<span class="t"><b>${esc(g.name)}</b><span class="l">${esc(g.line)}</span></span><span class="f">${starRow(g.stars)}<span>${g.best ? 'Best <strong>' + esc(g.best) + '</strong>' : 'Not played yet'}</span></span>${g.next ? `<span class="n">${esc(g.next)}</span>` : ''}${g.mate ? `<span class="m">${esc(g.mate)}</span>` : ''}</button>`;
const job = j => `<div class="fn-job">${pic(j.icon)}<span class="t"><b>${esc(j.name)}</b><small>${esc(j.who)}</small><span class="l">${esc(j.line)}</span><span class="f">${starRow(j.stars)}${j.best ? '<span>Best <strong>' + esc(j.best) + '</strong></span>' : ''}</span></span><button type="button" ${j.town ? `data-twgo="${j.town}"` : `data-go="${j.id}"`}>Go there</button></div>`;
export function boardHtml(d) {
  const R = d.rank, up = R.next, S = d.story;
  return `${S ? `<div id="story" hidden>${storyPage(S)}</div>` : ''}<div id="games">
    <div class="fn-rank"><span class="hd"><b>${esc(R.name)}</b><span class="s"><i>★</i> ${d.all}</span></span>${up ? bar((d.all - R.at) / (up.at - R.at)) + `<small>${up.at - d.all} more ${up.at - d.all === 1 ? 'star' : 'stars'} and you’re ${/^[aeiou]/i.test(up.name) ? 'an' : 'a'} ${esc(up.name)}</small>` : '<small>That’s as high as it goes. You’ve done the lot.</small>'}</div>
    ${S?.next ? `<div class="fn-day sy-ban">${pic('phone')}<span class="t"><small>The story · mission ${S.next.n} of ${S.next.of}</small><b>${esc(S.next.name)}</b><span class="l">${esc(S.next.line)}</span></span><button type="button" class="pri" data-sy="go" data-id="${S.next.id}">Play</button></div>` : ''}
    <div class="fn-day${d.today.done ? ' did' : ''}">${pic(d.today.done ? 'tick' : d.today.icon)}<span class="t"><small>Today’s go</small><b>${esc(d.today.text)}</b></span>${d.today.done ? '<span class="ok">Done</span>' : `<button type="button" class="pri" data-play="${d.today.id}" data-car="${d.today.car || ''}">Have a go</button>`}</div>
    <div class="fn-grid">${d.games.map(game).join('')}<button type="button" class="fn-card dice" data-play="?">${pic('dice')}<span class="t"><b>Surprise me</b><span class="l">Can’t decide? This picks one.</span></span></button></div></div>
    <div id="missions" hidden>${d.night}<div class="fn-jobs">${d.jobs.map(job).join('')}</div><p class="fn-foot">${esc(d.pickups)}</p></div>
    <div id="tryout" hidden><p class="fn-lead">${d.done} of ${d.tries.length} done. They tick themselves off, and each one’s a star.</p>${d.walk ? '<button type="button" class="fn-walk" data-show="first">Walk me through the first few</button>' : ''}${d.tries.map(t => `<div class="fn-try${t.done ? ' did' : ''}"><i>${t.done ? pic('tick') : ''}</i><span class="t"><b>${esc(t.name)}</b><span class="l">${esc(t.hint)}</span></span>${!t.done && t.go ? `<button type="button" data-show="${t.id}">Show me</button>` : ''}</div>`).join('')}</div>
    <div id="trials" hidden>${d.laps}</div>`;
}
// One course's best laps, machine by machine. rows: [{ id, name, stars, best, next, yard }]
export const lapsHtml = c => `<section><h3>${esc(c.label)}</h3><p>${esc(c.how)}</p>${c.rows.map(r => `<div class="ch-row fn-lap"><span class="t">${esc(r.name)}${r.yard ? `<small>${esc(r.yard)}</small>` : ''}</span>${starRow(r.stars)}<b class="mono">${r.best || '—'}</b><button type="button" data-play="${c.id}" data-car="${r.id}" aria-label="Lap the ${esc(c.label)} in the ${esc(r.name)}">Go</button></div>`).join('')}</section>`;

/* ---------- the results ----------
   d: { icon, name, big, unit, tag, stars, up, next, frac, rows: [[what, how much]], notes: [line], other: { id, name }, again } */
export const cardHtml = d => `<div class="yardCard fn-res" tabindex="-1"><div class="top">${pic(d.icon)}<span>${esc(d.name)}</span></div>
  <div class="cols"><div class="big${d.isBest ? ' best' : ''}"><strong>${esc(d.big)}</strong>${d.unit ? `<small>${esc(d.unit)}</small>` : ''}<em>${esc(d.tag)}</em>${d.stars == null ? '' : starRow(d.stars, d.up)}</div>
  <div class="more">${d.next ? `<p class="nx">${esc(d.next)}</p>${bar(d.frac)}` : ''}${d.rows.length ? '<dl>' + d.rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('') + '</dl>' : ''}${d.notes.map(n => `<p class="note">${esc(n)}</p>`).join('')}</div></div>
  <div class="btns"><button type="button" data-a="x" aria-label="Close">Done</button>${d.other ? `<button type="button" data-a="other" data-id="${d.other.id}">${esc(d.other.name)}</button>` : ''}<button type="button" class="p" data-a="again">Go again</button></div></div>`;

/* ---------- somebody new ---------- */
export const welcomeHtml = d => `<div class="yardCard fn-wel" tabindex="-1"><div class="ch-head"><h2>Pick something to do</h2><button type="button" data-a="x" aria-label="Close">&times;</button></div>
  <div class="scroll"><p>${esc(d.line)}</p>${d.story ? `<button type="button" class="fn-card sy-wel" data-sy="go" data-id="${d.story.id}">${pic('phone')}<span class="t"><b>${d.story.first ? 'Play the story' : 'Carry on with the story'}</b><span class="l">${esc(d.story.line)}</span></span></button>` : ''}<div class="fn-grid">${d.tiles.map(t => `<button type="button" class="fn-card" data-play="${t.id}">${pic(t.icon)}<span class="t"><b>${esc(t.name)}</b><span class="l">${esc(t.line)}</span></span></button>`).join('')}</div></div>
  <div class="btns"><button type="button" data-a="x">Just have a look around</button><button type="button" data-a="board">Show me everything</button></div></div>`;

/* ---------- the story ----------
   A card for how a mission went, one for when it didn't, somebody ringing you, and the story's own page on the board. The buttons carry
   data-sy, which index.html (THE STORY) listens for. */
const got = (on, t) => `<li class="${on ? 'on' : ''}">${pic(on ? 'tick' : 'star')}<span>${esc(t)}</span></li>`;
export const storyPass = d => `<div class="yardCard fn-res sy-res" tabindex="-1"><div class="top"><span>${d.last ? `End of chapter ${d.chapter.n}` : 'Mission passed'}</span></div>
  <div class="cols"><div class="big"><strong>${esc(d.M.name)}</strong>${starRow(d.now, d.now)}</div>
  <div class="more"><ul>${got(true, 'Got it done')}${got(d.x[0], d.M.extra[0])}${got(d.x[1], d.M.extra[1])}</ul>
  <dl>${d.bill.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${b < 0 ? '−' : ''}${d.money(Math.abs(b))}</dd>`).join('')}<dt class="tot">You owe the Boss</dt><dd class="tot">${d.money(d.all)}</dd></dl>${d.last ? '<p class="note">That’s the first chapter. Any of them can be done again from the star up the top.</p>' : d.rank ? `<p class="note">You’re up a rank: ${esc(d.rank)}</p>` : ''}</div></div>
  <div class="btns"><button type="button" data-sy="x">${d.next ? 'Have a drive first' : 'Done'}</button>${d.next ? `<button type="button" class="p" data-sy="go" data-id="${d.next.id}">Next: ${esc(d.next.name)}</button>` : ''}</div></div>`;
export const storyFail = (M, why) => `<div class="yardCard fn-res sy-res sy-bad" tabindex="-1"><div class="top"><span>${esc(M.name)}</span></div><div class="big"><strong>Mission failed</strong><em>${esc(why)}</em></div><div class="btns"><button type="button" data-sy="quit">Give up</button><button type="button" class="p" data-sy="again">Try again</button></div></div>`;
export const storyCall = (who, text, M) => `<span class="ph">${pic('phone')}</span><span class="t"><b>${esc(who)}</b>${text ? `<span>${esc(text)}</span>` : '<small>is ringing you</small>'}</span><span class="b">${text ? `<button type="button" data-sy="x">Later</button><button type="button" class="p" data-sy="go" data-id="${M.id}">Go now</button>` : '<button type="button" data-sy="x">Not now</button><button type="button" class="p" data-sy="answer">Answer</button>'}</span>`;
// list: [{ id, name, who, line, stars, open, next, extra: [[what, done]] }]
export const storyPage = d => `<div class="sy-top"><small>Chapter ${d.chapter.n}</small><b>${esc(d.chapter.name)}</b><span>${d.owe ? `You owe the Boss <strong>${d.money(d.owe)}</strong>` : 'Dazza’s in charge. What could go wrong?'}</span></div>
  ${d.list.map((m, i) => `<div class="fn-job sy-m${m.open ? '' : ' shut'}${m.next ? ' next' : ''}"><i>${m.open ? i + 1 : pic('lock')}</i><span class="t"><b>${m.open ? esc(m.name) : 'Mission ' + (i + 1)}</b>${m.open ? `<small>${esc(m.who[0].toUpperCase() + m.who.slice(1))}</small><span class="l">${esc(m.line)}</span>${m.stars ? `<span class="f">${starRow(m.stars)}</span>${m.extra.filter(e => !e[1]).map(e => `<span class="x">★ ${esc(e[0])}</span>`).join('')}` : ''}` : '<span class="l">Do the one before it first.</span>'}</span>${m.open ? `<button type="button" class="${m.next ? 'pri' : ''}" data-sy="go" data-id="${m.id}">${m.stars ? 'Again' : 'Play'}</button>` : ''}</div>`).join('')}`;
