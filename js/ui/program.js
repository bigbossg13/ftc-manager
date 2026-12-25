/* FTC Manager — UI: the Program pages: money, growth and alumni */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, shared = G.UI.shared;
  const { btn, e, tip } = G.UI.kit;

  /* ---------- Budget and sponsors ---------- */
  function program() {
    const st = G.state;
    const offers = st.offers.map((o, i) => '<tr><td><b>' + e(o.name) + '</b>' +
        (o.alum ? '<div class="muted">Founded by your alum ' + e(o.alum) + '</div>' : '') + '</td><td class="num">' + U.money(o.amount) +
        '</td><td class="num">' + Math.round(C.pitchChance(o) * 100) + '%</td><td class="right">' +
        btn('Pitch', 'pitch', i, { off: st.pitched, cls: 'small primary' }) + '</td></tr>').join('');
    return '<div class="grid"><div class="card c4"><h3>Budget this season</h3><table><tr><td>Budget</td><td class="right num"><b>' +
      U.money(st.team.money) + '</b></td></tr><tr><td>Income</td><td class="right num good">' + U.money(st.ledger.income) +
      '</td></tr><tr><td>Spent</td><td class="right num bad">' + U.money(st.ledger.spent) +
      '</td></tr><tr><td>Reputation</td><td class="right num"><b>' + Math.round(st.team.rep) + '</b>' +
      (C.repFade() ? ' <span class="muted" title="Each summer reputation fades by ' + Math.round(D.REP.fade * 100) + '% of whatever is above ' +
        D.REP.floor + '.">(−' + C.repFade() + ' next summer)</span>' : '') + '</td></tr></table>' +
      '<h3 style="margin-top:14px">Current sponsors</h3>' +
      (st.sponsors.length ? '<table>' + st.sponsors.map((s) => '<tr><td>' + e(s.name) + '</td><td class="right num">' + U.money(s.amount) +
          '</td></tr>').join('') + '</table>' : '<p class="muted">None yet.</p>') +
      tip('Sponsors pay once per season. Most renew if you keep your reputation up and meet your goal.') + '</div>' +
      '<div class="card c8"><h3>Sponsor prospects</h3>' +
      (offers ? '<div class="scroll"><table><tr><th>Company</th><th>Offer</th><th>Chance</th><th></th></tr>' + offers +
        '</table></div>' : '<p class="muted">No prospects left this season. New companies get in touch at the start of next season.</p>') +
      (offers ? '<p class="muted" style="margin-top:8px">One pitch per ' + C.turn() + (st.pitched ? ' (done for this ' + C.turn() + ')' : '') +
        '.<span class="tip"> A failed pitch closes that door until next season. Reputation and business skills improve your odds.</span></p>' : '') + '</div>' +
      '</div>';
  }

  /* ---------- Growth: tiers, B team and FLL teams ---------- */
  function tierCard(w) {
    const st = G.state, t = C.tier(), P = C.tierInfo(), next = D.PROGRAM[t + 1], needs = next ? C.tierNeeds(t + 1) : [];
    const ladder = D.PROGRAM.map((x, i) => '<span class="tag ' + (i === t ? 'a' : '') + '"' + (i > t ? ' style="opacity:.55"' : '') + '>' +
        x.name + '</span>').join(' → ');
    return '<div class="card ' + (w || 'c6') + '"><h3>Program</h3><p>' + ladder + '</p><p><b>' + P.name + '.</b> ' + P.desc + '</p>' +
      '<table><tr><td>School funding</td><td class="right num">' + (P.funding ? U.money(P.funding) + ' a season' : 'none') +
      '</td></tr><tr><td>Roster limit</td><td class="right num">' + P.roster + ' students</td></tr></table>' +
      (next ? '<p class="muted" style="margin-top:8px">Next: <b>' + next.name + '</b> (' + U.money(next.funding) + ' a season, ' + next.roster +
        ' students). ' + (needs.length ? 'Still needs ' + needs.join(', ') + '.' : 'Ready: it moves up at the end of this season.') +
        '</p>' : '<p class="muted" style="margin-top:8px">The program is at the top tier.</p>') +
      (!st.bteam && t < D.BTEAM.minTier ? '<p class="muted">A B team opens up at ' + D.PROGRAM[D.BTEAM.minTier].name + '.</p>' : '') + '</div>';
  }
  /** The B team card, once the program is big enough to run one. */
  function bteamCard() {
    const st = G.state, b = st.bteam, why = C.bteamLocked();
    if (!b && C.tier() < D.BTEAM.minTier) return '';
    const last = b && b.history.length ? b.history[b.history.length - 1] : null;
    const bt = b ? '<table><tr><td><b>' + b.number + ' ' + e(b.name) + '</b><div class="muted">Since season ' + b.since + ' · strength ' +
      C.bteamRating() + (last ? ' · last qualifier: rank ' + last.rank + ', ' + last.result.toLowerCase() : ' · plays the Autumn Qualifier') +
      '</div></td><td class="right">' + btn('Fold', 'closeBteam', '', { cls: 'small' }) + '</td></tr></table>'
      : '<div class="row spread"><span class="muted">No B team.</span>' +
      btn('Start a B team · ' + U.money(D.BTEAM.start), 'bteam', '', { off: !!why, title: why, cls: why ? 'small' : 'small primary' }) + '</div>' +
        (why && why !== 'Not enough money' ? '<p class="muted">' + why + '.</p>' : '');
    return '<div class="card c6"><h3>B team</h3>' + bt +
      tip('A second FTC team for newer students. It costs ' + U.money(D.BTEAM.start) + ' to start and ' + U.money(D.BTEAM.renew) +
          ' a season, and your students coach it (' + D.BTEAM.hoursWeek + ' h a week, ' + D.BTEAM.hoursMonth +
          ' a month in the offseason). It plays the Autumn Qualifier on its own, and each season it sends up to ' + D.BTEAM.promote +
          ' trained students to the main team.') + '</div>';
  }
  function fllCard() {
    const st = G.state, fll = st.fll || [], why = C.fllLocked();
    const rows = fll.map((t, i) => '<tr><td><b>' + e(t.name) + '</b><div class="muted">FIRST LEGO League · since season ' + t.since +
        '</div></td><td class="right">' + btn('Fold', 'closeFll', i, { cls: 'small' }) + '</td></tr>').join('');
    return '<div class="card c12"><div class="row spread"><h3>FLL feeder teams (' + fll.length + ' / ' + D.FLL.max + ')</h3>' +
      btn('Start an FLL team · ' + U.money(D.FLL.start), 'fll', '', { off: !!why, title: why, cls: why ? 'small' : 'small primary' }) + '</div>' +
      (rows ? '<table>' + rows + '</table>' : '<p class="muted">No FLL teams yet.</p>') +
      (fll.length ? '<p class="muted" style="margin:8px 0 0"><b>Coaching this ' + C.turn() + ': ' + C.fllHours() + ' h.</b></p>' : '') +
      tip('Your students coach FIRST LEGO League teams for younger kids. Each team costs ' + U.money(D.FLL.start) +
          ' to start (kits and registration) and ' + U.money(D.FLL.renew) + ' to renew each season, and takes ' + D.FLL.hoursWeek +
          ' team hours a week (' + D.FLL.hoursMonth + ' a month in the offseason). In return it adds outreach every turn (+' + D.FLL.outreachWeek +
          ' a week, +' + D.FLL.outreachMonth + ' a month) and a little reputation, and once a team has run a full season its kids start joining yours as freshmen who already know their way around a robot.') + '</div>';
  }
  /** Program growth: tier, B team and FLL feeder teams. */
  function growth() {
    const b = bteamCard();
    return '<div class="grid">' + tierCard(b ? 'c6' : 'c12') + b + fllCard() + '</div>';
  }

  /* ---------- Alumni ---------- */
  function alumniCard() {
    const al = C.alumni();
    if (!al.length) return '';
    const recent = al.slice().reverse().slice(0, 10), SK = { mech: 'Mechanical', soft: 'Software', drive: 'Driving', biz: 'Business' };
    const rows = recent.map((a) => '<tr><td><b>' + e(a.name) + '</b><div class="muted">Class of ' + a.year + ' · ' + SK[a.best] +
        (a.drove ? ' · drive team' : '') + '</div></td><td class="right muted">' + C.alumStatus(a) + '</td></tr>').join('');
    return '<div class="card c12"><h3>Alumni network (' + al.length + ')</h3><table>' + rows + '</table>' +
      (al.length > 10 ? '<p class="muted">and ' + (al.length - 10) + ' more.</p>' : '') +
      tip('Graduates stay part of the program\'s story. A few years out they may come back to mentor at a discount, volunteer as judges, start companies that sponsor you, run fund drives, or coach rival teams.') + '</div>';
  }
  function alumniPage() {
    return '<div class="grid">' + (alumniCard() ||
        '<div class="card c12"><h3>Alumni network</h3><p class="muted">Your first seniors join the alumni network when they graduate.</p>' +
      tip('Graduates stay part of the program\'s story. A few years out they may come back to mentor at a discount, volunteer as judges, start companies that sponsor you, run fund drives, or coach rival teams.') + '</div>') + '</div>';
  }

  Object.assign(shared, { alumniPage, growth, program });
})(window.FTC);
