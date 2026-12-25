/* FTC Manager — UI: the Team pages: students and mentors */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, shared = G.UI.shared;
  const { bar, btn, e, pips, tip } = G.UI.kit;

  /* ---------- Students and mentors ---------- */
  function team(part) {
    const st = G.state, dt = st.driveTeam;
    const rows = st.students.slice().sort((a, b) => b.grade - a.grade).map((s) =>
      '<tr><td><b>' + e(s.name) + '</b></td><td>Grade ' + s.grade + (s.grade === 12 ? ' <span class="tag">senior</span>' : '') + '</td>' +
      ['mech', 'soft', 'drive', 'biz'].map((k) => '<td><span class="num">' + Math.round(s[k]) + '</span>' + bar(s[k]) + '</td>').join('') +
      '<td class="right"><select data-c="role" data-v="' + s.id + '"><option value="">-</option>' +
      C.ROLES.map((r) => '<option value="' + r + '"' + (dt[r] === s.id ? ' selected' : '') + '>' + C.ROLE_NAMES[r] + '</option>').join('') +
      '</select></td></tr>').join('');
    const mentors = st.mentors.map((m, i) => '<tr><td><b>' + e(m.name) + '</b><div class="muted">' + D.MENTOR_AREAS[m.area] +
        (m.bg ? ' · ' + e(m.bg) : '') + '</div></td><td>' + pips(m.skill, 5) + '</td><td class="muted">+' + m.skill * 6 + '%<div>' +
        U.money(m.cost || 0) + ' / season</div></td><td class="right">' +
        (st.compass === m.name ? '<span class="tag a">Compass nominee</span> ' : btn('Nominate for Compass', 'nominate', i, { cls: 'small' }) + ' ') +
      (C.isCoach(m) ? '<span class="tag a">Drive coach</span> ' +
        btn('Hand back to a student', 'clearCoach', undefined, { cls: 'small', off: C.coachLocked(), title: C.coachLocked() ? 'The drive team is set for this event' : '' }) + ' '
        : btn('Make drive coach (' + C.mentorCoachSkill(m) +
          ')', 'coachMentor', i, { cls: 'small', off: C.coachLocked(), title: C.coachLocked() ? 'The drive team is set for this event' : '' }) + ' ') +
      btn('Part ways', 'dismiss', i, { cls: 'small' }) + '</td></tr>').join('');
    const full = st.mentors.length >= C.mentorSlots();
    const pool = st.mentorPool.map((m, i) => {
      const why = full ? 'No free mentor slot' : st.team.rep < m.minRep ? 'Needs reputation ' + m.minRep : st.team.money < m.cost ? 'Not enough money' : '';
      return '<tr><td><b>' + e(m.name) + '</b><div class="muted">' + D.MENTOR_AREAS[m.area] + (m.bg ? ' · ' + e(m.bg) : '') + '</div></td><td>' +
        pips(m.skill, 5) + '</td><td class="right">' + btn('Bring on · ' + U.money(m.cost), 'hireMentor', i, { off: !!why, cls: 'small' }) +
          (why ? '<div class="muted">' + why + '</div>' : '') + '</td></tr>';
    }).join('');
    const m = Math.round(st.morale);
    const boosts = D.MORALE_ACTS.map((a) => { const why = C.moraleLocked(a.id);
      return '<tr><td><b>' + a.name + '</b><div class="muted">' + a.desc + '</div></td><td class="num">+' + a.morale +
        (a.rep ? '<div class="muted">rep +' + a.rep + '</div>' : '') + '</td><td class="right">' +
        btn(U.money(C.moraleCost(a)), 'morale', a.id, { off: !!why, cls: 'small' }) + (why ? '<div class="muted">' + why + '</div>' : '') + '</td></tr>'; }).join('');
    const moraleCard = '<div class="card c12" style="margin-bottom:14px"><div class="row spread"><h3>Team morale: <span class="' +
      (m >= 80 ? 'good' : m < 50 ? 'warn' : '') + '">' + m + '</span> / 100</h3><span class="muted">Work efficiency ×' + C.moraleEff().toFixed(2) +
      '</span></div>' + bar(m) +
      '<div class="scroll"><table style="margin-top:8px"><tr><th>Boost</th><th>Morale</th><th class="right">Cost</th></tr>' + boosts + '</table></div>' +
      (C.inPre() ? '' : '<p class="muted" style="margin:6px 0 0">Pace this week: <b>' +
        (st.overtime ? 'Overtime' : st.light ? 'Light week' : 'Normal') + '</b>. Change it on the Build page: a light week gives up ' +
        D.LIGHT_WEEK.hours + ' h for +' + D.LIGHT_WEEK.morale + ' morale.</p>') +
      tip('Morale scales how much every hour gets done (×0.70 at 0, ×1.00 at 100). Below 75 it drifts back up slowly on its own. Wins and awards raise it; losses and overtime lower it. High morale keeps alumni around and makes a Compass nomination for you more likely.') + '</div>';
    const studentCards = '<div class="grid">' + moraleCard + '<div class="card c12"><h3>Students (' + st.students.length + ') · drive team rating ' +
      C.driverSkill() + '</h3><div class="scroll"><table><tr><th>Name</th><th>Year</th><th>Mechanical</th><th>Software</th><th>Driving</th><th>Business</th><th class="right">Drive team</th></tr>' +
      rows + '</table></div>' +
      (C.coachMentor() ? '<p style="margin:8px 0 0"><b>Drive coach: ' + e(C.coachMentor().name) + ' (mentor, rating ' +
        C.mentorCoachSkill(C.coachMentor()) + ').</b></p>' : '') +
      tip('The drive team is a driver, operator, drive coach and human player. The drive coach can be an adult mentor instead of a student (use "Make drive coach" on the Mentors tab): a Drive Coach mentor is the best choice, and the student it frees joins the event crew. The six best students in a skill set the pace for that kind of work. Seniors graduate at the end of the season; outreach and reputation bring in recruits.') + '</div>' +
      '</div>';
    const mentorCards = '<div class="grid"><div class="card c6"><h3>Mentors (' + st.mentors.length + ' / ' + C.mentorSlots() + ')</h3>' +
      (mentors ? '<table>' + mentors + '</table>' : '<p class="muted">No mentors yet. Volunteers speed up work in their area.</p>') +
      tip('Mentors volunteer their time, but the team covers their travel, training and screening each season, billed when they join and again every offseason. Nominate one for the Compass Award, judged at tournaments on their skill and your outreach record.') + '</div>' +
      '<div class="card c6"><div class="row spread"><h3>Mentors available</h3><span class="tag">Next market: ' + C.nextMentorMarket() +
      '</span></div>' + (pool ? '<table>' + pool + '</table>' : '<p class="muted">Nobody else is available until the next market.</p>') +
      tip('The mentor market opens twice a year: in May, as the season starts, and at kickoff in September. Anyone you have not brought on by then moves on and a new group volunteers.') + '</div></div>';
    return part === 'mentors' ? mentorCards : studentCards;
  }

  Object.assign(shared, { team });
})(window.FTC);
