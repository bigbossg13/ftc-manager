/* FTC Manager — UI: HQ and the inbox */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, UI = G.UI, shared = G.UI.shared;
  const { btn, e, relCls, seg, stat, tip } = G.UI.kit;

  /* ---------- Overview ---------- */
  function perfCard() {
    const st = G.state, p = C.playerPerf();
    return '<div class="card c6"><h3>Robot</h3>' +
      (st.kickoff ? D.SUBS.map((s) => stat(s.stat, p[{ drive: 'speed', intake: 'intake', scorer: 'scorer', endgame: 'endgame', software: 'auto' }[s.id]])).join('') +
        stat('Reliability', p.rel, relCls(p.rel)) + stat('Drive team', p.driver, 'b')
        : '<p class="muted">The game is revealed at kickoff in September. Use the offseason to fundraise, sign sponsors, find mentors, stock up on parts and train students.</p>') + '</div>';
  }
  /** What needs a look before the turn ends, each with a button to the page that deals with it. */
  function attention() {
    const st = G.state, items = [], go = (label, tab) => btn(label, 'tab', tab, { cls: 'small' });
    const free = C.hours() - C.used(), next = C.nextEvent();
    const stalled = D.SUBS.filter((s) => st.robot.subs[s.id].active && !st.alloc[s.id]).map((s) => s.name);
    if (C.inPre()) {
      if (C.offBot().active && !st.alloc.offbot) stalled.push('Offseason robot');
      if (st.pbot && st.pbot.active && st.pbot.season === st.season && !st.alloc.pbot) stalled.push('Practice robot');
      D.SUMMER.forEach((P) => { const x = (st.summer || {})[P.id]; if (x && x.active && !x.done && !st.alloc['sp_' + P.id]) stalled.push(P.name); });
    }
    if (stalled.length) items.push([stalled.join(', ') + (stalled.length === 1 ? ' is' : ' are') + ' in progress with no hours this ' + C.turn() +
          '.', go('Plan', 'build')]);
    else if (free > 0) items.push([free + ' team hours are unassigned.', '<span class="row">' +
          btn('Fill them', 'fillIdle', undefined, { cls: 'small' }) + go('Plan', 'build') + '</span>']);
    const missing = C.ROLES.filter((r) => !st.driveTeam[r]);
    if (missing.length) items.push(['The drive team has no ' + missing.map((r) => C.ROLE_NAMES[r].toLowerCase()).join(' or ') + '.', go('Students', 'team')]);
    if (st.kickoff && next) {
      const wk = next.week - st.week, risk = wk <= 2 ? C.inspectionRisk(next.week).p : 0;
      if (risk >= 0.12) items.push(['Inspection risk at the ' + next.name + ' is ' + C.riskWord(risk).toLowerCase() + '.', go('Build', 'build')]);
      else if (C.avgWear() >= 40) items.push(['The robot is ' + C.avgWear() + '% worn. Maintenance would help.', go('Build', 'build')]);
    }
    if (st.morale < 50) items.push(['Morale is low (' + Math.round(st.morale) + '): every hour gets less done. ' +
          (st.overtime ? 'Overtime is wearing the team down.' : 'A pizza night, an outing or a light week would help.'), go('Morale', 'team')]);
    if (st.team.money < 0) items.push(['The budget is in the red.', go('Budget', 'program')]);
    else if (!st.pitched && st.offers.length) items.push([st.offers.length + ' sponsor prospect' + (st.offers.length === 1 ? '' : 's') +
          ': one pitch this ' + C.turn() + '.', go('Sponsors', 'program')]);
    if (st.mentors.length < C.mentorSlots() &&
        st.mentorPool.some((m) => st.team.rep >= m.minRep &&
          st.team.money >= m.cost)) items.push(['A mentor slot is open and volunteers are in the market until ' +
          C.nextMentorMarket().replace(', at the start of next season', '').replace('Kickoff in September', 'kickoff') + '.', go('Mentors', 'mentors')]);
    if (C.inPre()) {
      const o = C.offList().find((x) => !C.offLocked(x.id));
      if (o) items.push(['Sign-up is open for the ' + o.name + ' (' + D.MONTHS[o.month] + ').', go('Offseason events', 'offseason')]);
    }
    if (!items.length) return '<p class="good" style="margin:12px 0 0">Nothing needs your attention. Good to go.</p>';
    return '<div class="todo"><h3>Needs attention</h3>' +
      items.slice(0, 6).map((x) => '<div class="row spread"><span>' + x[0] + '</span>' + x[1] + '</div>').join('') + '</div>';
  }
  /** Booking a hotel for Worlds, once the team has qualified. */
  function hotelCard() {
    const st = G.state, h = st.hotel;
    if (!h || h.season !== st.season || st.event) return '';
    if (h.booked) return '';
    const weeks = st.week - h.week;
    const rows = Object.keys(D.HOTELS).map((k) => { const x = D.HOTELS[k], why = C.hotelLocked(k);
      return '<tr><td><b>' + x.name + '</b><div class="muted">' + x.desc +
        (x.driver ? ' Drive team ' + (x.driver > 0 ? '+' : '') + x.driver + ', morale ' + (x.morale > 0 ? '+' : '') + x.morale + ' at Worlds.' : '') +
        (x.sellsOut && !why ? ' Sells out ' + (x.sellsOut - weeks <= 1 ? 'after this week' : 'in ' + (x.sellsOut - weeks) + ' weeks') + '.' : '') +
        '</div></td><td class="right">' +
        (why === 'Sold out' ? '<span class="tag s">Sold out</span>' : btn('Book · ' +
            U.money(C.hotelPrice(k)), 'hotel', k, { off: !!why, title: why, cls: 'small' + (k === 'near' && !why ? ' primary' : '') })) + '</td></tr>'; }).join('');
    return '<div class="card c12 hl"><div class="row spread"><h3>Book the Worlds hotel</h3><span class="muted">' +
      (weeks ? 'Prices are up ' + Math.round(weeks * D.HOTEL_RISE * 100) + '% since you qualified' : 'Prices go up every week you wait') +
      '</span></div><div class="scroll"><table>' + rows + '</table></div>' +
      tip('If nothing is booked by Worlds, the team gets the airport hotel at last-minute prices.') + '</div>';
  }
  function hq() {
    const st = G.state, next = C.nextEvent(), goal = D.GOALS[st.goal];
    let up;
    if (st.event) up = '<h2>You are at the ' + st.event.name + '</h2><p class="muted">Matches are waiting.</p>' +
      btn('Go to event', 'tab', 'event', { cls: 'primary big' });
    else if (next) {
      const wk = next.week - st.week, free = C.hours() - C.used(), mo = D.MONTHS.length - st.month;
      up = '<h2>' + (st.kickoff ? 'Next: ' + next.name : (st.month < 2 ? 'Offseason' : 'Preseason') + ' · ' + C.dateLabel()) + '</h2>' +
        '<p>' + (st.kickoff ? next.name + ' in <b>' + wk + '</b> week' + (wk === 1 ? '' : 's') + ' (entry ' + U.money(C.eventFee(next)) + ').' +
          (wk <= 2 ? ' Inspection risk: <b class="' + { High: 'bad', Medium: 'warn', Low: 'good' }[C.riskWord(C.inspectionRisk(next.week).p)] + '">' +
            C.riskWord(C.inspectionRisk(next.week).p) + '</b>.' : '')
          : 'Kickoff in <b>' + mo + '</b> month' + (mo === 1 ? '' : 's') +
          '.<span class="tip"> Each offseason turn is one month; once the game is revealed you plan week by week. Hours on projects and skills carry over from turn to turn until they finish; one-off jobs such as testing, practice and fundraising start each turn at zero.</span>') + '</p>' +
        '<p>Team hours assigned this ' + C.turn() + ': <b>' + C.used() + ' / ' + C.hours() + ' h</b>' +
        (free ? ' <span class="warn">(' + free + ' h idle)</span>' : '') + '</p>' + shared.hoursBar(false) +
        '<div class="row" style="margin-top:12px">' + btn('Plan the ' + C.turn(), 'tab', 'build') +
        btn('Advance ' + C.turn() + ' ▶', 'advance', undefined, { cls: 'primary big' }) + '</div>' + attention();
    } else up = '<h2>Season complete</h2><p class="muted">No more events for the team this season.</p>' +
    btn('Go to season review ▶', 'advance', undefined, { cls: 'primary big' });
    const open = st.inbox.filter((m) => !m.done);
    const decide = open.length ? '<div class="c12 decisions"><h3>Decide before the ' + C.turn() + ' moves on</h3>' + open.map(msgCard).join('') + '</div>' : '';
    return '<div class="grid">' + decide + hotelCard() + '<div class="card c8 hl">' + up + '</div>' +
      '<div class="card c4"><h3>Season goal</h3><p>' + goal.text + '</p><p class="muted">Meet it for a ' + U.money(goal.grant) +
      ' grant and a reputation boost.<span class="tip"> Goals get harder as your reputation grows.</span></p>' +
      (st.flags[goal.id] ? '<span class="tag a">Achieved</span>' : '') + '</div>' +
      perfCard() +
      '<div class="card c6"><h3>News</h3><ul class="news">' +
      st.news.map((n) => '<li><span>S' + n.s + ' ' + n.d + '</span>' + e(n.text) + '</li>').join('') + '</ul></div></div>';
  }

  /* ---------- Inbox ---------- */
  function msgCard(m) {
    const opts = C.msgOptions(m);
    let foot = '';
    if (!m.done) foot = '<div class="choices">' + opts.map((o, i) => { const fx = C.fxText(o.fx), ok = C.canChoose(o);
      return '<button class="choice" data-a="decide" data-v="' + m.id + ':' + i + '"' + (ok ? '' : ' disabled') + '><b>' + o.label +
        '</b><span class="muted">' + (ok ? (o.risk ? (fx ? fx + ' · ' : '') + Math.round(o.risk.p * 100) + '% chance it works out' : fx ||
            'No effect') : C.chooseBlock(o)) + '</span></button>'; }).join('') + '</div>';
    else if (!m.info) foot = '<p class="muted" style="margin:8px 0 0">You chose: <b>' + opts[m.choice].label + '</b>' +
      (C.fxText(opts[m.choice].fx) ? ' (' + C.fxText(opts[m.choice].fx) + ')' : '') + (m.result ? ' ' + e(m.result) : '') + '</p>';
    return '<div class="card msg ' + (m.done ? '' : 'hl') + '"><div class="row spread"><b>' + e(C.msgText(m, 'title')) + '</b><span class="muted">S' +
      m.season + ' ' + m.date + '</span></div><div class="muted">From: ' + e(C.msgText(m, 'from')) + '</div><p style="margin:8px 0 0">' +
      e(C.msgText(m, 'body')) + '</p>' + foot + '</div>';
  }
  function inbox() {
    const st = G.state, card = msgCard, f = UI.inboxFilter || 'all';
    const keep = (m) => f === 'all' || (f === 'decisions' ? !m.info : m.info);
    const open = st.inbox.filter((m) => !m.done), now = st.inbox.filter((m) => m.done && m.season === st.season &&
        keep(m)), old = st.inbox.filter((m) => m.done && m.season !== st.season && keep(m));
    const count = (fn) => st.inbox.filter(fn).length;
    return '<div style="max-width:760px"><div class="row" style="margin-bottom:10px"><span class="muted">Show</span>' +
      seg('inboxFilter', f, [['all', 'Everything (' + st.inbox.length + ')'], ['decisions', 'Decisions (' + count((m) => !m.info) +
              ')'], ['notices', 'Notices (' + count((m) => m.info) + ')']]) + '</div>' +
      tip('Decisions marked in orange need an answer before the calendar can move on.') +
      (open.length ? '<h3>Needs an answer</h3>' + open.map(card).join('') : '') +
      (now.length ? '<h3 style="margin-top:16px">This season</h3>' + now.map(card).join('') : '') +
      (open.length || now.length ? '' : '<div class="card">Nothing this season yet.</div>') +
      (old.length ? '<details class="older"><summary>Earlier seasons (' + old.length + ')</summary>' + old.map(card).join('') + '</details>' : '') + '</div>';
  }

  Object.assign(shared, { hq, inbox });
})(window.FTC);
