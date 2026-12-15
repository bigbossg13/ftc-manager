/* FTC Manager — user interface: every screen is re-rendered from state */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, E = G.Event, M = G.Match, V = G.MatchView;
  const UI = (G.UI = { tab: 'hq', need: null, live: null, liveDone: false, result: null, diff: 'normal', mode: 'career', format: 'qual', region: 'washington', game: 'powerplay', name: 'Robo Rookies', num: 10000 + Math.floor(Math.random() * 20000) });
  const app = document.getElementById('app');
  const e = U.esc;

  /* ---------- small builders ---------- */
  const bar = (v, cls) => '<div class="bar ' + (cls || '') + '"><i style="width:' + U.clamp(v, 0, 100) + '%"></i></div>';
  const stat = (label, v, cls) => '<div class="stat"><span>' + label + '</span>' + bar(v, cls) + '<b class="num right">' + Math.round(v) + '</b></div>';
  const pips = (n, max) => '<span class="pips">' + Array.from({ length: max }, (_, i) => '<i class="' + (i < n ? 'f' : '') + '"></i>').join('') + '</span>';
  const btn = (label, a, v, o) => '<button class="' + ((o && o.cls) || '') + '" data-a="' + a + '"' + (v !== undefined ? ' data-v="' + e(v) + '"' : '') +
    (o && o.off ? ' disabled' : '') + (o && o.title ? ' title="' + e(o.title) + '"' : '') + '>' + label + '</button>';
  const seg = (a, cur, opts) => '<span class="seg">' + opts.map((o) => btn(o[1], a, o[0], { cls: cur === o[0] ? 'on' : '' })).join('') + '</span>';
  const planSeg = (k, opts) => '<span class="seg">' + opts.map((o) => btn(o[1], 'plan', k + ':' + o[0], { cls: G.state.plan[k] === o[0] ? 'on' : '' })).join('') + '</span>';
  /** Rules text that experienced players can hide with the Tips switch. */
  const tip = (html) => '<p class="muted tip">' + html + '</p>';
  const TIPS_KEY = 'ftc-manager-tips';
  /** Tips are on in a career's first season unless the player has chosen. */
  UI.tipsOn = function () {
    let v = null;
    try { v = localStorage.getItem(TIPS_KEY); } catch (err) { v = null; }
    return v ? v === 'on' : !G.state || G.state.season <= 1;
  };
  const relCls = (v) => (v >= 75 ? 'g' : v >= 50 ? 'w' : 'r');
  const GRADE = (r) => (r >= 78 ? 'A+' : r >= 66 ? 'A' : r >= 54 ? 'B' : r >= 42 ? 'C' : r >= 30 ? 'D' : 'E');
  /** Hover card text for a team: its record and scouting at the current event, or its standing in the region. */
  function teamTip(t) {
    const st = G.state, ev = st && st.event, lines = [t.num + ' ' + t.name];
    if (t.isPlayer) return lines.concat(['Your team']).join('\n');
    if (ev && E.team(ev, t.id)) {
      const s = E.stats(ev, t.id), sc = E.scout(ev, t.id), rank = (ev.teams.some((x) => x.id === t.id) ? E.rankings(ev).indexOf(t.id) + 1 : 0);
      if (s.n) lines.push((rank ? 'Rank ' + rank + ' · ' : '') + s.w + '-' + s.l + '-' + s.t + ' · avg ' + E.avg(ev, t.id).toFixed(1) + ' pts');
      lines.push(sc ? 'Scouted: auto ' + sc.auto + ' · teleop ' + sc.tele + ' · endgame ' + sc.end + ' · reliability ' + sc.rel : 'Not scouted yet');
      const al = (ev.alliances || []).findIndex((a) => a.includes(t.id));
      if (al >= 0) lines.push('Alliance ' + (al + 1) + (E.place(ev, al) ? ' · ' + E.place(ev, al) : ''));
    }
    const w = st && st.world && st.world.teams.find((x) => x.id === t.id);
    if (w) lines.push('Program strength ' + GRADE(w.rating) + (w.qr ? ' · qualified for the regional' : ''));
    if (st && st.scoutBook && st.scoutBook[t.id]) lines.push('Your scouts have watched ' + st.scoutBook[t.id] + ' of its matches this season');
    return lines.join('\n');
  }
  const tname = (t) => '<span class="tt" data-tip="' + e(teamTip(t)) + '"><b class="num">' + t.num + '</b> ' + e(t.name) + '</span>';

  const gameOpt = (g) => '<option value="' + g.id + '"' + (UI.game === g.id ? ' selected' : '') + '>' + g.name + (g.year ? ' (' + C.yearLabel(g.year) + ')' : '') + '</option>';

  const gameCard = (g) => '<button class="gamecard ' + (UI.game === g.id ? 'on' : '') + '" data-a="game" data-v="' + g.id + '"><canvas data-game="' + g.id + '"></canvas><b>' + g.name + '</b><span class="muted">' + (g.year ? C.yearLabel(g.year) : 'Simulated') + '</span></button>';

  /* ---------- menu ---------- */
  function regionCard(r) {
    const field = r.strength >= 6 ? 'Brutal' : r.strength >= 3 ? 'Strong' : r.strength >= -1 ? 'Average' : 'Gentle';
    const lvl = (x) => (x >= 1.25 ? 'High' : x >= 1.05 ? 'Above avg' : x > 0.95 ? 'Average' : 'Low');
    return '<button class="opt region ' + (UI.region === r.id ? 'on' : '') + '" data-a="region" data-v="' + r.id + '"><b>' + r.name + '</b> · ' + (r.format === 'league' ? 'League' : 'Qualifiers') +
      '<div class="muted">' + r.desc + '</div><div class="rstats"><span>Field <b>' + field + '</b></span><span>Worlds spots <b>' + r.worlds + '</b></span><span>Travel <b>' + lvl(r.travel) + '</b></span><span>Sponsors <b>' + lvl(r.sponsors) + '</b></span></div></button>';
  }
  /** "Play as your real team": look a team up on FTCScout and start from its history. */
  function realTeamField() {
    const r = UI.real || {};
    const msg = r.status === 'loading' ? 'Looking up team ' + e(r.num) + ' on FTCScout…'
      : r.status === 'error' ? '<span class="bad">' + e(r.msg) + '</span>'
      : r.status === 'ok' ? 'Found <b>' + e(r.team.number + ' ' + r.team.name) + '</b>' + (r.place ? ' from ' + e(r.place) : '') + '. ' +
        (r.region ? 'Home region set to ' + e(D.homeRegion(r.region).name) + '. ' : 'Its home region isn\'t one of the ten in the game, so pick the closest one below. ') + 'Starting situation set from its record; you can still change anything.'
      : 'Enter your FTC team number to start with its real name, region and a starting situation built from its record on FTCScout.';
    return '<div class="field"><label for="realnum">Play as your real team</label><div class="row"><input id="realnum" type="number" min="1" max="99999" inputmode="numeric" placeholder="Team number" value="' + e(r.num || '') + '" style="max-width:160px">' +
      btn(r.status === 'loading' ? 'Looking up…' : 'Look up', 'realTeam', undefined, { cls: 'small', off: r.status === 'loading' }) + '</div><div class="muted" style="margin-top:6px" role="status">' + msg + '</div></div>';
  }
  function menu() {
    return '<div class="menu"><div class="logo">FTC <span>MANAGER</span></div>' +
      '<p class="muted">Run a robotics team from the garage to the World Championship. You don\'t drive the robot. You build the program behind it.</p>' +
      (G.hasSave() ? '<div class="card" style="margin:14px 0"><div class="row spread"><b>Saved career found</b>' + btn('Continue', 'continue', undefined, { cls: 'primary' }) + '</div></div>' : '') +
      '<div class="row" style="margin:0 0 14px"><span class="muted">Have a save file?</span>' + btn('Load from file', 'importSave', undefined, { cls: 'small' }) + '</div>' +
      '<div class="card"><h2>New career</h2>' + realTeamField() +
      '<div class="field"><label for="tn">Team name</label><input id="tn" type="text" maxlength="28" value="' + e(UI.name) + '"></div>' +
      '<div class="field"><label for="tnum">Team number</label><input id="tnum" type="number" min="1" max="99999" value="' + e(UI.num) + '"></div>' +
      '<div class="field"><label>Mode</label>' + seg('mode', UI.mode, [['career', 'Career'], ['single', 'Single season']]) +
      '<div class="muted" style="margin-top:6px">' + (UI.mode === 'career' ? D.CAREER_SEASONS + ' seasons: ' + D.REAL.map((g) => g.name).join(', ') + '.'
        : 'One season of the game you pick, graded S to D.') + '</div>' +
      (UI.mode === 'single' ? '<h3 style="margin-top:12px">FTC seasons</h3><div class="games">' + D.REAL.map(gameCard).join('') + '</div><h3 style="margin-top:12px">Simulated games</h3><div class="games">' + D.SIM.map(gameCard).join('') + '</div>' : '') + '</div>' +
      '<div class="field"><label>Home region</label><div class="regions">' + D.HOME_REGIONS.map(regionCard).join('') + '</div>' +
      '<div class="muted" style="margin-top:6px">Qualifier regions play two qualifying tournaments, each with playoffs and awards. League regions play three league meets with carried-over standings, then a League Tournament. Region profiles are made up for gameplay, not a description of the real regions.</div></div>' +
      '<div class="field"><label>Starting situation</label>' +
      (UI.real && UI.real.profile ? '<button class="opt ' + (UI.diff === 'real' ? 'on' : '') + '" data-a="diff" data-v="real"><b>' + e(UI.real.team.number + ' ' + UI.real.team.name) + '</b> · ' + U.money(UI.real.profile.money) +
        '<div class="muted">' + e(UI.real.profile.desc) + ' Reputation ' + UI.real.profile.rep + ', ' + UI.real.profile.roster + ' students.</div></button>' : '') +
      Object.keys(D.DIFFICULTY).map((k) => { const d = D.DIFFICULTY[k]; return '<button class="opt ' + (UI.diff === k ? 'on' : '') + '" data-a="diff" data-v="' + k + '"><b>' + d.name + '</b> · ' + U.money(d.money) + '<div class="muted">' + d.desc + '</div></button>'; }).join('') +
      '</div>' + btn('Start career', 'new', undefined, { cls: 'primary big' }) + '</div>' +
      '<p class="muted" style="margin-top:14px">An unofficial fan project. Not affiliated with or endorsed by <i>FIRST</i>. Real season games are simplified for the simulation.</p></div>';
  }

  /* ---------- chrome ---------- */
  /** The top bar's sections, each with its pages as sub-tabs. The first page is where a section opens. */
  const SECTIONS = [
    { id: 'hq', name: 'HQ', pages: [['hq', 'Overview'], ['inbox', 'Inbox']] },
    { id: 'robot', name: 'Robot', pages: [['build', 'Build'], ['skills', 'Skills'], ['shop', 'Parts & Shop'], ['workshop', 'Workshop']] },
    { id: 'team', name: 'Team', pages: [['team', 'Students'], ['mentors', 'Mentors']] },
    { id: 'program', name: 'Program', pages: [['program', 'Budget & sponsors'], ['growth', 'Growth'], ['alumni', 'Alumni']] },
    { id: 'season', name: 'Season', pages: [['season', 'Calendar & game'], ['rivals', 'Rivals'], ['offseason', 'Offseason events'], ['history', 'History & banners'], ['achievements', 'Achievements']] },
  ];
  /** Old page ids from earlier versions and saves. */
  const ALIAS = { sponsors: 'program', inventory: 'shop' };
  const sectionOf = (page) => SECTIONS.find((x) => x.pages.some((pg) => pg[0] === page));
  UI.last = {};
  function top() {
    const st = G.state, pend = C.pending(), here = sectionOf(UI.tab);
    const tabs = SECTIONS.map((x) => [x.id, x.name + (x.id === 'hq' && pend ? ' (' + pend + ')' : '')]);
    if (st.event) tabs.push(['event', 'Event ●']);
    tabs.push(['help', '<span class="long">How to play</span><span class="short">Help</span>']);
    const isOn = (id) => (here ? here.id === id : UI.tab === id);
    const subs = here && here.pages.length > 1 ? '<div class="subnav"><div class="subnav-in">' + here.pages.map((pg) => '<button class="' + (UI.tab === pg[0] ? 'on' : '') + '" data-a="tab" data-v="' + pg[0] + '">' + pg[1] +
      (pg[0] === 'inbox' && pend ? ' (' + pend + ')' : '') + '</button>').join('') + '</div></div>' : '';
    const adv = st.event ? btn('Go to event', 'tab', 'event', { cls: 'primary' })
      : st.phase === 'review' ? '' : btn('Advance ' + C.turn() + ' ▶', 'advance', undefined, { cls: 'primary' });
    return '<div class="top"><div class="top-in"><span class="badge">' + st.team.number + '</span><span class="teamname">' + e(st.team.name) + '</span>' +
      '<div class="kpis"><span class="kpi">' + (st.kickoff ? '<span class="gname">' + D.game(st.game).name + ' </span>' : '') + '<b>' + C.yearLabel(st.year) + '</b> · <b>' + C.dateLabel() + '</b></span>' +
      '<span class="kpirow"><span class="kpi">Budget <b class="' + (st.team.money < 0 ? 'bad' : '') + '">' + U.money(st.team.money) + '</b></span>' +
      '<span class="kpi"><span class="long">Reputation</span><span class="short">Rep</span> <b>' + Math.round(st.team.rep) + '</b></span><span class="kpi">Morale <b>' + Math.round(st.morale) + '</b></span></span>' + adv + '</div></div>' +
      '<nav>' + tabs.map((t) => '<button class="' + (isOn(t[0]) ? 'on' : t[0] === 'event' || (t[0] === 'hq' && pend) ? 'alert' : '') + '" data-a="' + (SECTIONS.some((x) => x.id === t[0]) ? 'section' : 'tab') + '" data-v="' + t[0] + '">' + t[1] + '</button>').join('') +
      '<button class="tipsw" data-a="tips" title="Show or hide the explanations of how things work">Tips: ' + (UI.tipsOn() ? 'on' : 'off') + '</button></nav>' + subs + '</div>';
  }

  function gameInfo(g) {
    return '<p>' + g.tagline + '</p><div class="scroll"><table>' +
      '<tr><th>Autonomous (0:30)</th><td>Leave or park: <b>+' + g.autoLeave + '</b>.' + (g.autoBonus ? ' ' + g.autoBonus.name + ': <b>+' + g.autoBonus.pts + '</b> (Auto ' + g.autoBonus.req + '+).' : '') + '</td></tr>' +
      '<tr><th>' + g.low.name + '</th><td><b>' + g.low.pts + '</b> per ' + g.element + ' (<b>' + M.autoPts(g, g.low) + '</b> in auto). Any robot can score here.</td></tr>' +
      '<tr><th>' + g.high.name + '</th><td>' + (g.high.pts ? '<b>' + g.high.pts + '</b> per ' + g.element + ' (<b>' + M.autoPts(g, g.high) + '</b> in auto).' : 'Counts toward the bonus below.') + ' Needs Scoring ' + g.high.req + '+.</td></tr>' +
      (g.set ? '<tr><th>Bonus</th><td>Every ' + g.set.size + ' ' + g.elements + ' your alliance scores: ' + g.set.name + ', <b>+' + g.set.bonus + '</b>.</td></tr>' : '') +
      g.end.map((x, i) => '<tr><th>' + (i ? '' : 'Endgame (last 0:30)') + '</th><td>' + x.name + ': <b>+' + x.pts + '</b>' + (x.req ? ' (Endgame ' + x.req + '+)' : '') + '</td></tr>').join('') +
      '</table></div><p class="muted" style="margin-top:8px">Scouting notes: ' + g.keys.join('. ') + '.</p>' + (g.note ? '<p class="muted">Strategy read: ' + g.note + ' Teams work this out over the season, so getting it right early is an edge.</p>' : '') +
      (g.note ? '<p class="muted">' + g.note + '</p>' : '') + (g.real ? '<p class="muted">A simplified model of the ' + C.yearLabel(g.year) + ' game.</p>' : '');
  }

  function perfCard() {
    const st = G.state, p = C.playerPerf();
    return '<div class="card c6"><h3>Robot</h3>' +
      (st.kickoff ? D.SUBS.map((s) => stat(s.stat, p[{ drive: 'speed', intake: 'intake', scorer: 'scorer', endgame: 'endgame', software: 'auto' }[s.id]])).join('') +
        stat('Reliability', p.rel, relCls(p.rel)) + stat('Drive team', p.driver, 'b')
        : '<p class="muted">The game is revealed at kickoff in September. Use the offseason to fundraise, sign sponsors, find mentors, stock up on parts and train students.</p>') + '</div>';
  }

  /* ---------- HQ ---------- */
  /** What needs a look before the turn ends, each with a button to the page that deals with it. */
  function attention() {
    const st = G.state, items = [], go = (label, tab) => btn(label, 'tab', tab, { cls: 'small' });
    const pend = C.pending(), free = C.hours() - C.used(), next = C.nextEvent();
    const stalled = D.SUBS.filter((s) => st.robot.subs[s.id].active && !st.alloc[s.id]).map((s) => s.name);
    if (C.inPre()) {
      if (C.offBot().active && !st.alloc.offbot) stalled.push('Offseason robot');
      if (st.pbot && st.pbot.active && st.pbot.season === st.season && !st.alloc.pbot) stalled.push('Practice robot');
      D.SUMMER.forEach((P) => { const x = (st.summer || {})[P.id]; if (x && x.active && !x.done && !st.alloc['sp_' + P.id]) stalled.push(P.name); });
    }
    if (stalled.length) items.push([stalled.join(', ') + (stalled.length === 1 ? ' is' : ' are') + ' in progress with no hours this ' + C.turn() + '.', go('Plan', 'build')]);
    else if (free > 0) items.push([free + ' team hours are unassigned.', '<span class="row">' + btn('Fill them', 'fillIdle', undefined, { cls: 'small' }) + go('Plan', 'build') + '</span>']);
    const missing = C.ROLES.filter((r) => !st.driveTeam[r]);
    if (missing.length) items.push(['The drive team has no ' + missing.map((r) => C.ROLE_NAMES[r].toLowerCase()).join(' or ') + '.', go('Students', 'team')]);
    if (st.kickoff && next) {
      const wk = next.week - st.week, risk = wk <= 2 ? C.inspectionRisk(next.week).p : 0;
      if (risk >= 0.12) items.push(['Inspection risk at the ' + next.name + ' is ' + C.riskWord(risk).toLowerCase() + '.', go('Build', 'build')]);
      else if (C.avgWear() >= 40) items.push(['The robot is ' + C.avgWear() + '% worn. Maintenance would help.', go('Build', 'build')]);
    }
    if (st.morale < 50) items.push(['Morale is low (' + Math.round(st.morale) + '): every hour gets less done. ' + (st.overtime ? 'Overtime is wearing the team down.' : 'A pizza night, an outing or a light week would help.'), go('Morale', 'team')]);
    if (st.team.money < 0) items.push(['The budget is in the red.', go('Budget', 'program')]);
    else if (!st.pitched && st.offers.length) items.push([st.offers.length + ' sponsor prospect' + (st.offers.length === 1 ? '' : 's') + ': one pitch this ' + C.turn() + '.', go('Sponsors', 'program')]);
    if (st.mentors.length < C.mentorSlots() && st.mentorPool.some((m) => st.team.rep >= m.minRep && st.team.money >= m.cost)) items.push(['A mentor slot is open and volunteers are in the market until ' + C.nextMentorMarket().replace(', at the start of next season', '').replace('Kickoff in September', 'kickoff') + '.', go('Mentors', 'mentors')]);
    if (C.inPre()) {
      const o = C.offList().find((x) => !C.offLocked(x.id));
      if (o) items.push(['Sign-up is open for the ' + o.name + ' (' + D.MONTHS[o.month] + ').', go('Offseason events', 'offseason')]);
    }
    if (!items.length) return '<p class="good" style="margin:12px 0 0">Nothing needs your attention. Good to go.</p>';
    return '<div class="todo"><h3>Needs attention</h3>' + items.slice(0, 6).map((x) => '<div class="row spread"><span>' + x[0] + '</span>' + x[1] + '</div>').join('') + '</div>';
  }
  /** Booking a hotel for Worlds, once the team has qualified. */
  function hotelCard() {
    const st = G.state, h = st.hotel;
    if (!h || h.season !== st.season || st.event) return '';
    if (h.booked) return '';
    const weeks = st.week - h.week;
    const rows = Object.keys(D.HOTELS).map((k) => { const x = D.HOTELS[k], why = C.hotelLocked(k);
      return '<tr><td><b>' + x.name + '</b><div class="muted">' + x.desc + (x.driver ? ' Drive team ' + (x.driver > 0 ? '+' : '') + x.driver + ', morale ' + (x.morale > 0 ? '+' : '') + x.morale + ' at Worlds.' : '') + (x.sellsOut && !why ? ' Sells out ' + (x.sellsOut - weeks <= 1 ? 'after this week' : 'in ' + (x.sellsOut - weeks) + ' weeks') + '.' : '') + '</div></td><td class="right">' +
        (why === 'Sold out' ? '<span class="tag s">Sold out</span>' : btn('Book · ' + U.money(C.hotelPrice(k)), 'hotel', k, { off: !!why, title: why, cls: 'small' + (k === 'near' && !why ? ' primary' : '') })) + '</td></tr>'; }).join('');
    return '<div class="card c12 hl"><div class="row spread"><h3>Book the Worlds hotel</h3><span class="muted">' + (weeks ? 'Prices are up ' + Math.round(weeks * D.HOTEL_RISE * 100) + '% since you qualified' : 'Prices go up every week you wait') + '</span></div><div class="scroll"><table>' + rows + '</table></div>' +
      tip('If nothing is booked by Worlds, the team gets the airport hotel at last-minute prices.') + '</div>';
  }
  function hq() {
    const st = G.state, next = C.nextEvent(), goal = D.GOALS[st.goal];
    let up;
    if (st.event) up = '<h2>You are at the ' + st.event.name + '</h2><p class="muted">Matches are waiting.</p>' + btn('Go to event', 'tab', 'event', { cls: 'primary big' });
    else if (next) {
      const wk = next.week - st.week, free = C.hours() - C.used(), mo = D.MONTHS.length - st.month, pend = C.pending();
      up = '<h2>' + (st.kickoff ? 'Next: ' + next.name : (st.month < 2 ? 'Offseason' : 'Preseason') + ' · ' + C.dateLabel()) + '</h2>' +
        '<p>' + (st.kickoff ? next.name + ' in <b>' + wk + '</b> week' + (wk === 1 ? '' : 's') + ' (entry ' + U.money(C.eventFee(next)) + ').' + (wk <= 2 ? ' Inspection risk: <b class="' + { High: 'bad', Medium: 'warn', Low: 'good' }[C.riskWord(C.inspectionRisk(next.week).p)] + '">' + C.riskWord(C.inspectionRisk(next.week).p) + '</b>.' : '')
          : 'Kickoff in <b>' + mo + '</b> month' + (mo === 1 ? '' : 's') + '.<span class="tip"> Each offseason turn is one month; once the game is revealed you plan week by week. Hours on projects and skills carry over from turn to turn until they finish; one-off jobs such as testing, practice and fundraising start each turn at zero.</span>') + '</p>' +
        '<p>Team hours assigned this ' + C.turn() + ': <b>' + C.used() + ' / ' + C.hours() + ' h</b>' + (free ? ' <span class="warn">(' + free + ' h idle)</span>' : '') + '</p>' + hoursBar(false) +
        '<div class="row" style="margin-top:12px">' + btn('Plan the ' + C.turn(), 'tab', 'build') + btn('Advance ' + C.turn() + ' ▶', 'advance', undefined, { cls: 'primary big' }) + '</div>' + attention();
    } else up = '<h2>Season complete</h2><p class="muted">No more events for the team this season.</p>' + btn('Go to season review ▶', 'advance', undefined, { cls: 'primary big' });
    const open = st.inbox.filter((m) => !m.done);
    const decide = open.length ? '<div class="c12 decisions"><h3>Decide before the ' + C.turn() + ' moves on</h3>' + open.map(msgCard).join('') + '</div>' : '';
    return '<div class="grid">' + decide + hotelCard() + '<div class="card c8 hl">' + up + '</div>' +
      '<div class="card c4"><h3>Season goal</h3><p>' + goal.text + '</p><p class="muted">Meet it for a ' + U.money(goal.grant) + ' grant and a reputation boost.<span class="tip"> Goals get harder as your reputation grows.</span></p>' +
      (st.flags[goal.id] ? '<span class="tag a">Achieved</span>' : '') + '</div>' +
      perfCard() +
      '<div class="card c6"><h3>News</h3><ul class="news">' + st.news.map((n) => '<li><span>S' + n.s + ' ' + n.d + '</span>' + e(n.text) + '</li>').join('') + '</ul></div></div>';
  }

  /* ---------- Workshop ---------- */
  function stepper(id) {
    const st = G.state, n = st.alloc[id] || 0, lock = C.locked(id);
    if (lock) return '<span class="muted">' + lock + '</span>';
    return '<span class="step">' + btn('−', 'alloc', id + ':-5', { off: n <= 0, title: 'Remove 5 hours' }) +
      '<input class="hrs" type="number" min="0" step="1" inputmode="numeric" aria-label="Hours" data-c="hours" data-v="' + id + '" value="' + n + '"><span class="muted">h</span>' +
      btn('+', 'alloc', id + ':5', { off: C.used() >= C.hours(), title: 'Add 5 hours' }) + '</span>';
  }
  const ACT_COLORS = { pbot: '#b5835a', maintain: '#6c8ebf', research: '#ffffff', summer: '#e0a458', offbot: '#c86b3c', drive: '#f57e25', intake: '#f0c33d', scorer: '#e5484d', endgame: '#d6409f', software: '#8e6cf0', test: '#3e7bfa', practice: '#2bb8c4', portfolio: '#46c37b', outreach: '#9bd44a', fundraise: '#c9a36b', training: '#9aa5b8' };
  const actName = (id) => (id === 'research' ? 'Skill Development' : id === 'summer' ? 'Summer projects' : id === 'offbot' ? 'Offseason robot' : id === 'pbot' ? 'Practice robot' : (D.sub(id) || D.ACTS.find((a) => a.id === id)).name);
  /** The week's team hours as one stacked bar, a segment per job. */
  function hoursBar(legend) {
    const st = G.state, total = C.hours() || 1, free = C.hours() - C.used();
    const hrs = (id) => (id === 'research' ? C.studyHours() : id === 'summer' ? Object.keys(st.alloc).reduce((a, k) => a + (C.summerOf(k) ? st.alloc[k] : 0), 0) : st.alloc[id] || 0);
    const ids = Object.keys(ACT_COLORS).filter((id) => hrs(id) > 0);
    return '<div class="hbar" role="img" aria-label="Team hours this ' + C.turn() + '">' + ids.map((id) => '<i style="width:' + hrs(id) / total * 100 + '%;background:' + ACT_COLORS[id] + '" title="' + actName(id) + ': ' + hrs(id) + ' h">' + (hrs(id) / total > 0.07 ? hrs(id) + 'h' : '') + '</i>').join('') +
      (free > 0 ? '<i class="free" style="width:' + free / total * 100 + '%" title="Idle: ' + free + ' h">' + (free / total > 0.1 ? free + 'h idle' : '') + '</i>' : '') + '</div>' +
      (legend ? '<div class="hlegend">' + ids.map((id) => '<span><i style="background:' + ACT_COLORS[id] + '"></i>' + actName(id) + ' ' + hrs(id) + ' h</span>').join('') + (free > 0 ? '<span><i class="free"></i>Idle ' + free + ' h</span>' : '') + '</div>' : '');
  }
  const projHours = (id) => { const std = C.baseHours(id), mine = C.levelWork(id); return mine < std ? mine + ' h (standard ' + std + ' h)' : std + ' h project'; };
  function adviceCard() {
    const a = G.Advice && G.Advice.get();
    if (!a) return '';
    const icon = { warn: '⚠️', best: '⭐', good: '✅', idea: '💡' };
    const idle = a.items.filter((x) => x.idle), items = idle.length > 1 ? a.items.filter((x) => !x.idle) : a.items;
    const idleRow = idle.length > 1 ? '<div class="advice k-warn"><span class="ai">⚠️</span><span>' + idle.length + ' projects have no hours this ' + C.turn() + ' and will sit unfinished: ' + idle.map((x) => x.name).join(', ') + '.</span><span class="right">' +
      btn('Fill all · ' + idle.reduce((t, x) => t + x.assign, 0) + ' h', 'allocMany', idle.map((x) => x.sub + ':' + x.assign).join(','), { cls: 'small primary' }) + '</span></div>' : '';
    const rows = idleRow + items.map((x) => {
      let act = '';
      if (x.button) act = btn(x.button[0], x.button[1], x.button[2], { cls: 'small' + (x.kind === 'best' ? ' primary' : '') });
      else if (x.start) act = btn('Start it', 'upgrade', x.sub, { cls: 'small primary' });
      else if (x.assign) act = btn('Add ' + x.assign + ' h', 'alloc', x.sub + ':' + x.assign, { cls: 'small primary' });
      else if (x.act && !C.locked(x.act)) act = btn('Add 10 h', 'alloc', x.act + ':10', { cls: 'small' });
      else if (x.plan) act = btn('Change plan', 'plan', x.plan, { cls: 'small' });
      return '<div class="advice k-' + x.kind + '"><span class="ai">' + icon[x.kind] + '</span><span>' + e(x.text) + '</span><span class="right">' + act + '</span></div>';
    }).join('');
    if (a.pre) return '<div class="card c12"><div class="row spread"><h3>Build lead\'s advice</h3><span class="muted">Offseason · kickoff in ' + a.months + ' month' + (a.months === 1 ? '' : 's') + '</span></div>' + rows + '</div>';
    return '<div class="card c12"><div class="row spread"><h3>Build lead\'s advice</h3><span class="muted">' + (a.ev ? 'Next: ' + e(a.ev.name) + (a.weeks > 0 ? ' in ' + a.weeks + ' week' + (a.weeks === 1 ? '' : 's') : ' this week') + ' · ' : '') + 'about ' + Math.round(a.base) + ' points a match against this field today</span></div>' + rows +
      tip('Estimates come from practice matches against teams like the ones at the next event, so treat them as a guide.') + '</div>';
  }
  /** One-off offseason projects. */
  function summerCard() {
    const st = G.state;
    if (!C.inPre()) return '';
    const done = D.SUMMER.filter((P) => ((st.summer || {})[P.id] || {}).done);
    const rows = D.SUMMER.filter((P) => !done.includes(P)).map((P) => {
      const s = (st.summer || {})[P.id], key = 'sp_' + P.id, n = st.alloc[key] || 0, why = C.summerLocked(P.id);
      let proj;
      if (s && s.done) proj = '<span class="tag a">Done</span>';
      else if (s && s.active) { const eta = n ? Math.ceil((P.hours - s.progress) / (n * C.eff(key))) : 0; proj = bar(s.progress / P.hours * 100) + '<div class="muted">' + Math.floor(s.progress) + ' / ' + P.hours + ' h' + (n ? ' · about ' + eta + ' month' + (eta === 1 ? '' : 's') : ' · no hours assigned') + '</div>'; }
      else proj = btn('Start' + (P.cost ? ' · ' + U.money(P.cost) : ''), 'summer', P.id, { off: !!why, title: why, cls: why ? 'small' : 'small primary' }) + '<div class="muted">' + (why || P.hours + ' h project') + '</div>';
      return '<tr><td><b>' + P.name + '</b><div class="muted">' + P.desc + '</div></td><td class="muted">' + C.fxText(C.summerFx(P)) + '</td><td style="min-width:150px">' + proj + '</td><td class="right">' + (s && s.active ? stepper(key) : '') + '</td></tr>';
    }).join('');
    return '<div class="card c12"><h3><i class="dot" style="background:' + ACT_COLORS.summer + '"></i>Summer projects</h3>' +
      (rows ? '<div class="scroll"><table><tr><th>Project</th><th>When it\'s done</th><th>Progress</th><th class="right">Hours this month</th></tr>' + rows + '</table></div>' : '') +
      (done.length ? '<p class="muted" style="margin:8px 0 0"><span class="tag a">Done</span> ' + done.map((P) => P.name).join(', ') + '</p>' : '') +
      tip('Each project can be done once a summer, and several can run at once. Hours use the efficiency of the kind of work involved. Anything unfinished at kickoff is shelved.') + '</div>';
  }
  /** Summer build: the robot offseason events are played with. */
  function offBotCard() {
    const st = G.state;
    if (!C.inPre()) return '';
    const b = C.offBot(), next = C.offBotNext(), perf = C.offRobotPerf(), why = C.offBotLocked(), n = st.alloc.offbot || 0;
    const game = D.game(C.offGame()).name, fresh = !st.lastRobot;
    let proj;
    if (b.active) {
      const need = C.offBotWork(), eta = n ? Math.ceil((need - b.progress) / (n * C.eff('offbot'))) : 0;
      proj = '<div>Building stage ' + (b.stage + 1) + '</div>' + bar(b.progress / need * 100) + '<div class="muted">' + Math.floor(b.progress) + ' / ' + need + ' h' + (n ? ' · about ' + eta + ' month' + (eta === 1 ? '' : 's') : ' · no hours assigned') + '</div>';
    } else if (!next) proj = '<span class="tag a">Fully built</span>';
    else proj = btn('Start stage ' + next.stage + ' · ' + U.money(next.cost), 'offbot', '', { off: !!why, title: why, cls: why ? '' : 'primary' }) + '<div class="muted">' + (why || next.hours + ' h project') + '</div>';
    const stats = perf ? ['speed', 'intake', 'scorer', 'endgame', 'auto', 'rel'].map((k) => '<span class="tag">' + { speed: 'Speed', intake: 'Intake', scorer: 'Scoring', endgame: 'Endgame', auto: 'Auto', rel: 'Reliability' }[k] + ' ' + perf[k] + '</span>').join(' ') : '<span class="muted">No robot yet: finish stage 1 to enter offseason events.</span>';
    return '<div class="card c12"><h3><i class="dot" style="background:' + ACT_COLORS.offbot + '"></i>Offseason robot · ' + game + '</h3><div class="scroll"><table><tr><td style="width:40%"><div class="muted">' +
      (fresh ? 'Build a robot for an older game, ' + game + ', so the team can play in summer events.' : 'Rebuild last season\'s robot for summer events: each stage adds speed, scoring and reliability.') +
      '</div><div style="margin-top:6px">' + stats + '</div><div class="muted" style="margin-top:4px">Stage ' + b.stage + ' / ' + D.OFFBOT.stages + '</div></td><td style="min-width:170px">' + proj + '</td><td class="right">' + stepper('offbot') + '</td></tr></table></div>' +
      tip('Uses mechanical efficiency and the build equipment bonuses (3D printer, CNC router, lathe). It is only for offseason events: work stops at kickoff and an unfinished stage is lost.') + '</div>';
  }
  /** A line naming parts the shop is out of that an upgrade would buy from the second vendor. */
  function altNote(subId) {
    const out = C.soldOut(subId);
    if (!out.length) return '';
    const m = C.missing(subId), extra = out.reduce((a, id) => a + (m[id] - C.stock(id)) * (C.altPrice(id) - C.partPrice(id)), 0);
    return '<div class="warn">Sold out at the shop: ' + out.map((id) => D.part(id).name).join(', ') + '. Starting now buys it from ' + D.ALT_VENDOR.name + ' (+' + U.money(extra) + '), or wait a week for the shelves to refill.</div>';
  }
  function wearTag(id) {
    const w = C.wear(id), loss = C.wearStatLoss(id);
    return '<div class="' + (w >= D.WEAR.statFrom ? 'warn' : 'muted') + '" title="Matches and driving wear the robot out. Maintenance fixes it.">Wear ' + w + '%' + (loss ? ' · −' + loss + ' ' + D.sub(id).stat : '') + '</div>';
  }
  function build() {
    const st = G.state;
    const effRow = [['mech', 'Mechanical', 'drive'], ['soft', 'Software', 'software'], ['drive', 'Driving', 'practice'], ['biz', 'Business', 'outreach']].map((x) => '<span class="tag">' + x[1] + ' ×' + C.eff(x[2]).toFixed(2) + '</span>').join(' ');
    // Before kickoff only the drivetrain can be built; the rest are folded into one line.
    const shown = st.kickoff ? D.SUBS : D.SUBS.filter((s) => s.id === 'drive' || st.robot.subs[s.id].level || st.robot.subs[s.id].active);
    const waiting = D.SUBS.filter((s) => !shown.includes(s));
    const subs = shown.map((s) => {
      const r = st.robot.subs[s.id], c = C.concept(s.id), n = st.alloc[s.id] || 0;
      let proj;
      if (r.active) {
        const need = C.levelWork(s.id), eta = n ? Math.max(1, Math.ceil((need - r.progress) / (n * C.eff(s.id)))) : 0;
        proj = '<div>Building level ' + (r.level + 1) + (r.slip ? ' <span class="tag s" title="Setbacks add rework hours to this level">Setback +' + r.slip + ' h</span>' : '') + '</div>' + bar(r.progress / need * 100) + '<div class="muted">' + Math.floor(r.progress) + ' / ' + need + ' h' + (n ? ' · about ' + eta + ' ' + (C.inPre() ? 'mo' : 'wk') : ' · no hours assigned') + '</div>' +
          '<div class="effort">' + seg('effort', s.id + ':' + (r.effort || 'std'), Object.keys(D.EFFORT).map((k) => [s.id + ':' + k, D.EFFORT[k].name])) + '</div><div class="muted">Setback risk ' + Math.round(C.slipChance(s.id) * 100) + '% a ' + C.turn() + '</div>';
      } else {
        const why = C.canUpgrade(s.id);
        const need = C.recipe(s.id), short = C.missing(s.id), cost = C.levelCost(s.id);
        proj = why === 'Maxed out' ? '<span class="tag a">Maxed out</span>' : btn('Start level ' + (r.level + 1) + ' · ' + (cost ? 'buy parts ' + U.money(cost) : 'parts in stock'), 'upgrade', s.id, { off: !!why, title: why, cls: why ? '' : 'primary' }) +
          '<div class="muted">' + (why && why !== 'In progress' ? why : projHours(s.id)) + '</div>' + altNote(s.id) +
          '<div class="muted">Needs ' + Object.keys(need).map((id) => '<span class="' + (short[id] ? 'warn' : '') + '">' + need[id] + '× ' + D.part(id).name + '</span>').join(', ') + '</div>';
      }
      return '<tr><td><b><i class="dot" style="background:' + ACT_COLORS[s.id] + '"></i>' + s.name + '</b><div class="muted">' + s.stat + ' ' + C.stat(s.id) + '</div></td>' +
        '<td><select data-c="concept" data-v="' + s.id + '">' + s.concepts.map((x) => { const lock = C.conceptLocked(x.id); return '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + (lock ? ' disabled' : '') + '>' + C.conceptName(s.id, x) + (lock ? ' (needs ' + lock + ')' : ' (max ' + (x.base + x.per * x.max) + ')') + '</option>'; }).join('') + '</select><div class="muted">' + c.desc + '</div></td>' +
        '<td>' + pips(r.level, c.max) + '<div class="muted">Level ' + r.level + ' / ' + c.max + '</div>' + (r.level ? wearTag(s.id) : '') + '</td><td style="min-width:170px">' + proj + '</td><td class="right">' + stepper(s.id) + '</td></tr>';
    }).join('') + (waiting.length ? '<tr><td colspan="5" class="muted">' + waiting.map((s) => s.name).join(', ') + ' open at kickoff, once the game is revealed. Their design concepts can be picked then too.</td></tr>' : '');
    const acts = D.ACTS.map((a) => {
      const per = C.eff(a.id) * 10;
      const fx = a.id === 'training' ? 'about 3 skill gains' : a.id === 'maintain' ? '−' + Math.round(per * C.RATE.maintain / Math.max(1, D.SUBS.filter((x) => G.state.robot.subs[x.id].level > 0).length)) + '% average wear' : a.id === 'fundraise' ? 'half rate beyond ' + C.fundCap() + ' h; +' + U.money(C.fundPerHour() * 10) : '+' + (per * C.RATE[a.id]).toFixed(1) + ' ' + { test: 'reliability', practice: 'practice', portfolio: 'portfolio', outreach: 'outreach' }[a.id];
      return '<tr><td><b><i class="dot" style="background:' + ACT_COLORS[a.id] + '"></i>' + a.name + '</b><div class="muted">' + a.desc + '</div></td><td class="muted">' + fx + ' per 10 h' + '</td><td class="right">' + stepper(a.id) + '</td></tr>';
    }).join('');
    // Skills being studied get their hours here too; the full tree is on the Skills tab.
    const studying = D.SKILLS.filter((k) => !C.maxed(k.id) && !C.skillLocked(k.id) && (st.alloc[C.skillKey(k.id)] || (C.tree().progress[k.id] || 0) > 0)).slice(0, 4);
    const studyRow = '<tr><td><b><i class="dot" style="background:' + ACT_COLORS.research + '"></i>Skill Development</b><div class="muted">' + (studying.length ? 'Skills in progress below. Pick new ones from the skill tree.' : 'Study toward the team skill tree.') + '</div></td><td class="muted">' + C.studyHours() + ' h assigned</td><td class="right">' + btn('Skill tree', 'tab', 'skills', { cls: 'small' }) + '</td></tr>' +
      studying.map((k) => { const key = C.skillKey(k.id), need = C.skillHours(k.id), prog = C.tree().progress[k.id] || 0;
        return '<tr class="sub"><td><span class="muted">↳</span> ' + k.name + (k.max > 1 ? ' <span class="muted">level ' + (C.lvl(k.id) + 1) + '</span>' : '') + '</td><td class="muted">' + Math.floor(prog) + ' / ' + need + ' h' + bar(prog / need * 100) + '</td><td class="right">' + stepper(key) + '</td></tr>'; }).join('');
    return '<div class="grid"><div class="card c12"><div class="row spread"><div><h2>This ' + C.turn() + '\'s plan</h2><span class="muted">Team hours assigned: </span><b>' + C.used() + ' / ' + C.hours() + ' h</b>' + (C.oaHours() ? ' <span class="muted">(after ' + C.oaHours() + ' h of Open Alliance posts)</span>' : '') + '</div>' +
      (C.hours() - C.used() > 0 ? btn('Fill ' + (C.hours() - C.used()) + ' idle h', 'fillIdle', undefined, { cls: 'small primary', title: 'First whatever lets projects in progress finish, then maintenance, testing, practice and the portfolio as needed, then fundraising and student training' }) : '') +
      (C.inPre() ? '<span class="tag">Offseason month: ' + D.HOURS.perStudentMonth + ' h per student + ' + D.HOURS.monthBase + '</span>' : '<div class="row"><span class="muted" title="Overtime: +18 h, −5 morale a week. Light week: −' + D.LIGHT_WEEK.hours + ' h, +' + D.LIGHT_WEEK.morale + ' morale a week.">Pace</span>' + seg('workPace', st.overtime ? 'over' : st.light ? 'light' : 'normal', [['light', 'Light week'], ['normal', 'Normal'], ['over', 'Overtime']]) + '<span class="muted">' + (st.overtime ? '+18 h, −5 morale' : st.light ? '−' + D.LIGHT_WEEK.hours + ' h, +' + D.LIGHT_WEEK.morale + ' morale' : '') + '</span></div>') + '</div>' + hoursBar(true) +
      '<p class="muted" style="margin-top:10px"><span class="tip">Type hours into any job, or use − and + for steps of 5. Projects and skills keep their hours until they finish; other jobs reset each turn. Efficiency is how much standard work one of your hours gets done. </span>Efficiency: ' + effRow + '</p></div>' +
      adviceCard() + starterCard() + offBotCard() + summerCard() + pbotCard() +
      '<div class="card c12"><div class="row spread"><h3>Robot' + (st.kickoff ? ' · ' + D.game(st.game).name : '') + '</h3><div class="row"><span class="muted" title="' + Object.keys(D.EFFORT).map((k) => D.EFFORT[k].name + ': ' + D.EFFORT[k].desc).join('. ') + '.">New projects</span>' + seg('buildStyle', st.buildStyle || 'std', Object.keys(D.EFFORT).map((k) => [k, D.EFFORT[k].name])) + '</div></div><div class="scroll"><table><tr><th>Subsystem</th><th>Design concept</th><th>Level</th><th>Project</th><th class="right">Hours this ' + C.turn() + '</th></tr>' + subs + '</table></div>' +
      tip('Rush builds take 30% fewer hours but hit reliability harder, add wear and slip more often; Thorough builds take 35% more hours, barely touch reliability, slip less and add +1 to the stat. Projects can run into setbacks that add rework: experience with the concept, mechanical skill, mentors and CAD make them rarer. The drivetrain can be started in the offseason, before the game is known; everything else waits for kickoff. Advanced concepts need a skill from the Skills page first. Changing a concept halves that subsystem\'s level. Experience with a concept carries into future seasons and makes it quicker to build.') + '</div>' +
      '<div class="card c8"><h3>Other work</h3><div class="scroll"><table>' + acts + studyRow + '</table></div></div>' +
      '<div class="card c4"><h3>Readiness</h3>' + stat('Reliability', st.robot.rel, relCls(st.robot.rel)) + stat('Wear', C.avgWear(), C.avgWear() >= 50 ? 'r' : C.avgWear() >= 25 ? 'w' : 'g') + stat('Practice', st.practice, 'b') + stat('Portfolio', st.awards.portfolio, 'g') + stat('Outreach', st.awards.outreach, 'g') +
      (C.wearRelLoss() ? '<p class="warn" style="margin:8px 0 0">Wear is costing ' + C.wearRelLoss() + ' reliability at events.</p>' : '') + tip('Every match and hour of driving wears the robot; Maintenance rebuilds it and an upgrade replaces half the wear on that subsystem. Unreliable robots jam, brown out or drop off the field entirely. Judges read the portfolio and outreach record for awards.') + '</div></div>';
  }

  /** A second copy of this season's robot, for drivers and testing. */
  function pbotCard() {
    const st = G.state;
    if (!st.kickoff) return '';
    const b = C.pbot(), why = C.pbotLocked(), n = st.alloc.pbot || 0;
    let proj;
    if (b.built) proj = '<span class="tag a">Built</span> <span class="muted">+' + Math.round(D.PBOT.practice * 100) + '% driver practice, +' + Math.round(D.PBOT.test * 100) + '% testing, and practice no longer wears the competition robot.</span>';
    else if (b.active) { const need = C.pbotWork(), eta = n ? Math.ceil((need - b.progress) / (n * C.eff('pbot'))) : 0; proj = bar(b.progress / need * 100) + '<div class="muted">' + Math.floor(b.progress) + ' / ' + need + ' h' + (n ? ' · about ' + eta + ' wk' : ' · no hours assigned') + '</div>'; }
    else proj = btn('Build it · ' + U.money(C.pbotCost()), 'pbot', '', { off: !!why, title: why, cls: why ? '' : 'primary' }) + '<div class="muted">' + (why || C.pbotWork() + ' h project') + '</div>';
    return '<div class="card c12"><h3><i class="dot" style="background:' + ACT_COLORS.pbot + '"></i>Practice robot</h3><div class="scroll"><table><tr><td style="width:40%" class="muted">A second copy of this season\'s robot. Drivers practise on it and testing runs on it, so the competition robot stays fresh for events. It costs half the parts on the robot so far, and it is stripped for parts at the end of the season.</td><td style="min-width:170px">' + proj + '</td><td class="right">' + (b.active ? stepper('pbot') : '') + '</td></tr></table></div></div>';
  }
  /** This season's starter bot kit, while there are unbuilt subsystems for it to fill in. */
  function starterCard() {
    const st = G.state;
    if (!st.kickoff || st.starterBot === st.season || !C.starterSubs().length) return '';
    const why = C.starterLocked(), subs = C.starterSubs();
    return '<div class="card c12"><div class="row spread"><div><h3>Starter bot</h3><p style="margin:0">The vendors\' reference robot for ' + D.game(st.game).name + ': a build guide and every part in one box. It gives ' +
      subs.map((id) => D.sub(id).name).join(', ') + ' a working level 1 this week, built as ' +
      subs.map((id) => { const want = D.STARTER.concepts[id]; return C.conceptName(id, C.conceptLocked(want) ? C.concept(id) : D.concept(id, want)); }).join(', ') + '.</p><p class="muted" style="margin:4px 0 0">' + U.money(D.STARTER.cost) + ' · ' + D.STARTER.hours + ' h of assembly from this week\'s hours · proven parts, so no reliability hit</p></div>' +
      btn('Build the starter bot', 'starter', undefined, { off: !!why, title: why, cls: why ? '' : 'primary' }) + '</div>' + (why ? '<p class="muted" style="margin:6px 0 0">' + why + '.</p>' : '') +
      tip('A starter bot gets a rookie team driving in week one. Its simple concepts top out early, so most teams upgrade or replace it as the season goes on.') + '</div>';
  }
  /** The Open Alliance: build in public, learn from everyone else who does. */
  function oaCard() {
    const st = G.state, O = D.OPEN_ALLIANCE;
    return '<div class="card c12"><div class="row spread"><h3>Open Alliance</h3>' + (st.openAlliance ? '<span class="tag a">Member</span>' : '') + '</div>' +
      '<p>Open Alliance teams post their build in public all season: CAD, code, what worked and what didn\'t. Members learn from each other\'s threads.</p>' +
      '<p class="muted">Costs ' + O.hoursWeek + ' h a week (' + O.hoursMonth + ' a month in the offseason) for the write-ups. Gives every subsystem −' + Math.round(O.work * 100) + '% work, plus reputation and outreach each turn. Leaving costs ' + O.leaveRep + ' reputation.</p>' +
      (st.openAlliance ? btn('Leave the Open Alliance', 'leaveOA', undefined, { cls: 'small' }) : btn('Join the Open Alliance', 'joinOA', undefined, { cls: 'primary' })) + '</div>';
  }

  /* ---------- Skills ---------- */
  function skills() {
    const t = C.tree(), study = C.studyHours(), free = C.hours() - C.used();
    const learned = D.SKILLS.filter((k) => C.has(k.id)).length;
    const levels = D.SKILLS.reduce((a, k) => a + C.lvl(k.id), 0), maxLevels = D.SKILLS.reduce((a, k) => a + k.max, 0);
    const cols = Object.keys(D.BRANCHES).map((b) => '<div class="branch"><h3>' + D.BRANCHES[b] + ' <span class="tag">×' + C.eff(C.skillKey(D.SKILLS.find((k) => k.branch === b).id)).toFixed(2) + '</span></h3>' + D.SKILLS.filter((k) => k.branch === b).map((k) => {
      const key = C.skillKey(k.id), lv = C.lvl(k.id), done = C.maxed(k.id), lock = C.skillLocked(k.id), prog = t.progress[k.id] || 0, n = G.state.alloc[key] || 0, need = C.skillHours(k.id);
      const eta = n ? Math.ceil((need - prog) / (n * C.eff(key))) : 0;
      if (lock && !lv) return '<div class="node lock compact' + (k.req ? ' child' : '') + '" title="' + e(k.desc) + '"><b>' + k.name + '</b><span class="tag">' + lock + '</span></div>';
      const lvTxt = k.max > 1 ? '<div class="row spread" style="margin-top:4px"><span class="muted">Level ' + lv + ' / ' + k.max + (lv ? ' · effect ×' + C.power(k.id) : '') + '</span>' + pips(lv, k.max) + '</div>' : '';
      return '<div class="node ' + (done ? 'done' : n ? 'cur' : lock ? 'lock' : lv ? 'part' : '') + (k.req ? ' child' : '') + '"><b>' + k.name + '</b><div class="muted">' + k.desc + '</div>' + lvTxt +
        (done ? '<span class="tag a">' + (k.max > 1 ? 'Mastered' : 'Learned') + '</span>'
          : '<div class="muted" style="margin-top:6px">' + (lv ? 'Level ' + (lv + 1) + ': ' : '') + Math.floor(prog) + ' / ' + need + ' h' + (n ? ' · about ' + eta + ' ' + C.turn() + (eta === 1 ? '' : 's') : '') + '</div>' + bar(prog / need * 100) +
            '<div style="margin-top:8px">' + (lock ? '<span class="tag">' + lock + '</span>' : stepper(key)) + '</div>') + '</div>';
    }).join('') + '</div>').join('');
    return '<div class="grid"><div class="card c12"><div class="row spread"><div><h2>Skill development</h2><span class="muted">' + learned + ' of ' + D.SKILLS.length + ' skills learned, ' + levels + ' of ' + maxLevels + ' levels. Give hours to any skill that is open, as many at once as you like, in or out of season.</span></div>' +
      '<div class="right"><b>' + study + ' h</b> on skills this ' + C.turn() + '<div class="muted">' + free + ' h unassigned</div></div></div>' + hoursBar(false) +
      (G.state.kickoff ? '<p style="margin-top:10px">' + (C.launcherGame() ? '<span class="tag a">Launcher game</span> This season\'s scorer is a launcher, so Shooter skills pay off in full.' : '<span class="tag">Not a launcher game</span> Shooter skills do little this season (Flywheel Tuning still gives +1 Scoring).') + '</p>' : '') +
      tip('Each skill has a standard number of hours. Shooter skills are studied with your students\' mechanical skill and Electrical with their software skill. The multiplier beside each branch is your efficiency there: how much of that one of your hours gets done. Most skills have three levels: level 2 makes the effect ×1.5 and level 3 doubles it, but each level takes more hours. Skills that unlock a design concept have one level. When seniors graduate they can take know-how with them: a skill may slip a level, more likely in branches where the seniors were strongest. Mentors in that branch and a strong engineering portfolio protect it.') + '</div>' +
      '<div class="card c12"><div class="tree">' + cols + '</div></div></div>';
  }

  /* ---------- Program section: tiers, B team, FLL teams, alumni ---------- */
  function tierCard(w) {
    const st = G.state, t = C.tier(), P = C.tierInfo(), next = D.PROGRAM[t + 1], needs = next ? C.tierNeeds(t + 1) : [];
    const ladder = D.PROGRAM.map((x, i) => '<span class="tag ' + (i === t ? 'a' : '') + '"' + (i > t ? ' style="opacity:.55"' : '') + '>' + x.name + '</span>').join(' → ');
    return '<div class="card ' + (w || 'c6') + '"><h3>Program</h3><p>' + ladder + '</p><p><b>' + P.name + '.</b> ' + P.desc + '</p>' +
      '<table><tr><td>School funding</td><td class="right num">' + (P.funding ? U.money(P.funding) + ' a season' : 'none') + '</td></tr><tr><td>Roster limit</td><td class="right num">' + P.roster + ' students</td></tr></table>' +
      (next ? '<p class="muted" style="margin-top:8px">Next: <b>' + next.name + '</b> (' + U.money(next.funding) + ' a season, ' + next.roster + ' students). ' + (needs.length ? 'Still needs ' + needs.join(', ') + '.' : 'Ready: it moves up at the end of this season.') + '</p>' : '<p class="muted" style="margin-top:8px">The program is at the top tier.</p>') +
      (!st.bteam && t < D.BTEAM.minTier ? '<p class="muted">A B team opens up at ' + D.PROGRAM[D.BTEAM.minTier].name + '.</p>' : '') + '</div>';
  }
  /** The B team card, once the program is big enough to run one. */
  function bteamCard() {
    const st = G.state, b = st.bteam, why = C.bteamLocked();
    if (!b && C.tier() < D.BTEAM.minTier) return '';
    const last = b && b.history.length ? b.history[b.history.length - 1] : null;
    const bt = b ? '<table><tr><td><b>' + b.number + ' ' + e(b.name) + '</b><div class="muted">Since season ' + b.since + ' · strength ' + C.bteamRating() + (last ? ' · last qualifier: rank ' + last.rank + ', ' + last.result.toLowerCase() : ' · plays the Autumn Qualifier') + '</div></td><td class="right">' + btn('Fold', 'closeBteam', '', { cls: 'small' }) + '</td></tr></table>'
      : '<div class="row spread"><span class="muted">No B team.</span>' + btn('Start a B team · ' + U.money(D.BTEAM.start), 'bteam', '', { off: !!why, title: why, cls: why ? 'small' : 'small primary' }) + '</div>' + (why && why !== 'Not enough money' ? '<p class="muted">' + why + '.</p>' : '');
    return '<div class="card c6"><h3>B team</h3>' + bt +
      tip('A second FTC team for newer students. It costs ' + U.money(D.BTEAM.start) + ' to start and ' + U.money(D.BTEAM.renew) + ' a season, and your students coach it (' + D.BTEAM.hoursWeek + ' h a week, ' + D.BTEAM.hoursMonth + ' a month in the offseason). It plays the Autumn Qualifier on its own, and each season it sends up to ' + D.BTEAM.promote + ' trained students to the main team.') + '</div>';
  }
  function alumniCard() {
    const al = C.alumni();
    if (!al.length) return '';
    const recent = al.slice().reverse().slice(0, 10), SK = { mech: 'Mechanical', soft: 'Software', drive: 'Driving', biz: 'Business' };
    const rows = recent.map((a) => '<tr><td><b>' + e(a.name) + '</b><div class="muted">Class of ' + a.year + ' · ' + SK[a.best] + (a.drove ? ' · drive team' : '') + '</div></td><td class="right muted">' + C.alumStatus(a) + '</td></tr>').join('');
    return '<div class="card c12"><h3>Alumni network (' + al.length + ')</h3><table>' + rows + '</table>' + (al.length > 10 ? '<p class="muted">and ' + (al.length - 10) + ' more.</p>' : '') +
      tip('Graduates stay part of the program\'s story. A few years out they may come back to mentor at a discount, volunteer as judges, start companies that sponsor you, run fund drives, or coach rival teams.') + '</div>';
  }
  /* ---------- FLL feeder teams ---------- */
  function fllCard() {
    const st = G.state, fll = st.fll || [], why = C.fllLocked();
    const rows = fll.map((t, i) => '<tr><td><b>' + e(t.name) + '</b><div class="muted">FIRST LEGO League · since season ' + t.since + '</div></td><td class="right">' + btn('Fold', 'closeFll', i, { cls: 'small' }) + '</td></tr>').join('');
    return '<div class="card c12"><div class="row spread"><h3>FLL feeder teams (' + fll.length + ' / ' + D.FLL.max + ')</h3>' + btn('Start an FLL team · ' + U.money(D.FLL.start), 'fll', '', { off: !!why, title: why, cls: why ? 'small' : 'small primary' }) + '</div>' +
      (rows ? '<table>' + rows + '</table>' : '<p class="muted">No FLL teams yet.</p>') +
      (fll.length ? '<p class="muted" style="margin:8px 0 0"><b>Coaching this ' + C.turn() + ': ' + C.fllHours() + ' h.</b></p>' : '') +
      tip('Your students coach FIRST LEGO League teams for younger kids. Each team costs ' + U.money(D.FLL.start) + ' to start (kits and registration) and ' + U.money(D.FLL.renew) + ' to renew each season, and takes ' + D.FLL.hoursWeek + ' team hours a week (' + D.FLL.hoursMonth + ' a month in the offseason). In return it adds outreach every turn (+' + D.FLL.outreachWeek + ' a week, +' + D.FLL.outreachMonth + ' a month) and a little reputation, and once a team has run a full season its kids start joining yours as freshmen who already know their way around a robot.') + '</div>';
  }

  /* ---------- Team ---------- */
  function team(part) {
    const st = G.state, dt = st.driveTeam;
    const rows = st.students.slice().sort((a, b) => b.grade - a.grade).map((s) =>
      '<tr><td><b>' + e(s.name) + '</b></td><td>Grade ' + s.grade + (s.grade === 12 ? ' <span class="tag">senior</span>' : '') + '</td>' +
      ['mech', 'soft', 'drive', 'biz'].map((k) => '<td><span class="num">' + Math.round(s[k]) + '</span>' + bar(s[k]) + '</td>').join('') +
      '<td class="right"><select data-c="role" data-v="' + s.id + '"><option value="">-</option>' + C.ROLES.map((r) => '<option value="' + r + '"' + (dt[r] === s.id ? ' selected' : '') + '>' + C.ROLE_NAMES[r] + '</option>').join('') + '</select></td></tr>').join('');
    const mentors = st.mentors.map((m, i) => '<tr><td><b>' + e(m.name) + '</b><div class="muted">' + D.MENTOR_AREAS[m.area] + (m.bg ? ' · ' + e(m.bg) : '') + '</div></td><td>' + pips(m.skill, 5) + '</td><td class="muted">+' + m.skill * 6 + '%<div>' + U.money(m.cost || 0) + ' / season</div></td><td class="right">' + (st.compass === m.name ? '<span class="tag a">Compass nominee</span> ' : btn('Nominate for Compass', 'nominate', i, { cls: 'small' }) + ' ') +
      (C.isCoach(m) ? '<span class="tag a">Drive coach</span> ' + btn('Hand back to a student', 'clearCoach', undefined, { cls: 'small', off: C.coachLocked(), title: C.coachLocked() ? 'The drive team is set for this event' : '' }) + ' '
        : btn('Make drive coach (' + C.mentorCoachSkill(m) + ')', 'coachMentor', i, { cls: 'small', off: C.coachLocked(), title: C.coachLocked() ? 'The drive team is set for this event' : '' }) + ' ') +
      btn('Part ways', 'dismiss', i, { cls: 'small' }) + '</td></tr>').join('');
    const full = st.mentors.length >= C.mentorSlots();
    const pool = st.mentorPool.map((m, i) => {
      const why = full ? 'No free mentor slot' : st.team.rep < m.minRep ? 'Needs reputation ' + m.minRep : st.team.money < m.cost ? 'Not enough money' : '';
      return '<tr><td><b>' + e(m.name) + '</b><div class="muted">' + D.MENTOR_AREAS[m.area] + (m.bg ? ' · ' + e(m.bg) : '') + '</div></td><td>' + pips(m.skill, 5) + '</td><td class="right">' + btn('Bring on · ' + U.money(m.cost), 'hireMentor', i, { off: !!why, cls: 'small' }) + (why ? '<div class="muted">' + why + '</div>' : '') + '</td></tr>';
    }).join('');
    const m = Math.round(st.morale);
    const boosts = D.MORALE_ACTS.map((a) => { const why = C.moraleLocked(a.id);
      return '<tr><td><b>' + a.name + '</b><div class="muted">' + a.desc + '</div></td><td class="num">+' + a.morale + (a.rep ? '<div class="muted">rep +' + a.rep + '</div>' : '') + '</td><td class="right">' + btn(U.money(C.moraleCost(a)), 'morale', a.id, { off: !!why, cls: 'small' }) + (why ? '<div class="muted">' + why + '</div>' : '') + '</td></tr>'; }).join('');
    const moraleCard = '<div class="card c12" style="margin-bottom:14px"><div class="row spread"><h3>Team morale: <span class="' + (m >= 80 ? 'good' : m < 50 ? 'warn' : '') + '">' + m + '</span> / 100</h3><span class="muted">Work efficiency ×' + C.moraleEff().toFixed(2) + '</span></div>' + bar(m) +
      '<div class="scroll"><table style="margin-top:8px"><tr><th>Boost</th><th>Morale</th><th class="right">Cost</th></tr>' + boosts + '</table></div>' +
      (C.inPre() ? '' : '<p class="muted" style="margin:6px 0 0">Pace this week: <b>' + (st.overtime ? 'Overtime' : st.light ? 'Light week' : 'Normal') + '</b>. Change it on the Build page: a light week gives up ' + D.LIGHT_WEEK.hours + ' h for +' + D.LIGHT_WEEK.morale + ' morale.</p>') +
      tip('Morale scales how much every hour gets done (×0.70 at 0, ×1.00 at 100). Below 75 it drifts back up slowly on its own. Wins and awards raise it; losses and overtime lower it. High morale keeps alumni around and makes a Compass nomination for you more likely.') + '</div>';
    const studentCards = '<div class="grid">' + moraleCard + '<div class="card c12"><h3>Students (' + st.students.length + ') · drive team rating ' + C.driverSkill() + '</h3><div class="scroll"><table><tr><th>Name</th><th>Year</th><th>Mechanical</th><th>Software</th><th>Driving</th><th>Business</th><th class="right">Drive team</th></tr>' + rows + '</table></div>' +
      (C.coachMentor() ? '<p style="margin:8px 0 0"><b>Drive coach: ' + e(C.coachMentor().name) + ' (mentor, rating ' + C.mentorCoachSkill(C.coachMentor()) + ').</b></p>' : '') +
      tip('The drive team is a driver, operator, drive coach and human player. The drive coach can be an adult mentor instead of a student (use "Make drive coach" on the Mentors tab): a Drive Coach mentor is the best choice, and the student it frees joins the event crew. The six best students in a skill set the pace for that kind of work. Seniors graduate at the end of the season; outreach and reputation bring in recruits.') + '</div>' +
      '</div>';
    const mentorCards = '<div class="grid"><div class="card c6"><h3>Mentors (' + st.mentors.length + ' / ' + C.mentorSlots() + ')</h3>' + (mentors ? '<table>' + mentors + '</table>' : '<p class="muted">No mentors yet. Volunteers speed up work in their area.</p>') + tip('Mentors volunteer their time, but the team covers their travel, training and screening each season, billed when they join and again every offseason. Nominate one for the Compass Award, judged at tournaments on their skill and your outreach record.') + '</div>' +
      '<div class="card c6"><div class="row spread"><h3>Mentors available</h3><span class="tag">Next market: ' + C.nextMentorMarket() + '</span></div>' + (pool ? '<table>' + pool + '</table>' : '<p class="muted">Nobody else is available until the next market.</p>') +
      tip('The mentor market opens twice a year: in May, as the season starts, and at kickoff in September. Anyone you have not brought on by then moves on and a new group volunteers.') + '</div></div>';
    return part === 'mentors' ? mentorCards : studentCards;
  }

  /* ---------- Program: money, sponsors and the long game ---------- */
  function program() {
    const st = G.state;
    const offers = st.offers.map((o, i) => '<tr><td><b>' + e(o.name) + '</b>' + (o.alum ? '<div class="muted">Founded by your alum ' + e(o.alum) + '</div>' : '') + '</td><td class="num">' + U.money(o.amount) + '</td><td class="num">' + Math.round(C.pitchChance(o) * 100) + '%</td><td class="right">' + btn('Pitch', 'pitch', i, { off: st.pitched, cls: 'small primary' }) + '</td></tr>').join('');
    return '<div class="grid"><div class="card c4"><h3>Budget this season</h3><table><tr><td>Budget</td><td class="right num"><b>' + U.money(st.team.money) + '</b></td></tr><tr><td>Income</td><td class="right num good">' + U.money(st.ledger.income) + '</td></tr><tr><td>Spent</td><td class="right num bad">' + U.money(st.ledger.spent) + '</td></tr><tr><td>Reputation</td><td class="right num"><b>' + Math.round(st.team.rep) + '</b>' + (C.repFade() ? ' <span class="muted" title="Each summer reputation fades by ' + Math.round(D.REP.fade * 100) + '% of whatever is above ' + D.REP.floor + '.">(−' + C.repFade() + ' next summer)</span>' : '') + '</td></tr></table>' +
      '<h3 style="margin-top:14px">Current sponsors</h3>' + (st.sponsors.length ? '<table>' + st.sponsors.map((s) => '<tr><td>' + e(s.name) + '</td><td class="right num">' + U.money(s.amount) + '</td></tr>').join('') + '</table>' : '<p class="muted">None yet.</p>') +
      tip('Sponsors pay once per season. Most renew if you keep your reputation up and meet your goal.') + '</div>' +
      '<div class="card c8"><h3>Sponsor prospects</h3>' + (offers ? '<div class="scroll"><table><tr><th>Company</th><th>Offer</th><th>Chance</th><th></th></tr>' + offers + '</table></div>' : '<p class="muted">No prospects left this season. New companies get in touch at the start of next season.</p>') +
      (offers ? '<p class="muted" style="margin-top:8px">One pitch per ' + C.turn() + (st.pitched ? ' (done for this ' + C.turn() + ')' : '') + '.<span class="tip"> A failed pitch closes that door until next season. Reputation and business skills improve your odds.</span></p>' : '') + '</div>' +
      '</div>';
  }
  /** Program growth: tier, B team and FLL feeder teams. */
  function growth() {
    const b = bteamCard();
    return '<div class="grid">' + tierCard(b ? 'c6' : 'c12') + b + fllCard() + '</div>';
  }
  function alumniPage() {
    return '<div class="grid">' + (alumniCard() || '<div class="card c12"><h3>Alumni network</h3><p class="muted">Your first seniors join the alumni network when they graduate.</p>' +
      tip('Graduates stay part of the program\'s story. A few years out they may come back to mentor at a discount, volunteer as judges, start companies that sponsor you, run fund drives, or coach rival teams.') + '</div>') + '</div>';
  }

  /* ---------- Parts & Shop: what the team has, what it needs and what it can buy ---------- */
  function shop() {
    const st = G.state, need = C.shortfall(), planned = C.plannedParts();
    const rows = D.PARTS.map((p) => {
      const price = C.partPrice(p.id), left = C.stock(p.id), have = st.inventory[p.id] || 0, want = planned[p.id] || 0;
      return '<tr><td><b>' + p.name + '</b>' + (p.desc ? '<div class="muted">' + p.desc + '</div>' : '') + '</td>' +
        '<td class="num right"><b>' + have + '</b></td><td class="num right ' + (want > have ? 'warn' : '') + '">' + want + '</td><td class="num right muted">' + (st.robot.used[p.id] || 0) + '</td>' +
        '<td class="num right">' + U.money(price) + (left ? '' : '<div class="muted">' + U.money(C.altPrice(p.id)) + ' elsewhere</div>') + '</td><td class="num right">' + (left ? left : '<span class="tag s">Sold out</span>') + '</td>' +
        '<td class="right"><span class="seg">' + [1, 5, 10].map((n) => { const cost = C.partCost(p.id, n); return btn('+' + n, 'part', p.id + ':' + n, { off: st.team.money < cost, title: 'Buy ' + n + ' for ' + U.money(cost) + (left < n ? ' (' + (n - left) + ' from ' + D.ALT_VENDOR.name + ')' : '') }); }).join('') + '</span></td></tr>';
    }).join('');
    const short = Object.keys(need), cost = C.shortfallCost(), value = D.PARTS.reduce((a, p) => a + (st.inventory[p.id] || 0) * p.price, 0);
    const buyAll = short.length ? '<div class="row spread" style="margin-top:10px"><span class="muted">The next upgrades are short of ' + short.map((id) => need[id] + '× ' + D.part(id).name).join(', ') + '.</span>' +
        btn('Buy what\'s missing · ' + U.money(cost), 'buyShort', '', { off: st.team.money < cost, cls: 'small primary', title: st.team.money < cost ? 'Not enough money' : '' }) + '</div>'
      : '<p class="muted" style="margin-top:10px">You have every part the next upgrades need.</p>';
    const vend = C.vendorOpen() ? '<div class="scroll"><table>' + st.vendor.map((id) => { const x = D.VENDOR.find((p) => p.id === id); return '<tr><td><b>' + x.name + '</b> <span class="muted">' + x.vendor + '</span><div class="muted">' + x.desc + '</div></td><td class="right">' +
        (st.perks[id] ? '<span class="tag a">In use</span>' : btn(U.money(x.cost), 'perk', id, { off: st.team.money < x.cost, cls: 'small' })) + '</td></tr>'; }).join('') + '</table></div>' + tip('Good for this season only: next year\'s game needs next year\'s products.')
      : '<p class="muted">Vendors announce this year\'s products in ' + D.MONTHS[D.VENDOR_MONTH] + '.</p>';
    return '<div class="grid"><div class="card c12"><div class="row spread"><h3>Parts</h3><span class="tag ' + (C.inPre() ? 'a' : '') + '">' + (C.inPre() ? 'Offseason: list price' : 'In season: +' + Math.round(D.IN_SEASON_MARKUP * 100) + '% rush shipping') + '</span></div>' +
      '<div class="scroll"><table><tr><th>Part</th><th class="right">You have</th><th class="right">Next upgrades need</th><th class="right">Used this season</th><th class="right">Price</th><th class="right">At the shop</th><th class="right">Buy</th></tr>' + rows + '</table></div>' + buyAll +
      tip('"Next upgrades need" adds up the next level of every subsystem you have not started yet. Your parts are worth ' + U.money(value) + ' at list price.') + '</div>' +
      '<div class="card c7 vendcard"><h3>New from vendors</h3>' + vend + '</div>' +
      '<div class="card c5 tipcard"><h3>How parts work</h3><p class="muted">Starting an upgrade takes its parts from your stock and buys whatever is missing. Each level uses new parts: prototypes, iterations and spares, and later levels use more.</p>' +
      '<p class="muted">' + (C.inPre() ? 'Shelves are full all offseason at list price. Once the game is revealed every team orders at once: stock halves at kickoff and prices go up ' + Math.round(D.IN_SEASON_MARKUP * 100) + '%.' : 'In season parts cost ' + Math.round(D.IN_SEASON_MARKUP * 100) + '% more. Shelves partly refill each week, and a part or two may sell out for the week: motors, servos, sensors and wheels most often, and most of all in the first ' + D.SELLOUT.rushWeeks + ' weeks after kickoff.') +
      ' Whatever the shop cannot supply comes from ' + D.ALT_VENDOR.name + ' at +' + Math.round(D.ALT_VENDOR.markup * 100) + '%.</p><p class="muted">At the end of the season half of the parts used are salvaged back into stock. Unused parts stay with the team.</p></div>' +
      '<div class="card c12"><div class="row spread"><h3>Season field kit</h3><span class="tag ' + (C.inPre() ? 'a' : '') + '">' + (C.inPre() ? 'Preorder price: ships at kickoff' : 'After kickoff: +' + Math.round(D.FIELD_MARKUP * 100) + '%, ' + D.FIELD_DELAY + ' weeks to arrive') + '</span></div>' +
      '<div class="scroll"><table>' + Object.keys(D.FIELD_KITS).map((type) => { const k = D.FIELD_KITS[type], mine = st.fieldKit && st.fieldKit.type === type, why = C.canBuyKit(type), b = k.bonus;
        return '<tr><td><b>' + k.name + '</b><div class="muted">' + k.desc + '. +' + Math.round(b.practice * 100) + '% driver practice and testing, +' + Math.round(b.software * 100) + '% software.</div></td><td class="right">' +
          (mine ? '<span class="tag a">' + (C.kitActive() ? 'In the workshop' : st.kickoff ? 'Arrives week ' + st.fieldKit.arrives : 'Preordered') + '</span>'
            : st.fieldKit && st.fieldKit.type === 'full' ? '<span class="muted">Covered by the full set</span>'
            : btn((st.fieldKit ? 'Upgrade · ' : C.inPre() ? 'Preorder · ' : 'Order · ') + U.money(C.kitPrice(type)), 'kit', type, { off: !!why, title: why, cls: 'small' })) + '</td></tr>'; }).join('') + '</table></div>' +
      tip('The game elements for the coming season, to practise and tune on. They are specific to one game, so a kit lasts one season' + (C.inPre() ? ', and you are ordering before you know what the game is' : '') + '. The field perimeter on the Workshop page is separate and permanent.') + '</div></div>';
  }

  /* ---------- Workshop: space and equipment ---------- */
  function workshop() {
    const st = G.state, pct = (v) => (v ? '<b class="good">+' + Math.round(v * 100) + '%</b>' : '<span class="muted">none</span>');
    let cat = '';
    const fac = D.FACILITIES.map((f) => (f.cat !== cat ? '<tr><th colspan="2">' + (cat = f.cat) + '</th></tr>' : '') + '<tr><td><b>' + f.name + '</b><div class="muted">' + f.desc + '</div></td><td class="right">' +
      (st.facilities[f.id] ? '<span class="tag a">Owned</span>' : btn(U.money(f.cost), 'buy', f.id, { off: st.team.money < f.cost, cls: 'small' })) + '</td></tr>').join('');
    const owned = D.FACILITIES.filter((f) => st.facilities[f.id]).length;
    return '<div class="grid"><div class="card c7"><h3>Equipment (' + owned + ' of ' + D.FACILITIES.length + ' owned)</h3><div class="scroll"><table>' + fac + '</table></div>' +
      tip('Equipment is bought once and stays with the team for good.') + '</div>' +
      '<div class="card c5"><h3>What your workshop gives you</h3><table>' +
      '<tr><td>Team hours</td><td class="right"><b>' + C.hours() + ' h</b> this ' + C.turn() + '</td></tr>' +
      '<tr><td>Mentor slots</td><td class="right"><b>' + C.mentorSlots() + '</b></td></tr>' +
      '<tr><td>Building</td><td class="right">' + pct(C.facBonus('drive')) + '</td></tr>' +
      '<tr><td>Software</td><td class="right">' + pct(C.facBonus('software')) + '</td></tr>' +
      '<tr><td>Season field kit</td><td class="right">' + (st.fieldKit ? D.FIELD_KITS[st.fieldKit.type].name.replace(' Game Set', '') + (C.kitActive() ? '' : ' <span class="muted">(on order)</span>') : '<span class="muted">none</span>') + '</td></tr>' +
      '<tr><td>Testing</td><td class="right">' + pct(C.facBonus('test')) + '</td></tr>' +
      '<tr><td>Driver practice</td><td class="right">' + pct(C.facBonus('practice')) + '</td></tr>' +
      '<tr><td>Reliability at events</td><td class="right">' + (st.facilities.batteries ? '<b class="good">+2</b>' : '<span class="muted">none</span>') + '</td></tr>' +
      '<tr><td>Event entry and travel</td><td class="right">' + (st.facilities.van ? '<b class="good">−25%</b>' : '<span class="muted">full price</span>') + '</td></tr>' +
      '<tr><td>Portfolio</td><td class="right">' + pct(C.facBonus('portfolio')) + '</td></tr>' +
      '<tr><td>Outreach and fundraising</td><td class="right">' + pct(C.facBonus('outreach')) + '</td></tr></table>' +
      tip('These bonuses are already included in the efficiency figures on the Build page.') + '</div></div>';
  }

  /* ---------- Inbox ---------- */
  function msgCard(m) {
    const opts = C.msgOptions(m);
    let foot = '';
    if (!m.done) foot = '<div class="choices">' + opts.map((o, i) => { const fx = C.fxText(o.fx), ok = C.canChoose(o);
      return '<button class="choice" data-a="decide" data-v="' + m.id + ':' + i + '"' + (ok ? '' : ' disabled') + '><b>' + o.label + '</b><span class="muted">' + (ok ? (o.risk ? (fx ? fx + ' · ' : '') + Math.round(o.risk.p * 100) + '% chance it works out' : fx || 'No effect') : C.chooseBlock(o)) + '</span></button>'; }).join('') + '</div>';
    else if (!m.info) foot = '<p class="muted" style="margin:8px 0 0">You chose: <b>' + opts[m.choice].label + '</b>' + (C.fxText(opts[m.choice].fx) ? ' (' + C.fxText(opts[m.choice].fx) + ')' : '') + (m.result ? ' ' + e(m.result) : '') + '</p>';
    return '<div class="card msg ' + (m.done ? '' : 'hl') + '"><div class="row spread"><b>' + e(C.msgText(m, 'title')) + '</b><span class="muted">S' + m.season + ' ' + m.date + '</span></div><div class="muted">From: ' + e(C.msgText(m, 'from')) + '</div><p style="margin:8px 0 0">' + e(C.msgText(m, 'body')) + '</p>' + foot + '</div>';
  }
  function inbox() {
    const st = G.state, card = msgCard, f = UI.inboxFilter || 'all';
    const keep = (m) => f === 'all' || (f === 'decisions' ? !m.info : m.info);
    const open = st.inbox.filter((m) => !m.done), now = st.inbox.filter((m) => m.done && m.season === st.season && keep(m)), old = st.inbox.filter((m) => m.done && m.season !== st.season && keep(m));
    const count = (fn) => st.inbox.filter(fn).length;
    return '<div style="max-width:760px"><div class="row" style="margin-bottom:10px"><span class="muted">Show</span>' +
      seg('inboxFilter', f, [['all', 'Everything (' + st.inbox.length + ')'], ['decisions', 'Decisions (' + count((m) => !m.info) + ')'], ['notices', 'Notices (' + count((m) => m.info) + ')']]) + '</div>' +
      tip('Decisions marked in orange need an answer before the calendar can move on.') +
      (open.length ? '<h3>Needs an answer</h3>' + open.map(card).join('') : '') +
      (now.length ? '<h3 style="margin-top:16px">This season</h3>' + now.map(card).join('') : '') +
      (open.length || now.length ? '' : '<div class="card">Nothing this season yet.</div>') +
      (old.length ? '<details class="older"><summary>Earlier seasons (' + old.length + ')</summary>' + old.map(card).join('') + '</details>' : '') + '</div>';
  }

  /* ---------- Offseason events (Season → Offseason events) ---------- */
  function offCard() {
    const st = G.state;
    const row = (info) => {
      const o = st.offseason.find((x) => x.id === info.id), why = C.offLocked(info.id), s = o && o.summary;
      return '<tr><td><b>' + info.name + '</b><div class="muted">' + (info.place ? info.place + ' · ' + info.size + ' teams · ' : '') + info.desc + '</div></td><td>' + D.MONTHS[info.month] + '</td><td class="num">' + U.money(info.fee) + '</td><td class="right">' +
        (s ? 'Rank ' + s.rank + '/' + s.of + ' · ' + s.result : !why ? btn('Sign up', 'offseason', info.id, { cls: 'small primary' }) : '<span class="tag ' + (why === 'Registered' ? 'a' : '') + '">' + why + '</span>') + '</td></tr>';
    };
    const rows = D.OFFSEASON.map(row).join('');
    const premier = C.premierInvited() ? '<div class="card c12 hl"><h3>Premier Events · you are invited</h3><p>Your result at the ' + e(st.premierInvite.from) + ' earned a spot at one Premier Event: a capstone event with teams from many regions, played like the offseason events with last season\'s robot. Pick one; the fee covers more than entry.</p><div class="scroll"><table><tr><th>Event</th><th>Month</th><th>Fee</th><th></th></tr>' + D.PREMIER.map(row).join('') + '</table></div></div>' : '';
    return premier + '<div class="card c12"><h3>Offseason events</h3><div class="scroll"><table><tr><th>Event</th><th>Month</th><th>Entry</th><th></th></tr>' + rows + '</table></div>' +
      tip('Played in ' + D.game(C.offGame()).name + ' with your offseason robot (build or rebuild it on the Build page) and this year\'s drive team. Sign up before the month it is held; you can register while a stage is still being built, but if the robot is not finished by then the team withdraws and loses the entry fee. Each one costs a weekend of team hours and gives the drive team practice and experience; a win hangs a banner.') + '</div>';
  }

  /* ---------- Season ---------- */
  function season(part) {
    const st = G.state, next = C.nextEvent();
    const cal = st.calendar.map((c) => {
      const s = c.summary, off = c.need && !st.flags[c.need] && !c.done;
      return '<div class="' + (c === next ? 'next' : off ? 'off' : '') + '"><div class="muted">Week ' + c.week + '</div><b>' + c.name + '</b><div class="muted">' +
        (s ? 'Rank ' + s.rank + '/' + s.of + ' · ' + s.record + '<br>' + s.result + (s.awards.length ? '<br>' + s.awards.join(', ') : '') + (s.advanced ? '<br><span class="good">Advanced</span>' : '')
          : off ? 'Must qualify' : 'Entry ' + U.money(C.eventFee(c))) + '</div></div>';
    }).join('');
    const grade = (r) => (r >= 78 ? 'A+' : r >= 66 ? 'A' : r >= 54 ? 'B' : r >= 42 ? 'C' : r >= 30 ? 'D' : 'E');
    const rivals = st.world.teams.slice().sort((a, b) => b.rating - a.rating).slice(0, 30).map((t) => '<tr><td>' + tname(t) + '</td><td>' + grade(t.rating) + '</td><td>' + (t.qr ? '<span class="tag a">Regional</span>' : '') + '</td></tr>').join('');
    const hist = st.history.slice().reverse().map((h) => '<tr><td>Season ' + h.season + '</td><td>' + D.game(h.game).name + '</td><td>' + h.events.map((x) => x.name.replace(' Championship', '') + ': ' + x.s.result).join(' · ') + (h.champion ? ' 🏆' : '') + (h.inspire ? ' 🌟 World Inspire' : '') + (h.coachCompass ? ' 🧭 Coach Compass' : '') + '</td><td>' + (h.met ? '<span class="good">Goal met</span>' : '<span class="muted">Goal missed</span>') + '</td></tr>').join('');
    const page = {
      season: () => '<div class="card c12"><h3>Season ' + st.season + ' (' + C.yearLabel(st.year) + ') calendar' + (C.region().id === 'home' ? '' : ' · ' + C.region().name + ' (' + (C.region().format === 'league' ? 'league' : 'qualifiers') + ', ' + C.region().worlds + ' Worlds spots)') + '</h3><div class="timeline"><div class="' + (st.kickoff ? '' : 'next') + '"><div class="muted">September</div><b>Kickoff</b><div class="muted">' + (st.kickoff ? D.game(st.game).name : 'Game reveal') + '</div></div>' + cal + '</div></div>' + '<div class="card c12"><h3>The game</h3>' + (st.kickoff ? '<h2>' + D.game(st.game).name + '</h2>' + gameInfo(D.game(st.game)) : '<p class="muted">Revealed at kickoff.</p>') + '</div>' + oaCard(),
      rivals: () => '<div class="card c12"><h3>Top programs in ' + (C.region().id === 'home' ? 'your region' : C.region().name) + '</h3><div class="scroll"><table><tr><th>Team</th><th>Strength</th><th></th></tr>' + rivals + '</table></div></div>',
      offseason: () => offCard(),
      history: () => charts() + '<div class="card c12"><h3>Banners</h3>' + (st.banners.length ? bannerWall() : '<p class="muted">Win an event, the Inspire Award (a World Inspire Award is the biggest prize in the game) or the Compass Award to hang a banner here.</p>') + '</div>' + (hist ? '<div class="card c12"><h3>Team history</h3><div class="scroll"><table>' + hist + '</table></div></div>' : ''),
    }[part || 'season'];
    return '<div class="grid">' + page() + '</div>';
  }

  /** Line chart of one series from the season trend, with a marker at each new season. */
  function lineChart(label, key, fmt, color, lo) {
    const pts = (G.state.trend || []).filter((x) => x[key] != null);
    if (pts.length < 2) return '<div class="chart"><h3>' + label + '</h3><p class="muted">Play a few turns to see it.</p></div>';
    const W = 560, H = 160, padL = 46, padB = 18, vals = pts.map((x) => x[key]);
    const min = lo != null ? lo : Math.min.apply(null, vals), max = Math.max.apply(null, vals.concat([min + 1]));
    const X = (i) => padL + i / (pts.length - 1) * (W - padL - 8), Y = (v) => 8 + (1 - (v - min) / (max - min)) * (H - padB - 8);
    const seasons = pts.map((x, i) => [x.s, i]).filter((x, i, a) => i === 0 || a[i - 1][0] !== x[0]);
    return '<div class="chart"><h3>' + label + '</h3><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + label + ' over time">' +
      [min, (min + max) / 2, max].map((v) => '<line x1="' + padL + '" x2="' + (W - 8) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="grid"/><text x="' + (padL - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + fmt(v) + '</text>').join('') +
      seasons.map(([s, i]) => '<line x1="' + X(i) + '" x2="' + X(i) + '" y1="8" y2="' + (H - padB) + '" class="sep"/><text x="' + (X(i) + 3) + '" y="' + (H - 4) + '">S' + s + '</text>').join('') +
      '<polyline fill="none" stroke="' + color + '" stroke-width="2.5" points="' + pts.map((x, i) => X(i).toFixed(1) + ',' + Y(x[key]).toFixed(1)).join(' ') + '"/>' +
      '<circle cx="' + X(pts.length - 1) + '" cy="' + Y(vals[vals.length - 1]) + '" r="4" fill="' + color + '"/></svg>' +
      '<div class="muted">Now ' + fmt(vals[vals.length - 1]) + ' · high ' + fmt(Math.max.apply(null, vals)) + '</div></div>';
  }
  function charts() {
    const st = G.state, seasons = st.history.filter((h) => h.power != null);
    const bars = seasons.length ? '<div class="chart"><h3>Robot by season</h3>' + seasons.map((h) => '<div class="stat"><span>S' + h.season + ' ' + D.game(h.game).name + '</span>' + bar(h.power, 'b') + '<b class="num right">' + h.power + '</b></div>').join('') +
      '<div class="muted">Average of the five subsystem stats at the end of each season.</div></div>' : '';
    return '<div class="card c12"><h3>Trends</h3><div class="charts">' + lineChart('Reputation', 'rep', (v) => Math.round(v), '#f57e25', 0) + lineChart('Budget', 'money', (v) => U.money(v), '#46c37b') + lineChart('Robot strength', 'power', (v) => Math.round(v), '#3e7bfa') + bars + '</div></div>';
  }
  /** Achievements: this career's, and those from other careers in this browser. */
  function achievementsPage() {
    const st = G.state, mine = st.achievements || {}, ever = C.achievementsEver();
    const got = D.ACHIEVEMENTS.filter((a) => mine[a.id]).length;
    return '<div class="grid"><div class="card c12"><h3>Achievements · ' + got + ' of ' + D.ACHIEVEMENTS.length + ' this career</h3><div class="achs">' + D.ACHIEVEMENTS.map((a) => {
      const m = mine[a.id], v = ever[a.id];
      return '<div class="ach ' + (m ? 'got' : v ? 'ever' : '') + '"><span class="ach-icon">' + (m ? '🏅' : v ? '🎖️' : '🔒') + '</span><div><b>' + a.name + '</b><div class="muted">' + a.desc + '</div><div class="muted">' + (m ? 'Season ' + m.season + ', ' + m.date : v ? 'Earned in another career' : 'Not yet') + '</div></div></div>';
    }).join('') + '</div>' + tip('Achievements are kept in this browser across careers too: ones earned in another career show a medal of their own.') + '</div></div>';
  }
  /** The banner wall, one row per season, newest first. */
  function bannerWall() {
    const st = G.state, seasons = [];
    st.banners.forEach((b) => { if (!seasons.includes(b.season)) seasons.push(b.season); });
    const banner = (b) => '<div class="banner' + (b.epic ? ' epic' : '') + (b.compass ? ' compass' : '') + (b.community ? ' community' : '') + '">' +
      (b.compass ? '<i class="banner-icon">🧭</i>' : b.community ? '<i class="banner-icon">🏘️</i>' : '') + '<b>' + e(b.text) + '</b>' + (b.who ? '<span class="who">' + e(b.who) + '</span>' : '') + '<span>' + e(b.sub) + '</span></div>';
    return seasons.sort((a, b) => b - a).map((n) => {
      const h = n === st.season ? { year: st.year, game: st.game } : st.history.find((x) => x.season === n) || {};
      const list = st.banners.filter((b) => b.season === n);
      return '<div class="banner-season"><div class="banner-season-head"><b>Season ' + n + '</b>' + (h.year ? ' · ' + C.yearLabel(h.year) : '') + (h.game && (n !== st.season || st.kickoff) ? ' · ' + D.game(h.game).name : '') +
        '<span class="muted"> · ' + list.length + ' banner' + (list.length === 1 ? '' : 's') + '</span></div><div class="banners">' + list.map(banner).join('') + '</div></div>';
    }).join('');
  }

  /* ---------- Event ---------- */
  function ensureNeed() {
    if (G.state.event && !UI.need && !UI.live && !UI.result) { UI.need = E.advance(G.state.event); G.save(); }
  }
  function allianceCard(ev, ids, side) {
    return '<div class="al-card ' + (side ? 'b' : '') + '"><h3 class="' + (side ? 'bluec' : 'redc') + '">' + (side ? 'Blue' : 'Red') + ' alliance</h3>' + ids.map((id) => {
      const t = E.team(ev, id), s = E.stats(ev, id), sc = t.isPlayer ? null : E.scout(ev, id);
      return '<div style="margin:6px 0">' + tname(t) + (t.isPlayer ? ' <span class="tag a">you</span>' : '') + '<div class="muted">' + s.w + '-' + s.l + '-' + s.t + ' · avg ' + (s.n ? E.avg(ev, id).toFixed(0) + ' pts' : 'unknown') +
        (sc ? ' · scouted ' + sc.power + ' (auto ' + sc.auto + ', teleop ' + sc.tele + ', endgame ' + sc.end + ')' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function scoreHead(r, b, sub) {
    return '<div class="score"><div class="al r"><div class="pts" id="sc-r">' + r + '</div><div>' + sub[0] + '</div></div><div class="clock"><b id="clock">2:30</b><div class="muted" id="phase">READY</div></div><div class="al b"><div class="pts" id="sc-b">' + b + '</div><div>' + sub[1] + '</div></div></div>';
  }
  const nums = (ev, ids) => ids.map((id) => E.team(ev, id).num).join(' · ');

  function eventMain(ev) {
    const st = G.state, g = D.game(ev.game || st.game);
    if (UI.live) {
      const m = UI.live.match, p = V.player() || UI.live.m.robots.find((r) => r.isPlayer);
      return '<h2>' + m.label + '</h2>' + scoreHead(0, 0, [nums(ev, m.red), nums(ev, m.blue)]) + '<canvas id="field"></canvas>' +
        '<div class="row spread" style="margin:10px 0"><div class="row"><span class="muted">Speed</span>' + seg('speed', String(V.speed), [['1', '1×'], ['2', '2×'], ['4', '4×'], ['8', '8×']]) + btn('Skip to end', 'skip', undefined, { off: UI.liveDone }) + '</div>' +
        (UI.liveDone ? btn('Continue ▶', 'finishLive', undefined, { cls: 'primary' }) : '') + '</div>' +
        '<div class="row" style="margin-bottom:10px"><span class="muted">Coach calls</span>' + seg('pace', p.plan.pace, [['safe', 'Play it safe'], ['normal', 'Normal'], ['push', 'Push!']]) +
        seg('liveRole', p.plan.role || 'score', [['score', 'Score'], ['defend', 'Defend'], ['feed', 'Feed']]) +
        '<button id="endnow" data-a="endnow" disabled>Go for endgame now</button></div><ul class="mlog" id="mlog"></ul>';
    }
    if (UI.result) {
      const { match: m, res } = UI.result, side = m.red.includes('P') ? 0 : 1;
      const mine = side ? res.b : res.r, theirs = side ? res.r : res.b;
      const head = mine > theirs ? '<span class="good">Victory</span>' : mine < theirs ? '<span class="bad">Defeat</span>' : 'Tie';
      const row = (label, k) => '<tr><td class="right num">' + res.score[0][k] + '</td><th class="center">' + label + '</th><td class="num">' + res.score[1][k] + '</td></tr>';
      const contrib = (ids) => ids.map((id) => E.team(ev, id).num + ': ' + res.contrib[id] + ' pts').join(' · ');
      return '<h2>' + m.label + ' · ' + head + '</h2>' + scoreHead(res.r, res.b, [contrib(m.red), contrib(m.blue)]).replace('2:30', 'FINAL').replace('READY', '') +
        '<table>' + row('Autonomous', 'auto') + row('Teleop', 'tele') + row('Endgame', 'end') + row('Opponent penalties', 'pen') + '</table>' +
        '<ul class="mlog" style="margin-top:10px">' + UI.result.log.filter((l) => l.side >= 0).slice(-12).map((l) => '<li class="' + (l.side ? 'bluec' : 'redc') + '">' + e(l.text) + '</li>').join('') + '</ul>' +
        '<div class="row" style="margin-top:12px">' + btn('Continue ▶', 'next', undefined, { cls: 'primary big' }) + '</div>';
    }
    const need = UI.need;
    if (!need) return '';
    const note = UI.note ? '<p class="tag a" style="display:block;padding:8px 12px;margin-bottom:12px">' + e(UI.note) + '</p>' : '';
    if (need.need === 'match') {
      const m = need.match, side = m.red.includes('P') ? 0 : 1, p = C.playerPerf();
      const canHigh = p.scorer >= g.high.req;
      if (!st.plan.role) st.plan.role = 'score';
      st.partnerPlan = st.partnerPlan || { role: 'auto', focus: 'high', end: 'normal' };
      const captain = E.playerCaptain(m), partnerId = (side ? m.blue : m.red).find((id) => id !== 'P');
      const read = E.metaRead(ev), readWord = read >= 0.85 ? 'Every team has worked it out by now.' : read >= 0.4 ? 'Some teams are catching on.' : 'Few teams have worked it out yet.';
      const roleRow = '<tr><td>Role</td><td>' + planSeg('role', [['score', 'Score'], ['defend', 'Play defense'], ['feed', 'Feed partner']]) +
        '<div class="muted">' + { score: 'Cycle and score like normal.', defend: 'In teleop, sit where their best scorer is headed and get in its way. Costs your own points and draws contact fouls.', feed: 'In teleop, collect and hand pieces to your partner, who then skips its own trips to collect.' }[st.plan.role] + '</div>' +
        '<div class="muted"><b>Scouts\' read on ' + g.name + ':</b> ' + e(g.note || '') + ' ' + readWord + '</div></td></tr>';
      const partnerRow = captain ? '<tr><td>Partner orders</td><td>' + seg('partner', st.partnerPlan.role, [['auto', 'Their call'], ['score', 'Score'], ['defend', 'Defend'], ['feed', 'Feed you']]) +
        '<div class="muted">You captain this alliance, so ' + E.team(ev, partnerId).num + ' takes your call.</div></td></tr>' : '';
      return note + '<h2>' + m.label + '</h2><p class="muted">You are on the <b class="' + (side ? 'bluec' : 'redc') + '">' + (side ? 'blue' : 'red') + '</b> alliance. Set the match plan, then watch or simulate.</p>' +
        '<div class="vs">' + allianceCard(ev, m.red, 0) + allianceCard(ev, m.blue, 1) + '</div>' +
        '<h3 style="margin-top:14px">Match plan</h3><table>' +
        '<tr><td>Autonomous</td><td>' + planSeg('auto', [['safe', 'Safe'], ['std', 'Standard'], ['bold', 'Ambitious']]) + '<div class="muted">Ambitious routines score more but fail more often.</div></td></tr>' +
        '<tr><td>Scoring focus</td><td>' + planSeg('focus', [['high', g.high.name], ['mix', 'Mixed'], ['low', g.low.name]]) + '<div class="muted">' + (canHigh ? 'Your robot can reach the ' + g.high.name + '.' : '<span class="warn">Scoring ' + p.scorer + ' is below the ' + g.high.req + ' needed for the ' + g.high.name + '. You will score low.</span>') + '</div></td></tr>' +
        '<tr><td>Endgame</td><td>' + planSeg('end', [['early', 'Leave early'], ['normal', 'Normal'], ['late', 'Last second'], ['park', 'Just park']]) + '<div class="muted">Leaving late squeezes in more cycles but risks running out of time.</div></td></tr>' + roleRow + partnerRow + '</table>' +
        '<div class="row" style="margin-top:14px">' + btn('Watch match', 'watch', undefined, { cls: 'primary big' }) + btn('Quick sim', 'quick', undefined, { cls: 'big' }) +
        (m.kind === 'qual' ? btn(ev.type === 'meet' ? 'Sim the rest of the meet' : 'Sim to alliance selection', 'simQuals', undefined, { cls: 'big', title: 'Simulate every remaining qualification match with this match plan' }) : '') + '</div>';
    }
    if (need.need === 'pick') {
      const order = E.rankings(ev), recs = E.recommend(ev, need.options), acc = C.scoutAccuracy(ev.scouts);
      const cell = (v) => '<td class="num">' + (v == null ? '?' : v) + '</td>';
      return note + '<h2>Alliance selection</h2><p>You are captain of <b>Alliance ' + need.seed + '</b>. Pick your partner for the playoffs.</p>' +
        '<p class="muted">Sorted by your scouts\' recommendation. Scouting accuracy at this event: <b>' + acc + '%</b>' + (acc < 50 ? ', so treat these numbers with caution' : '') + '. Ratings are out of 100; "?" means nobody watched that team. Notes from earlier events this season count too, at half weight.</p>' +
        '<div class="scroll"><table><tr><th></th><th>Team</th><th>Rank</th><th>Record</th><th>Avg pts</th><th>Auto</th><th>Teleop</th><th>Endgame</th><th>Reliab.</th><th></th></tr>' +
        recs.map((r, i) => { const t = E.team(ev, r.id), s = ev.stats[r.id], sc = r.scout || {};
          return '<tr class="' + (i === 0 ? 'me' : '') + '"><td>' + (i < 3 ? '<span class="tag a">#' + (i + 1) + '</span>' : '') + '</td><td>' + tname(t) + (i < 3 ? '<div class="muted">' + r.reason + '</div>' : '') + '</td><td class="num">' + (order.indexOf(r.id) + 1) + '</td><td class="num">' + s.w + '-' + s.l + '-' + s.t + '</td><td class="num">' + E.avg(ev, r.id).toFixed(1) + '</td>' +
            cell(sc.auto) + cell(sc.tele) + cell(sc.end) + cell(sc.rel).replace('</td>', (sc.before && !sc.seen ? ' <span class="tag" title="From notes at earlier events">earlier</span>' : '') + '</td>') + '<td class="right">' + btn('Pick', 'pick', r.id, { cls: 'small ' + (i === 0 ? 'primary' : '') }) + '</td></tr>'; }).join('') + '</table></div>';
    }
    if (need.need === 'invite') {
      const t = E.team(ev, need.from), sc = E.scout(ev, need.from), st2 = ev.stats[need.from], order = E.rankings(ev);
      const myRank = order.indexOf('P') + 1, captainsLeft = ev.nAlliances - ev.sel.alliances.length;
      const higher = ev.sel.order.filter((id) => id !== 'P' && !(ev.declined || []).includes(id) && ![].concat.apply([], ev.sel.alliances).includes(id) && id !== need.from && order.indexOf(id) < order.indexOf('P')).length;
      return note + '<h2>Alliance selection</h2><p><b>' + tname(t) + '</b>, captain of <b>Alliance ' + need.seed + '</b>, invites you to join them.</p>' +
        '<table style="max-width:560px"><tr><td>Their rank</td><td class="right num">' + (order.indexOf(need.from) + 1) + ' (' + st2.w + '-' + st2.l + '-' + st2.t + ')</td></tr><tr><td>Average points</td><td class="right num">' + E.avg(ev, need.from).toFixed(1) + '</td></tr>' +
        (sc ? '<tr><td>Scouted</td><td class="right">auto ' + sc.auto + ' · teleop ' + sc.tele + ' · endgame ' + sc.end + ' · reliability ' + sc.rel + '</td></tr>' : '<tr><td>Scouted</td><td class="right muted">Nobody watched them</td></tr>') + '</table>' +
        '<p class="muted" style="margin-top:10px">You are ranked ' + myRank + '. If you decline, no other alliance can pick you at this event, but you still become a captain if a captain\'s spot reaches you: ' +
        (higher < captainsLeft ? '<b>that looks likely</b>, with ' + higher + ' unpicked team' + (higher === 1 ? '' : 's') + ' ranked above you and ' + (captainsLeft - 1) + ' more captain spot' + (captainsLeft - 1 === 1 ? '' : 's') + ' after this one.' : '<b>that looks unlikely</b>, with ' + higher + ' unpicked teams ranked above you and ' + (captainsLeft - 1) + ' captain spots left. Declining probably means sitting out the playoffs.') + '</p>' +
        '<div class="row" style="margin-top:14px">' + btn('Accept', 'invite', '1', { cls: 'primary big' }) + btn('Decline', 'invite', '0', { cls: 'big' }) + '</div>';
    }
    const s = ev.summary;
    if (ev.type === 'meet') return note + '<h2>' + ev.name + ' complete</h2><table><tr><td>Record at this meet</td><td class="right"><b>' + s.record + '</b></td></tr><tr><td>League standing</td><td class="right"><b>' + s.rank + '</b> of ' + s.of + '</td></tr></table>' +
      '<p class="muted" style="margin-top:10px">League meets have no playoffs or awards. Your standing carries into the League Tournament.</p><div class="row" style="margin-top:14px">' + btn('Pack up and head home ▶', 'leave', undefined, { cls: 'primary big' }) + '</div>';
    if (ev.type === 'offseason') return note + '<h2>' + ev.name + ' complete</h2><table><tr><td>Qualification rank</td><td class="right"><b>' + s.rank + '</b> of ' + s.of + ' (' + s.record + ')</td></tr><tr><td>Playoffs</td><td class="right"><b>' + s.result + '</b></td></tr></table>' +
      '<p class="muted" style="margin-top:10px">' + (ev.premier ? 'A Premier Event finish earns reputation (more the further you go) and the drive team comes home with practice and experience. There are no judged awards in this game\'s version.' : 'Offseason events have no judged awards and nothing rides on them, but the drive team gains practice and experience.') + '</p><div class="row" style="margin-top:14px">' + btn('Pack up and head home ▶', 'leave', undefined, { cls: 'primary big' }) + '</div>';
    const wi = ev.type === 'worlds' && s.awards.includes('Inspire Award');
    return note + (wi ? '<div class="gamename inspire">🌟 WORLD INSPIRE AWARD 🌟</div><p class="good">The judges name ' + e(G.state.team.name) + ' the best all-round team in the world. This changes everything for the program.</p>' : '') + '<h2>' + ev.name + ' complete</h2><table><tr><td>Qualification rank</td><td class="right"><b>' + s.rank + '</b> of ' + s.of + ' (' + s.record + ')</td></tr><tr><td>Playoffs</td><td class="right"><b>' + s.result + '</b></td></tr>' +
      '<tr><td>Awards</td><td class="right">' + (s.awards.length ? '<b>' + s.awards.join(', ') + '</b>' : 'None') + '</td></tr>' +
      (ev.type !== 'worlds' ? '<tr><td>Advancement</td><td class="right">' + (s.advanced ? '<b class="good">Advanced!</b>' : s.premier ? '<b class="good">Premier Event invitation</b> (pick one next summer)' : 'Did not advance') + '</td></tr>' : '') + '</table>' +
      '<h3 style="margin-top:14px">Event awards</h3><table>' + ev.awards.map((a) => '<tr><td>' + a.name + '</td><td>' + tname(E.team(ev, a.id)) + '</td></tr>').join('') + '</table>' +
      '<div class="row" style="margin-top:14px">' + btn('Pack up and head home ▶', 'leave', undefined, { cls: 'primary big' }) + '</div>';
  }

  /** The team's pit spot: picked by teams that volunteer and do outreach, assigned otherwise. */
  function pitRow(ev) {
    if (!ev.pit || !D.PITS[ev.pit]) return '';
    const P = D.PITS[ev.pit];
    if (!ev.pitPicked || ev.crewLocked) return '<h3 style="margin-top:12px">Pit spot</h3><p style="margin:0"><b>' + P.name + '</b> <span class="muted">· ' + P.desc + (ev.pitPicked ? '' : ' Assigned: teams with an outreach record of ' + D.PIT_PICK.outreach + ' or more pick their own.') + '</span></p>';
    return '<h3 style="margin-top:12px">Pit spot · you pick</h3>' + seg('pit', ev.pit, Object.keys(D.PITS).map((k) => [k, D.PITS[k].name])) + '<p class="muted" style="margin:6px 0 0">' + P.desc + ' Your volunteering earned an early pick.</p>';
  }
  function crewCard(ev) {
    const pool = C.crewPool(), sc = C.eventScouts(), lock = ev.crewLocked;
    return '<div class="card" style="margin-bottom:14px"><h3>Event crew</h3><div class="row spread"><span><b>' + sc + '</b> scouting · <b>' + (pool - sc) + '</b> in the pit</span>' +
      '<span class="step">' + btn('−', 'crew', -1, { off: lock || sc <= 0, title: 'Move a scout to the pit' }) + btn('+', 'crew', 1, { off: lock || sc >= pool, title: 'Send a pit crew member to scout' }) + '</span></div>' +
      '<table style="margin-top:6px"><tr><td>Scouting accuracy</td><td class="right num"><b>' + C.scoutAccuracy(sc) + '%</b></td></tr><tr><td>Pit crew</td><td class="right num"><b>+' + C.pitBonus() + '</b> reliability</td></tr></table>' +
      '<p class="muted" style="margin-top:6px">' + (lock ? 'Locked in for this event.' : 'Set before your first match; it stays for the event.') + ' The ' + pool + ' students not on the drive team make up the crew.</p>' + pitRow(ev) + '</div>';
  }

  /** The da Vinci field at Worlds: division winners in a round robin, then the top two in the finals. */
  function daVinci(ev) {
    const g = ev.grand, h = '<h3 style="margin-top:12px">da Vinci field: division winners</h3>';
    // Saves from before the round robin keep their old finals until the da Vinci field restarts.
    if (!g || !g.table) return h + '<p class="muted" style="margin:0">Once all ' + (E.others(ev).length + 1) + ' divisions finish, their winning alliances meet on the da Vinci field, records reset: a round robin where every alliance plays every other once, then the top two play the finals, first to two wins.</p>';
    const me = (i) => g.teams[i].includes('P');
    const rows = E.grandOrder(g).map((i, k) => '<tr class="' + (me(i) ? 'me' : '') + '"><td class="num">' + (k + 1) + '</td><td>' + g.div[i] + ' <span class="muted">' + nums(ev, g.teams[i]) + '</span></td><td class="num">' + g.table[i].w + '-' + g.table[i].l + '-' + g.table[i].t + '</td><td class="num">' + g.table[i].rp + '</td></tr>').join('');
    const left = g.rr.length - g.ri;
    const games = g.played.slice().reverse().slice(0, 10).map((p) => '<tr class="' + (me(p.a) || me(p.c) ? 'me' : '') + '"><td>' + (p.fin ? p.label.replace('da Vinci finals', 'Finals') : 'RR') + '</td><td class="num right"><span class="' + (p.r > p.b ? 'good' : '') + '">' + g.div[p.a] + ' ' + p.r + '</span> - <span class="' + (p.b > p.r ? 'good' : '') + '">' + p.b + ' ' + g.div[p.c] + '</span></td></tr>').join('');
    return h + (g.rr.length ? '<table><tr><th>#</th><th>Division</th><th>W-L-T</th><th>RP</th></tr>' + rows + '</table>' +
        '<p class="muted" style="margin:4px 0">' + (left ? left + ' round-robin match' + (left === 1 ? '' : 'es') + ' left. Ranked by ranking points, then points scored; the top two meet in the finals.' : 'Finals: ' + g.div[g.final.a[0]] + ' vs ' + g.div[g.final.a[1]] + ', first to two wins.') + '</p>' : '') +
      (games ? '<table>' + games + '</table>' : '') +
      (g.champ != null ? '<p class="good" style="margin:6px 0 0">The ' + g.div[g.champ] + ' Division alliance are World Champions.</p>' : '');
  }

  function eventScreen() {
    const ev = G.state.event;
    if (!ev) return '<div class="card">No event in progress.</div>';
    const order = E.rankings(ev);
    const ranks = order.map((id, i) => { const t = E.team(ev, id), s = ev.stats[id]; return '<tr class="' + (t.isPlayer ? 'me' : '') + '"><td class="num">' + (i + 1) + '</td><td>' + tname(t) + '</td><td class="num">' + s.w + '-' + s.l + '-' + s.t + '</td><td class="num">' + s.rp + '</td><td class="num">' + (s.n ? E.avg(ev, id).toFixed(0) : '-') + '</td></tr>'; }).join('');
    let bracket = '';
    if (ev.alliances) {
      bracket = '<div class="card" style="margin-bottom:14px"><h3>Playoffs</h3>' + ev.alliances.map((a, i) => '<div class="tt ' + (a.includes('P') ? 'good' : '') + '" data-tip="' + e('Alliance ' + (i + 1) + '\n' + a.map((id) => { const t = E.team(ev, id); return t.num + ' ' + t.name + (t.isPlayer ? ' (you)' : ' · avg ' + E.avg(ev, id).toFixed(1)); }).join('\n')) + '"><span class="muted">A' + (i + 1) + '</span> ' + nums(ev, a) + (E.place(ev, i) ? ' <span class="muted">· ' + E.place(ev, i) + '</span>' : ev.bracket && ev.bracket.losses[i] ? ' <span class="muted">· lower bracket</span>' : '') + '</div>').join('') +
        '<table style="margin-top:8px">' + ev.bracket.played.map((p) => '<tr class="' + (ev.alliances[p.red].includes('P') || ev.alliances[p.blue].includes('P') ? 'me' : '') + '"><td>' + p.label.replace(' bracket · Match ', ' M') + '</td><td class="num right"><span class="' + (p.r > p.b ? 'good' : '') + '">A' + (p.red + 1) + ' ' + p.r + '</span> - <span class="' + (p.b > p.r ? 'good' : '') + '">' + p.b + ' A' + (p.blue + 1) + '</span></td></tr>').join('') + '</table>' +
        tip('Double elimination: an alliance is out after its second loss. The finals go on until one finalist has lost twice, so the upper-bracket winner can afford one loss there.') +
        (E.others(ev).length ? daVinci(ev) : '') + '</div>';
    }
    return '<div class="grid"><div class="card c8"><div class="muted">' + ev.name + (ev.division ? ' · ' + ev.division + ' Division (' + ev.teams.length + ' of ' + E.others(ev).reduce((n, o) => n + o.teams.length, ev.teams.length) + ' teams)' : ' · ' + ev.teams.length + ' teams') + '</div>' + eventMain(ev) + '</div>' +
      '<div class="c4">' + bracket + crewCard(ev) + '<div class="card" style="margin-bottom:14px"><h3>Rankings</h3><div style="max-height:380px;overflow:auto"><table><tr><th>#</th><th>Team</th><th>W-L-T</th><th>RP</th><th>Avg</th></tr>' + ranks + '</table></div></div>' +
      (ev.feed.length ? '<div class="card"><h3>Event feed</h3><ul class="news">' + ev.feed.slice().reverse().map((f) => '<li>' + e(f) + '</li>').join('') + '</ul></div>' : '') + '</div></div>';
  }

  /* ---------- Help ---------- */
  function help() {
    return '<div class="card help"><h2 style="margin-top:0">How to play</h2><p>You manage a robotics team across many seasons. Each turn is one week.</p>' +
      '<h2>Finding your way</h2><ul><li>The top bar has five sections, each with its pages in a second row: <b>HQ</b> (overview and inbox), <b>Robot</b> (build, skills, parts and shop, workshop), <b>Team</b> (students and mentors), <b>Program</b> (budget and sponsors, growth, alumni) and <b>Season</b> (calendar and game, rivals, offseason events, history). A section opens on the page you last used in it.</li><li><b>HQ</b> shows decisions to answer right there and lists what else needs attention this turn, with a button to the page that deals with it. The Build page has hours for everything, skills in progress included, so a normal turn is HQ, Build, Advance.</li><li>The <b>Tips</b> switch at the end of the tab bar shows or hides the explanations on every page. Tips are on in your first season.</li>' +
      '<li class="phone">On a phone the five sections sit in a bar at the bottom of the screen, and the pages of the section you are in sit under the header.</li></ul>' +
      '<p class="phone">' + btn('Tips: ' + (UI.tipsOn() ? 'on' : 'off'), 'tips', undefined, { cls: 'small' }) + ' <span class="muted">shows or hides the explanations on every page.</span></p>' +
      '<h2>The season</h2><ul><li><b>Offseason (' + D.MONTHS[0] + ' to ' + D.MONTHS[D.MONTHS.length - 1] + '):</b> one turn is a month. Raise money, pitch sponsors, bring on mentors, train students and buy parts at list price. Vendors launch new products in ' + D.MONTHS[D.VENDOR_MONTH] + '.</li><li><b>Kickoff (September):</b> the game is revealed and turns become weekly. Read the scoring: every game rewards different robots.</li>' +
      '<li><b>Build and compete:</b> Qualifiers in weeks ' + D.WEEKS.q1 + ' and ' + D.WEEKS.q2 + ' (or, in a league region, three meets and a League Tournament). Advance from either to your region\'s championship (week ' + D.WEEKS.regional + '), and from there to the World Championship (week ' + D.WEEKS.worlds + '). How many teams go on to Worlds depends on your region. Worlds runs as ' + D.WORLDS_DIVISIONS.length + ' divisions of ' + D.WORLDS_DIVISION_SIZE + ' teams, each with its own qualification matches and playoffs. The division winners then meet on the da Vinci field: a round robin where each plays every other once, then the top two play the finals, first to two wins. You keep improving the robot between events.</li></ul>' +
      '<h2>Building the robot</h2><ul><li>Each week the team has a pool of <b>hours</b>, shown as one bar. Split them between subsystem projects and other jobs by typing hours in.</li><li>Every project has a <b>standard number of hours</b>. Your efficiency in that discipline (skills, mentors, equipment, morale) decides how much of it one of your hours gets done.</li><li>Pick a <b>design concept</b> per subsystem. Simple concepts are cheap and fast but top out early. Advanced ones cost more money and work.</li>' +
      '<li>Every upgrade costs <b>reliability</b>. Spend hours on Test & Tune before an event or watch your robot die on the field.</li><li><b>Driver practice</b> makes cycles faster and penalties rarer.</li>' +
      '<li><b>At kickoff</b> the vendors release a <b>starter bot</b>: a kit that gives every subsystem you have not started a working level 1 in one week. Community teams also build a <b>Robot in 30 Hours</b> and post it; watch their builds or run your own weekend.</li>' +
      '<li>Join the <b>Open Alliance</b> (Season page) to post your build in public: a few hours each turn for less work on every subsystem, plus reputation and outreach.</li><li><b>Morale</b> scales how much every hour gets done. Buy a pizza night, a team outing or team shirts on the Team page, or set the Pace on the Build page to a light week (fewer hours, more morale) or overtime (more hours, less morale).</li></ul>' +
      '<h2>Parts and the inbox</h2><ul><li>Every upgrade is built from <b>parts</b>. Starting an upgrade uses what is in your inventory and buys the rest. Parts cost ' + Math.round(D.IN_SEASON_MARKUP * 100) + '% more once the season starts, and the shop can <b>sell out</b> of a part for a week, most often right after kickoff. Upgrades never wait for parts: anything the shop is out of comes from a second vendor at +' + Math.round(D.ALT_VENDOR.markup * 100) + '%. Stock up over the summer.</li><li>The <b>skill tree</b> on the Skills page is studied with team hours, in or out of season, and you can split hours across several skills at once. Skills are permanent: some make work go further, and the advanced design concepts cannot be built without theirs.</li><li><b>Offseason events</b> under Season → Offseason events are optional summer tournaments played with your <b>offseason robot</b>: rebuild last season\'s robot, or build one for an older game if you are new, in stages on the Build page. Sign up before the month they are held. A strong <b>Regional Championship</b> finish that misses Worlds can still earn a <b>Premier Event</b> invitation: a big summer capstone event with teams from many regions, played the next June or July with that season\'s robot. You pick one, and a team can go to Worlds or a Premier Event, never both. The <b>drivetrain</b> is the one subsystem you can start building before kickoff, and the Build page also lists one-off <b>summer projects</b> (a summer camp, a code library, a sponsor tour and more).</li><li><b>FLL feeder teams</b> under Program → Growth cost team hours each turn but add outreach and, after a season, send freshmen who already know robots.</li><li><b>Field kits</b> are this season\'s game elements to practise on. Preorder one on the Parts &amp; Shop page before kickoff; afterwards they cost ' + Math.round(D.FIELD_MARKUP * 100) + '% more and take ' + D.FIELD_DELAY + ' weeks to arrive.</li><li>Leftover parts carry over, and half of the parts on last year\'s robot are salvaged.</li><li>The <b>inbox</b> brings decisions: sponsor requests, breakdowns, student issues. You must answer them before the calendar moves on.</li></ul><h2>Events</h2><ul><li>Matches are 2 v 2: 30 seconds of autonomous, then two minutes of driving, with endgame tasks in the last 30 seconds.</li><li>Win = 2 ranking points, tie = 1. The number of playoff alliances depends on the field: 2 for up to 10 teams, 4 for 11 to 20, 6 for 21 to 40 and 8 for 41 to 64. The top-ranked teams become alliance captains and each picks one partner, in rank order. A captain can pick another captain; the captains below move up and the best unpicked team becomes the newest captain. A team that declines an invitation can still lead its own alliance but cannot be picked by anyone else.</li>' +
      '<li>Students who are not on the drive team form your <b>event crew</b>. Split them between scouts, who make your reports on other teams more accurate (their notes carry on to later events in the season, at half weight), and the pit, where each adds reliability. If you finish as a captain, the scouts recommend who to pick.</li><li>Playoffs are <b>double elimination</b>, one match at a time: lose once and you drop to the lower bracket, lose twice and you are out. Ties are replayed. In the finals the lower-bracket winner has to beat the upper-bracket winner twice.</li><li>You can watch a match, quick-sim it, or simulate every remaining qualification match at once and pick the event up at alliance selection.</li><li>Advancement goes to the Inspire Award winner, the winning and finalist alliances, the Think Award winner, then by rank. Nominate a mentor under Team → Mentors for the Compass Award. After a great season your students might have plans of their own for it. The <b>World Inspire Award</b> is the highest honour in the game and transforms your program. A great portfolio and outreach record can carry a team with an average robot.</li>' +
      '<li>Each robot plays a <b>role</b>: score, play defense or feed its partner. Every game has a strategy that wins it (see the scouts\' read at kickoff), and AI teams work it out over the season. As a playoff captain you give your partner orders.</li><li>Upgrades are built <b>Rush</b>, <b>Standard</b> or <b>Thorough</b>, and projects can hit setbacks that add rework. A practice robot keeps the competition robot fresh.</li>' +
      '<li>During a live match you can make <b>coach calls</b>: push for speed at the risk of breakdowns and penalties, play it safe, or send the robot to the endgame early.</li></ul>' +
      '<h2>The long game</h2><ul><li>Meeting your season goal brings a grant and reputation. Reputation unlocks better sponsors, mentors and recruits.</li><li>Reputation fades: every summer it loses ' + Math.round(D.REP.fade * 100) + '% of whatever is above ' + D.REP.floor + ', and gains get smaller the higher it is. Missing a top-tier goal costs more too.</li><li>Seniors graduate. Train the younger students before you need them.</li><li>The <b>program</b> grows in four tiers, from garage club to flagship program, as you build seasons, reputation and banners. Each tier brings school funding every season and a bigger roster. From the second tier you can start a <b>B team</b> under Program → Growth: it costs money and coaching hours, plays the autumn qualifier on its own and sends trained students up to the main team.</li><li><b>Alumni</b> stay in touch. Some years later they may come back as discounted mentors, judges, sponsors with a soft spot for you, fund drives, or coaches of a rival team.</li><li>The <b>robot wears out</b>: every match and hour of driving adds wear, which costs reliability and, when heavy, performance. Assign Maintenance hours to fix it. Before each event the robot goes through <b>inspection</b>: a fresh upgrade, a half-built project, low reliability or heavy wear raise the chance it misses your first match or two.</li></ul>' +
      '<h2>Save</h2><p>The game autosaves in this browser after every action. Download a copy to keep it safe, move it to another computer or browser, or go back to an earlier point later.</p><div class="row">' + btn('Download save file', 'exportSave', undefined, { cls: 'primary' }) + btn('Load from file', 'importSave') + btn('Delete save and return to menu', 'wipe') + '</div></div>';
  }

  /** An event's awards, naming who a Compass Award went to. */
  const awardNames = (s) => s.awards.map((a) => (a === 'Compass Award' && s.coachCompass ? 'Compass Award (Head Coach)' : a === 'Compass Award' && s.compassMentor ? 'Compass Award (' + e(s.compassMentor) + ')' : a));
  /** The moments the students made happen, for the season review. */
  function reviewHighlights(r) {
    const out = [];
    if (r.coachCompass) out.push('<div class="highlight compass">🧭 <b>Your students secretly nominated you for the Compass Award, and you won it</b> at the ' + e(r.coachCompass) + '.</div>');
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
        '<i style="left:' + ((i * 37) % 100) + '%;animation-delay:' + ((i * 0.13) % 2.4).toFixed(2) + 's;background:' + ['#ffd34d', '#ff8a3d', '#46c37b', '#3e7bfa', '#e5484d', '#d6409f'][i % 6] + '"></i>').join('');
      return '<div class="veil congrats-veil"><div class="confetti">' + confetti + '</div><div class="modal congrats ' + c.kind + '"><div class="congrats-icon">' + icon + '</div><h3>' + (c.hello ? e(c.hello) : 'Congratulations, ' + e(st.team.name) + '!') + '</h3>' +
        '<div class="gamename' + (c.kind === 'worldInspire' || c.kind === 'inspire' ? ' inspire' : c.kind === 'compass' ? ' compass' : c.kind === 'community' ? ' community' : '') + '">' + e(c.title) + '</div><div class="muted">' + e(c.event) + '</div>' +
        '<ul>' + c.lines.map((l) => '<li>' + e(l) + '</li>').join('') + '</ul>' +
        '<div class="row" style="margin-top:14px;justify-content:center">' + btn('Celebrate and carry on ▶', 'closeCongrats', undefined, { cls: 'primary big' }) + '</div></div></div>';
    }
    if (st.phase === 'review' && st.review) {
      const r = st.review;
      return '<div class="veil"><div class="modal"><h3>Season ' + st.season + ' review</h3>' + (r.inspire ? '<div class="gamename inspire">🌟 WORLD INSPIRE AWARD 🌟</div><p class="good">The highest honour in the sport. +25 reputation, a $15,000 windfall, every student\'s skills up, all sponsors renew and new ones come calling.</p>' : '') + (r.champion ? '<div class="gamename">🏆 WORLD CHAMPIONS</div>' : r.inspire ? '' : '<h2>' + e(st.team.name) + '</h2>') +
        '<table>' + (r.events.length ? r.events.map((x) => '<tr><td>' + x.name + '</td><td class="right">Rank ' + x.s.rank + '/' + x.s.of + ' · ' + x.s.result + (x.s.awards.length ? ' · ' + awardNames(x.s).join(', ') : '') + '</td></tr>').join('') : '<tr><td>No events played</td></tr>') + '</table>' +
        reviewHighlights(r) +
        '<p style="margin-top:12px"><b>Goal:</b> ' + r.goal + ' — ' + (r.met ? '<span class="good">met. Grant of ' + U.money(r.grant) + ', reputation +' + r.rep + '.</span>' : '<span class="bad">missed. Reputation ' + r.rep + '.</span>') + '</p>' +
        (r.fade ? '<p class="muted">Last year\'s results fade over the summer: reputation −' + r.fade + '. A program has to keep earning its name.</p>' : '') +
        '<p>Income ' + U.money(r.income) + ' · Spent ' + U.money(r.spent) + '</p>' +
        '<p>' + (r.graduating.length ? 'Graduating: ' + r.graduating.map(e).join(', ') + '.' : 'Nobody graduates this year.') + '</p>' +
        (r.graduating.length && r.knowhow && D.SKILLS.some((k) => C.has(k.id)) ? '<p class="muted">Know-how at risk as they leave (chance each learned skill slips a level): ' +
          Object.keys(D.BRANCHES).map((b) => { const x = r.knowhow[D.BRANCH_SKILL[b]] || 0; return D.BRANCHES[b] + ' <b class="' + (x >= 0.3 ? 'bad' : '') + '">' + Math.round(x * 100) + '%</b>'; }).join(' · ') + '. Mentors in a branch and a strong portfolio lower it.</p>' : '') +
        (st.mode === 'single' ? '<div class="gamename">Grade: ' + r.grade + '</div><p class="muted">Single season complete.</p>' + btn('Back to menu', 'endSingle', undefined, { cls: 'primary big' })
          : (st.season === D.CAREER_SEASONS ? '<p class="good">That completes the ' + D.CAREER_SEASONS + '-season career. You can keep playing: later seasons draw from all ten games.</p>' : '') +
            '<p class="muted">A new game means a new robot. Your students, equipment, mentors and design experience carry over.</p>' + btn('Start season ' + (st.season + 1) + ' ▶', 'nextSeason', undefined, { cls: 'primary big' })) + '</div></div>';
    }
    if (st.modal === 'kickoff') {
      const g = D.game(st.game);
      return '<div class="veil"><div class="modal"><h3>Kickoff · Season ' + st.season + '</h3><div class="gamename" style="color:' + g.color + '">' + g.name + '</div>' + gameInfo(g) +
        '<div class="row" style="margin-top:12px">' + btn('Plan the build ▶', 'closeKickoff', undefined, { cls: 'primary big' }) + '</div></div></div>';
    }
    return '';
  }

  const screens = { hq, inbox, build, skills, workshop, shop, team: () => team('students'), mentors: () => team('mentors'), program, growth, alumni: alumniPage,
    season: () => season('season'), rivals: () => season('rivals'), offseason: () => season('offseason'), history: () => season('history'), achievements: achievementsPage, event: eventScreen, help };

  UI.render = function () {
    if (!G.state) {
      app.innerHTML = menu();
      app.querySelectorAll('canvas[data-game]').forEach((cv) => V.preview(cv, D.game(cv.dataset.game)));
      return;
    }
    UI.tab = ALIAS[UI.tab] || UI.tab;
    if (!screens[UI.tab]) UI.tab = 'hq';
    if (UI.tab === 'event') { if (!G.state.event) UI.tab = 'hq'; else ensureNeed(); }
    const sec = sectionOf(UI.tab);
    if (sec) UI.last[sec.id] = UI.tab;
    document.body.classList.toggle('notips', !UI.tipsOn());
    document.body.classList.toggle('inmatch', !!UI.live);
    const toasts = (G.state.toasts || []).map((id) => D.ACHIEVEMENTS.find((x) => x.id === id)).filter(Boolean);
    G.state.toasts = [];
    app.innerHTML = (toasts.length ? '<div class="toasts">' + toasts.map((a) => '<div class="toast">🏅 <b>' + a.name + '</b><span>' + a.desc + '</span></div>').join('') + '</div>' : '') + top() + '<main>' + screens[UI.tab]() + '</main><footer>FTC Manager v' + G.VERSION + ' · unofficial fan project, not affiliated with <i>FIRST</i></footer>' + modal();
    if (UI.live) V.refresh();
  };

  /* ---------- actions ---------- */
  function finishMatch(match, m) {
    const res = M.result(m);
    E.complete(G.state.event, match, res);
    UI.result = { match, res, log: m.log };
    UI.need = null; UI.live = null; UI.liveDone = false;
  }
  const act = {
    diff(v) { UI.diff = v; },
    decide(v) { const [id, i] = v.split(':'); C.decide(id, +i); },
    part(v) { const [id, n] = v.split(':'); C.buyPart(id, +n); },
    kit(v) { C.buyKit(v); },
    fillIdle() { C.fillIdle(); },
    hotel(v) { C.bookHotel(v); },
    pit(v) { C.setPit(v); },
    inboxFilter(v) { UI.inboxFilter = v; },
    crew(v) { C.setScouts(+v); },
    offseason(v) { C.enterOffseason(v); },
    mode(v) { UI.mode = v; },
    game(v) { UI.game = v; },
    format(v) { UI.format = v; },
    region(v) { UI.region = v; },
    nominate(v) { C.nominate(+v); },
    perk(v) { C.buyPerk(v); },
    endSingle() { G.wipe(); G.state = null; },
    realTeam() {
      const num = (document.getElementById('realnum') || {}).value;
      UI.real = { status: 'loading', num: num };
      G.RealTeam.lookup(num).then((r) => {
        const loc = r.team.location || {};
        UI.real = { status: 'ok', num: num, team: r.team, region: r.region, profile: r.profile, place: [loc.city, loc.state, loc.country].filter(Boolean).join(', ') };
        UI.name = r.team.name.slice(0, 28); UI.num = r.team.number;
        if (r.region) UI.region = r.region;
        UI.diff = 'real';
        UI.render();
      }, (err) => { UI.real = { status: 'error', num: num, msg: err.message }; UI.render(); });
    },
    new() {
      const real = UI.diff === 'real' && UI.real && UI.real.profile;
      C.newGame({ name: UI.name.trim() || 'Robo Rookies', number: U.clamp(parseInt(UI.num, 10) || 12345, 1, 99999), difficulty: real ? 'normal' : UI.diff, profile: real ? UI.real.profile : null, mode: UI.mode, format: UI.format, region: UI.region, game: UI.game });
      UI.tab = 'hq';
    },
    continue() { if (G.load()) UI.tab = G.state.event ? 'event' : 'hq'; },
    exportSave() {
      const text = G.exportSave();
      if (!text) return false;
      const a = document.createElement('a'), st = G.state;
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'ftc-manager-' + st.team.number + '-season' + st.season + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return false;
    },
    importSave() { if (G.state && !confirm('Loading a file replaces the career you are playing now. Continue?')) return false; document.getElementById('savefile').click(); return false; },
    wipe() { if (confirm('Delete your saved career? This cannot be undone.')) { V.stop(); G.wipe(); G.state = null; Object.assign(UI, { need: null, live: null, result: null }); } },
    tab(v) { UI.tab = ALIAS[v] || v; },
    /** A top-bar section opens the page last used in it. */
    section(v) { const sec = SECTIONS.find((x) => x.id === v); UI.tab = UI.last[v] || sec.pages[0][0]; },
    tips() { try { localStorage.setItem(TIPS_KEY, UI.tipsOn() ? 'off' : 'on'); } catch (err) { /* private mode: no preference kept */ } },
    advance() {
      const st = G.state, free = C.hours() - C.used();
      if (st.phase !== 'review' && C.nextEvent() && free > 0 && !confirm(free + ' team hour' + (free === 1 ? ' is' : 's are') + ' unassigned this ' + C.turn() + '. Advance anyway?')) { UI.tab = 'build'; return; }
      if (C.pending()) { UI.tab = 'hq'; return; }
      const out = C.advanceWeek();
      if (out === 'event') UI.tab = 'event';
      else if (C.pending()) UI.tab = 'hq';
      else if (out === 'kickoff') UI.tab = 'build';
    },
    alloc(v) { const [id, d] = v.split(':'); C.setAlloc(id, +d); },
    allocMany(v) { v.split(',').forEach((x) => { const [id, d] = x.split(':'); C.setAlloc(id, +d); }); },
    workPace(v) { C.setPace(v); },
    morale(v) { C.boostMorale(v); },
    offbot() { C.startOffBot(); },
    pbot() { C.startPbot(); },
    effort(v) { const [id, k] = v.split(':'); C.setEffort(id, k); },
    buildStyle(v) { G.state.buildStyle = v; },
    buyShort() { C.buyShortfall(); },
    bteam() { C.startBTeam(); },
    closeBteam() { if (confirm('Fold the B team into the main team? Its students stop competing separately.')) C.closeBTeam(); },
    summer(v) { C.startSummer(v); },
    fll() { C.startFll(); },
    closeFll(v) { if (confirm('Fold this FLL team? The families will be disappointed (−1 reputation).')) C.closeFll(+v); },
    upgrade(v) { if (C.startUpgrade(v)) C.setAlloc(v, 10); },
    hireMentor(v) { C.invite(+v); },
    dismiss(v) { C.dismiss(+v); },
    pitch(v) { C.pitch(+v); },
    buy(v) { C.buy(v); },
    closeCongrats() { C.closeCongrats(); },
    coachMentor(v) { C.setMentorCoach(+v); },
    clearCoach() { C.clearMentorCoach(); },
    closeKickoff() { G.state.modal = null; UI.tab = 'build'; },
    nextSeason() { C.nextSeason(); UI.tab = 'hq'; },
    plan(v) { const [k, x] = v.split(':'); G.state.plan[k] = x; },
    watch() {
      const match = UI.need.match;
      UI.live = { match, m: E.build(G.state.event, match, G.state.plan) };
      UI.need = null; UI.liveDone = false;
      UI.render();
      V.start(UI.live.m, () => { UI.liveDone = true; UI.render(); });
      return false;
    },
    simQuals() {
      const ev = G.state.event;
      let need = UI.need, played = 0;
      while (need && need.need === 'match' && need.match.kind === 'qual') {
        const m = E.build(ev, need.match, G.state.plan);
        M.run(m);
        E.complete(ev, need.match, M.result(m));
        played++;
        need = E.advance(ev);
      }
      const s = ev.stats.P;
      UI.need = need; UI.result = null;
      UI.note = played + ' qualification match' + (played === 1 ? '' : 'es') + ' simulated. You are ' + s.w + '-' + s.l + '-' + s.t + ', ranked ' + (E.rankings(ev).indexOf('P') + 1) + ' of ' + ev.teams.length + '.';
    },
    quick() { const match = UI.need.match, m = E.build(G.state.event, match, G.state.plan); M.run(m); finishMatch(match, m); },
    speed(v) { V.speed = +v; },
    skip() { V.skip(); },
    pace(v) { const p = V.player(); if (p) p.plan.pace = v; },
    liveRole(v) { const p = V.player(); if (!p) return; p.plan.role = v; if (v !== 'defend' && p.state === 'defend') p.state = 'idle'; },
    partner(v) { G.state.partnerPlan = Object.assign({ role: 'auto', focus: 'high', end: 'normal' }, G.state.partnerPlan, { role: v }); },
    endnow() { const p = V.player(); if (p) p.endNow = true; },
    finishLive() { V.stop(); finishMatch(UI.live.match, UI.live.m); },
    next() { UI.result = null; },
    pick(v) { G.state.event.playerPick = v; UI.need = null; },
    invite(v) { G.state.event.inviteAnswer = v === '1'; UI.need = null; },
    starter() { C.buyStarter(); },
    joinOA() { C.joinOA(); },
    leaveOA() { if (!confirm('Leave the Open Alliance? It costs ' + D.OPEN_ALLIANCE.leaveRep + ' reputation.')) return false; C.leaveOA(); },
    leave() { C.finishEvent(); UI.need = null; UI.tab = 'hq'; },
  };

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-a]');
    if (!el || el.disabled) return;
    const fn = act[el.dataset.a];
    if (!fn) return;
    if (['watch', 'quick', 'pick', 'invite', 'leave', 'next'].includes(el.dataset.a)) UI.note = null;
    if (!G.state && document.getElementById('tn')) { UI.name = document.getElementById('tn').value; UI.num = document.getElementById('tnum').value; }
    const was = UI.tab;
    if (fn(el.dataset.v) === false) return;
    G.save();
    UI.render();
    if (UI.tab !== was) window.scrollTo(0, 0);
  });
  /* Hover cards: one floating box that follows whatever [data-tip] element the pointer is on. */
  const tipBox = document.createElement('div');
  tipBox.className = 'hovercard'; tipBox.hidden = true; document.body.appendChild(tipBox);
  document.addEventListener('mouseover', (ev) => {
    const el = ev.target.closest && ev.target.closest('[data-tip]');
    if (!el) { tipBox.hidden = true; return; }
    tipBox.textContent = el.dataset.tip; tipBox.hidden = false;
    const r = el.getBoundingClientRect(), w = tipBox.offsetWidth, h = tipBox.offsetHeight;
    tipBox.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left)) + 'px';
    tipBox.style.top = (r.bottom + 6 + h > window.innerHeight ? r.top - h - 6 : r.bottom + 6) + 'px';
  });
  document.addEventListener('scroll', () => { tipBox.hidden = true; }, true);
  document.addEventListener('change', (ev) => {
    if (ev.target.id === 'savefile') {
      const f = ev.target.files[0];
      ev.target.value = '';
      if (!f) return;
      f.text().then((text) => {
        const why = G.importSave(text);
        if (why) { alert(why); return; }
        V.stop(); Object.assign(UI, { need: null, live: null, result: null, note: null });
        UI.tab = G.state.event ? 'event' : 'hq';
        UI.render();
      });
      return;
    }
    const any = ev.target.closest('[data-c]');
    if (any && any.dataset.c === 'game') { UI.game = any.value; return; }
    if (any && any.dataset.c === 'hours') { C.setHours(any.dataset.v, any.value); G.save(); UI.render(); return; }
    if (any && any.dataset.c === 'role') { C.setRole(any.dataset.v, any.value); G.save(); UI.render(); return; }
    const el = ev.target.closest('[data-c="concept"]');
    if (!el) return;
    const sub = G.state.robot.subs[el.dataset.v];
    if (sub.level === 0 && !sub.active || confirm('Switch design concept? The subsystem drops to level ' + Math.floor(sub.level / 2) + ' and any project in progress is lost.')) C.setConcept(el.dataset.v, el.value);
    G.save();
    UI.render();
  });

  UI.render();
})(window.FTC);
