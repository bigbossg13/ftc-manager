/* FTC Manager — UI: kickoff, congratulations and the season review */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, shared = G.UI.shared;
  const { btn, e } = G.UI.kit;

  /* ---------- Season review ---------- */
  /** An event's awards, naming who a Compass Award went to. */
  const awardNames = (s) => s.awards.map((a) => (a === 'Compass Award' && s.coachCompass ? 'Compass Award (Head Coach)' : a === 'Compass Award' &&
        s.compassMentor ? 'Compass Award (' + e(s.compassMentor) + ')' : a));
  /** The moments the students made happen, for the season review. */
  function reviewHighlights(r) {
    const out = [];
    if (r.coachCompass) out.push('<div class="highlight compass">🧭 <b>Your students secretly nominated you for the Compass Award, and you won it</b> at the ' +
        e(r.coachCompass) + '.</div>');
    (r.mentorCompass || []).forEach((x) => out.push('<div class="highlight compass">🧭 <b>' + e(x.name) + '</b> won the Compass Award at the ' + e(x.event) + '.</div>'));
    if (r.community) out.push('<div class="highlight community">🏘️ The students entered the team for the town\'s <b>Community Spirit Award</b> on their own, and won it.</div>');
    if (r.gift) out.push('<div class="highlight gift">🎁 <b>A parting gift.</b> ' + e(r.gift.text) + ', with a note: <i>' + e(r.gift.note) + '</i></div>');
    return out.join('');
  }

  /* ---------- Modals ---------- */
  function modal() {
    const st = G.state;
    if (st.modal === 'congrats' && st.congrats) {
      const c = st.congrats, icon = { worldInspire: '🌟', worldChamp: '🏆', inspire: '✨', win: '🏆', compass: '🧭', community: '🏘️', premier: '🎟️' }[c.kind] || '🎉';
      const confetti = Array.from({ length: c.kind === 'worldInspire' || c.kind === 'worldChamp' ? 60 : 30 }, (_, i) =>
        '<i style="left:' + ((i * 37) % 100) + '%;animation-delay:' + ((i * 0.13) % 2.4).toFixed(2) + 's;background:' +
        ['#ffd34d', '#ff8a3d', '#46c37b', '#3e7bfa', '#e5484d', '#d6409f'][i % 6] + '"></i>').join('');
      return '<div class="veil congrats-veil"><div class="confetti">' + confetti + '</div><div class="modal congrats ' + c.kind +
        '"><div class="congrats-icon">' + icon + '</div><h3>' + (c.hello ? e(c.hello) : 'Congratulations, ' + e(st.team.name) + '!') + '</h3>' +
        '<div class="gamename' + (c.kind === 'worldInspire' ||
          c.kind === 'inspire' ? ' inspire' : c.kind === 'compass' ? ' compass' : c.kind === 'community' ? ' community' : '') + '">' + e(c.title) +
          '</div><div class="muted">' + e(c.event) + '</div>' +
        '<ul>' + c.lines.map((l) => '<li>' + e(l) + '</li>').join('') + '</ul>' +
        '<div class="row" style="margin-top:14px;justify-content:center">' +
        btn('Celebrate and carry on ▶', 'closeCongrats', undefined, { cls: 'primary big' }) + '</div></div></div>';
    }
    if (st.phase === 'review' && st.review) {
      const r = st.review;
      return '<div class="veil"><div class="modal"><h3>Season ' + st.season + ' review</h3>' +
        (r.inspire ? '<div class="gamename inspire">🌟 WORLD INSPIRE AWARD 🌟</div><p class="good">The highest honour in the sport. +25 reputation, a $15,000 windfall, every student\'s skills up, all sponsors renew and new ones come calling.</p>' : '') +
        (r.champion ? '<div class="gamename">🏆 WORLD CHAMPIONS</div>' : r.inspire ? '' : '<h2>' + e(st.team.name) + '</h2>') +
        '<table>' + (r.events.length ? r.events.map((x) => '<tr><td>' + x.name + '</td><td class="right">Rank ' + x.s.rank + '/' + x.s.of + ' · ' +
            x.s.result + (x.s.awards.length ? ' · ' + awardNames(x.s).join(', ') : '') + '</td></tr>').join('') : '<tr><td>No events played</td></tr>') + '</table>' +
        reviewHighlights(r) +
        '<p style="margin-top:12px"><b>Goal:</b> ' + r.goal + ' — ' +
        (r.met ? '<span class="good">met. Grant of ' + U.money(r.grant) + ', reputation +' + r.rep +
          '.</span>' : '<span class="bad">missed. Reputation ' + r.rep + '.</span>') + '</p>' +
        (r.fade ? '<p class="muted">Last year\'s results fade over the summer: reputation −' + r.fade + '. A program has to keep earning its name.</p>' : '') +
        '<p>Income ' + U.money(r.income) + ' · Spent ' + U.money(r.spent) + '</p>' +
        '<p>' + (r.graduating.length ? 'Graduating: ' + r.graduating.map(e).join(', ') + '.' : 'Nobody graduates this year.') + '</p>' +
        ((r.dreams || []).length ? '<ul class="dreams">' + r.dreams.map((d) => '<li>' + (d.done ? '💛' : '🤍') + ' <b>' + e(d.name) + '</b> <span class="muted">' + e(d.text) + (d.done ? '' : ' (never happened)') + '</span></li>').join('') + '</ul>' : '') +
        (r.graduating.length && r.knowhow && D.SKILLS.some((k) => C.has(k.id)) ? '<p class="muted">Know-how at risk as they leave (chance each learned skill slips a level): ' +
          Object.keys(D.BRANCHES).map((b) => { const x = r.knowhow[D.BRANCH_SKILL[b]] || 0; return D.BRANCHES[b] + ' <b class="' +
              (x >= 0.3 ? 'bad' : '') + '">' + Math.round(x * 100) + '%</b>'; }).join(' · ') + '. Mentors in a branch and a strong portfolio lower it.</p>' : '') +
        (st.mode === 'single' ? '<div class="gamename">Grade: ' + r.grade + '</div><p class="muted">Single season complete.</p>' +
          '<div class="row">' + btn('Back to menu', 'endSingle', undefined, { cls: 'primary big' }) + btn('Recap card', 'recap', st.season, { cls: 'big' }) + '</div>'
          : (st.season === D.CAREER_SEASONS ? '<p class="good">That completes the ' + D.CAREER_SEASONS +
            '-season career. You can keep playing: later seasons draw from all ten games.</p>' : '') +
            '<p class="muted">A new game means a new robot. Your students, equipment, mentors and design experience carry over.</p>' +
            '<div class="row">' + btn('Start season ' + (st.season + 1) + ' ▶', 'nextSeason', undefined, { cls: 'primary big' }) + btn('Recap card', 'recap', st.season, { cls: 'big' }) + '</div>') + '</div></div>';
    }
    if (st.modal === 'kickoff') {
      const g = D.game(st.game);
      return '<div class="veil"><div class="modal"><h3>Kickoff · Season ' + st.season + '</h3><div class="gamename" style="color:' + g.color + '">' +
        g.name + '</div>' + shared.gameInfo(g) +
        '<div class="row" style="margin-top:12px">' + btn('Plan the build ▶', 'closeKickoff', undefined, { cls: 'primary big' }) + '</div></div></div>';
    }
    return '';
  }

  Object.assign(shared, { modal });
})(window.FTC);
