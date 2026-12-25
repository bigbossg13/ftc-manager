/* FTC Manager — UI: rivals, the season scouting table and the scouts' forecast at events */
(function (G) {
  'use strict';
  const D = G.Data, C = G.Career, E = G.Event, UI = G.UI, shared = G.UI.shared;
  const { bar, e, grade, seg, tip, tname } = G.UI.kit;

  /* ---------- Rivals ---------- */
  function rivalCard({ r, team }) {
    const K = D.RIVAL_KINDS[r.kind], word = D.heatWord(r.heat), log = C.logOf(r.id), bond = C.bondText(r.id);
    const events = r.log.slice(-4).reverse().map((x) => '<tr><td>S' + x.season + ' ' + e(x.event) + (x.won ? ' <span class="tag">they won it</span>' : '') +
      '</td><td class="right num ' + (x.us < x.them ? 'good' : 'bad') + '">you ' + x.us + ' · them ' + x.them + '</td></tr>').join('');
    return '<div class="card c6"><div class="row spread"><h3>' + tname(team) + '</h3><span class="tag ' + (r.heat >= D.RIVALRY.grudge ? 'a' : '') + '">' + word + '</span></div>' +
      '<p><b>' + K.name + '.</b> ' + K.desc + ' <span class="muted">Coached by ' + e(r.coach) + '.</span></p>' +
      '<div class="stat"><span>Rivalry</span>' + bar(r.heat, r.heat >= D.RIVALRY.grudge ? 'r' : r.heat >= 30 ? 'w' : 'g') + '<b class="num right">' + r.heat + '</b></div>' +
      '<table style="margin-top:8px"><tr><td>Head to head, all time</td><td class="right num"><b>' + r.w + '-' + r.l + '-' + r.t + '</b></td></tr>' +
      '<tr><td>Program strength</td><td class="right"><b>' + grade(team.rating) + '</b></td></tr>' +
      (log ? '<tr><td>This season</td><td class="right num">' + log.w + '-' + log.l + ' · ' + (log.pts / log.n).toFixed(1) + ' pts a match</td></tr>' : '') +
      (bond ? '<tr><td>As partners</td><td class="right">' + bond + '</td></tr>' : '') + events + '</table></div>';
  }

  /* ---------- The season's scouting table ---------- */
  const SORTS = [['pts', 'Points'], ['auto', 'Auto'], ['end', 'Endgame'], ['rating', 'Strength'], ['bond', 'Partners']];
  function scoutTable() {
    const st = G.state, by = UI.scoutSort || (Object.keys(st.scoutLog || {}).length ? 'pts' : 'rating');
    const rows = st.world.teams.map((t) => {
      const x = C.logOf(t.id), per = (k) => (x && x.n ? x[k] / x.n : null);
      return { t, x, pts: per('pts'), auto: per('auto'), end: per('end'), down: per('down'), rating: t.rating, bond: C.bond(t.id) };
    }).filter((x) => by !== 'bond' || x.bond).sort((a, b) => (b[by] == null ? -1 : b[by]) - (a[by] == null ? -1 : a[by]) || b.rating - a.rating).slice(0, 40);
    const num = (v, d) => '<td class="num">' + (v == null ? '<span class="muted">-</span>' : v.toFixed(d == null ? 1 : d)) + '</td>';
    return '<div class="card c12"><div class="row spread"><h3>Scouting: ' + (C.region().id === 'home' ? 'your region' : C.region().name) + '</h3>' + seg('scoutSort', by, SORTS) + '</div>' +
      (rows.length ? '<div class="scroll"><table><tr><th>Team</th><th>Strength</th><th>Seen</th><th>Record</th><th>Points</th><th>Best</th><th>Auto</th><th>Endgame</th><th>Breaks down</th><th></th></tr>' +
        rows.map(({ t, x, pts, auto, end, down, bond }) => '<tr class="' + (C.rivalOf(t.id) ? 'me' : '') + '"><td>' + tname(t) + '</td><td>' + grade(t.rating) + '</td><td class="num">' + (x ? x.n : '<span class="muted">0</span>') +
          '</td><td class="num">' + (x ? x.w + '-' + x.l : '<span class="muted">-</span>') + '</td>' + num(pts) + num(x ? x.best : null, 0) + num(auto) + num(end) +
          '<td class="num">' + (down == null ? '<span class="muted">-</span>' : Math.round(down * 100) + '%') + '</td><td>' +
          (C.rivalOf(t.id) ? '<span class="tag a">Rival</span> ' : '') + (bond ? '<span class="tag">' + C.bondText(t.id) + '</span> ' : '') + (t.backed ? '<span class="tag">Your grant</span> ' : '') +
          (t.qr ? '<span class="tag a">Regional</span>' : '') + '</td></tr>').join('') + '</table></div>'
        : '<p class="muted">No partners yet. Play with a team in three qualification matches, or once in the playoffs, and you get to know each other.</p>') +
      tip('Points, autonomous and endgame are what each team really scored per match, at every event you attended this season. The table starts fresh each season. Teams you know play better alongside you (up to +' + 3 * D.BOND.partner + ' drive team rating for them and +' + 3 * D.BOND.player + ' for you) and are likelier to invite you to their alliance.') + '</div>';
  }
  const rivalsPage = () => '<div class="grid">' + C.rivals().map(rivalCard).join('') +
    '<div class="card c12 tip"><p style="margin:0">Rivals are always at your local events. Matches against them heat the rivalry up; from "Heated" on, beating them is worth more morale and reputation and losing hurts more. They work to keep up with you every summer, and they go after the same sponsors and mentors. Winning together in the playoffs cools things down.</p></div>' +
    scoutTable() + '</div>';

  /* ---------- At an event ---------- */
  /** The scouts' forecast of the final qualification standings. */
  function forecastCard(ev) {
    if (ev.stage !== 'quals' || ev.type === 'meet') return '';
    const f = E.forecast(ev), me = f.findIndex((x) => x.id === 'P'), left = ev.schedule.slice(ev.mi).filter(E.hasPlayer);
    const total = ev.schedule.filter(E.hasPlayer).length, caps = E.allianceCount(ev.teams.length);
    const row = (x, i) => { const t = E.team(ev, x.id); return '<tr class="' + (x.id === 'P' ? 'me' : '') + '"><td class="num">' + (i + 1) + '</td><td>' + tname(t) + '</td><td class="num right">' + x.wins.toFixed(1) + '</td></tr>'; };
    return '<div class="card" style="margin-bottom:14px"><h3>Scouts\' forecast</h3><p>You: <b>' + (me + 1) + ' of ' + f.length + '</b>, about <b>' + f[me].wins.toFixed(1) + '</b> wins from ' + total + ' matches. ' +
      (me < caps ? '<span class="good">In line to be a captain.</span>' : '<span class="muted">The top ' + caps + ' captain an alliance.</span>') + '</p>' +
      '<table><tr><th>#</th><th>Team</th><th class="right">Wins</th></tr>' + f.slice(0, 6).map(row).join('') + (me >= 6 ? row(f[me], me) : '') + '</table>' +
      (left.length ? '<h3 style="margin-top:12px">Your matches left</h3><table>' + left.map((m) => { const p = Math.round(E.winChance(ev, m) * 100), side = m.red.includes('P') ? m.red : m.blue, opp = side === m.red ? m.blue : m.red;
        return '<tr><td>' + m.label.replace('Qualification ', 'Q') + '</td><td class="muted">with ' + side.filter((id) => id !== 'P').map((id) => E.team(ev, id).num).join() + ' vs ' + opp.map((id) => E.team(ev, id).num + (C.rivalOf(id) ? ' 🔥' : '')).join(' · ') + '</td><td class="right num ' + (p >= 55 ? 'good' : p < 45 ? 'bad' : '') + '">' + p + '%</td></tr>'; }).join('') + '</table>' : '') +
      tip('Worked out from what teams have scored here, what your scouts logged at earlier events this season, and otherwise from their reputation. It is a forecast, not a promise.') + '</div>';
  }
  /** One line above the match plan: the odds, and what a rivalry adds. */
  function matchOdds(ev, m) {
    const p = Math.round(E.winChance(ev, m) * 100), side = m.red.includes('P') ? m.red : m.blue, opp = side === m.red ? m.blue : m.red;
    const foe = opp.map(C.rivalOf).find(Boolean), mate = side.find((id) => id !== 'P'), X = D.RIVALRY;
    const gain = foe && (foe.heat >= X.grudge ? X.grudgeWin : X.win);
    return '<p>Scouts\' odds: <b class="' + (p >= 55 ? 'good' : p < 45 ? 'bad' : '') + '">' + p + '% to win</b>.' +
      (mate && C.bond(mate) ? ' You and ' + E.team(ev, mate).num + ': <b>' + C.bondText(mate).toLowerCase() + '</b>.' : '') + '</p>' +
      (foe ? '<p class="rivalry">' + (foe.heat >= X.grudge ? '🔥 <b>Grudge match</b>' : '⚔️ <b>Rivals</b>') + ' against ' + E.team(ev, foe.id).num + ' (' + foe.w + '-' + foe.l + ' all time). A win is worth +' + gain.morale + ' morale and +' + gain.rep + ' reputation; a loss costs ' + (foe.heat >= X.grudge ? X.grudgeLoss : X.loss) + ' morale.</p>' : '');
  }

  Object.assign(shared, { forecastCard, matchOdds, rivalsPage });
})(window.FTC);
