/* FTC Manager — UI: the Season pages: calendar, rivals, offseason events, history and achievements */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, M = G.Match, shared = G.UI.shared;
  const { bar, btn, e, tip, tname } = G.UI.kit;

  /* ---------- Calendar, game and rivals ---------- */
  function gameInfo(g) {
    return '<p>' + g.tagline + '</p><div class="scroll"><table>' +
      '<tr><th>Autonomous (0:30)</th><td>Leave or park: <b>+' + g.autoLeave + '</b>.' +
      (g.autoBonus ? ' ' + g.autoBonus.name + ': <b>+' + g.autoBonus.pts + '</b> (Auto ' + g.autoBonus.req + '+).' : '') + '</td></tr>' +
      '<tr><th>' + g.low.name + '</th><td><b>' + g.low.pts + '</b> per ' + g.element + ' (<b>' + M.autoPts(g, g.low) +
      '</b> in auto). Any robot can score here.</td></tr>' +
      '<tr><th>' + g.high.name + '</th><td>' + (g.high.pts ? '<b>' + g.high.pts + '</b> per ' + g.element + ' (<b>' + M.autoPts(g, g.high) +
        '</b> in auto).' : 'Counts toward the bonus below.') + ' Needs Scoring ' + g.high.req + '+.</td></tr>' +
      (g.set ? '<tr><th>Bonus</th><td>Every ' + g.set.size + ' ' + g.elements + ' your alliance scores: ' + g.set.name + ', <b>+' + g.set.bonus +
        '</b>.</td></tr>' : '') +
      g.end.map((x, i) => '<tr><th>' + (i ? '' : 'Endgame (last 0:30)') + '</th><td>' + x.name + ': <b>+' + x.pts + '</b>' +
        (x.req ? ' (Endgame ' + x.req + '+)' : '') + '</td></tr>').join('') +
      '</table></div><p class="muted" style="margin-top:8px">Scouting notes: ' + g.keys.join('. ') + '.</p>' +
      (g.note ? '<p class="muted">Strategy read: ' + g.note + ' Teams work this out over the season, so getting it right early is an edge.</p>' : '') +
      (g.note ? '<p class="muted">' + g.note + '</p>' : '') + (g.real ? '<p class="muted">A simplified model of the ' + C.yearLabel(g.year) + ' game.</p>' : '');
  }
  /** The Open Alliance: build in public, learn from everyone else who does. */
  function oaCard() {
    const st = G.state, O = D.OPEN_ALLIANCE;
    return '<div class="card c12"><div class="row spread"><h3>Open Alliance</h3>' + (st.openAlliance ? '<span class="tag a">Member</span>' : '') + '</div>' +
      '<p>Open Alliance teams post their build in public all season: CAD, code, what worked and what didn\'t. Members learn from each other\'s threads.</p>' +
      '<p class="muted">Costs ' + O.hoursWeek + ' h a week (' + O.hoursMonth +
      ' a month in the offseason) for the write-ups. Gives every subsystem −' + Math.round(O.work * 100) +
      '% work, plus reputation and outreach each turn. Leaving costs ' + O.leaveRep + ' reputation.</p>' +
      (st.openAlliance ? btn('Leave the Open Alliance', 'leaveOA', undefined, { cls: 'small' }) : btn('Join the Open Alliance', 'joinOA', undefined, { cls: 'primary' })) + '</div>';
  }
  function offCard() {
    const st = G.state;
    const row = (info) => {
      const o = st.offseason.find((x) => x.id === info.id), why = C.offLocked(info.id), s = o && o.summary;
      return '<tr><td><b>' + info.name + '</b><div class="muted">' + (info.place ? info.place + ' · ' + info.size + ' teams · ' : '') + info.desc +
        '</div></td><td>' + D.MONTHS[info.month] + '</td><td class="num">' + U.money(info.fee) + '</td><td class="right">' +
        (s ? 'Rank ' + s.rank + '/' + s.of + ' · ' +
          s.result : !why ? btn('Sign up', 'offseason', info.id, { cls: 'small primary' }) : '<span class="tag ' + (why === 'Registered' ? 'a' : '') +
          '">' + why + '</span>') + '</td></tr>';
    };
    const rows = D.OFFSEASON.map(row).join('');
    const premier = C.premierInvited() ? '<div class="card c12 hl"><h3>Premier Events · you are invited</h3><p>Your result at the ' +
      e(st.premierInvite.from) + ' earned a spot at one Premier Event: a capstone event with teams from many regions, played like the offseason events with last season\'s robot. Pick one; the fee covers more than entry.</p><div class="scroll"><table><tr><th>Event</th><th>Month</th><th>Fee</th><th></th></tr>' +
        D.PREMIER.map(row).join('') + '</table></div></div>' : '';
    return premier + '<div class="card c12"><h3>Offseason events</h3><div class="scroll"><table><tr><th>Event</th><th>Month</th><th>Entry</th><th></th></tr>' +
      rows + '</table></div>' +
      tip('Played in ' + D.game(C.offGame()).name +
          ' with your offseason robot (build or rebuild it on the Build page) and this year\'s drive team. Sign up before the month it is held; you can register while a stage is still being built, but if the robot is not finished by then the team withdraws and loses the entry fee. Each one costs a weekend of team hours and gives the drive team practice and experience; a win hangs a banner.') + '</div>';
  }
  function season(part) {
    const st = G.state, next = C.nextEvent();
    const cal = st.calendar.map((c) => {
      const s = c.summary, off = c.need && !st.flags[c.need] && !c.done;
      return '<div class="' + (c === next ? 'next' : off ? 'off' : '') + '"><div class="muted">Week ' + c.week + '</div><b>' + c.name + '</b><div class="muted">' +
        (s ? 'Rank ' + s.rank + '/' + s.of + ' · ' + s.record + '<br>' + s.result + (s.awards.length ? '<br>' + s.awards.join(', ') : '') +
          (s.advanced ? '<br><span class="good">Advanced</span>' : '')
          : off ? 'Must qualify' : 'Entry ' + U.money(C.eventFee(c))) + '</div></div>';
    }).join('');
    const grade = (r) => (r >= 78 ? 'A+' : r >= 66 ? 'A' : r >= 54 ? 'B' : r >= 42 ? 'C' : r >= 30 ? 'D' : 'E');
    const rivals = st.world.teams.slice().sort((a, b) => b.rating - a.rating).slice(0, 30).map((t) => '<tr><td>' + tname(t) + '</td><td>' +
        grade(t.rating) + '</td><td>' + (t.qr ? '<span class="tag a">Regional</span>' : '') + '</td></tr>').join('');
    const hist = st.history.slice().reverse().map((h) => '<tr><td>Season ' + h.season + '</td><td>' + D.game(h.game).name + '</td><td>' +
        h.events.map((x) => x.name.replace(' Championship', '') + ': ' + x.s.result).join(' · ') + (h.champion ? ' 🏆' : '') +
        (h.inspire ? ' 🌟 World Inspire' : '') + (h.coachCompass ? ' 🧭 Coach Compass' : '') + '</td><td>' +
        (h.met ? '<span class="good">Goal met</span>' : '<span class="muted">Goal missed</span>') + '</td></tr>').join('');
    const page = {
      season: () => '<div class="card c12"><h3>Season ' + st.season + ' (' + C.yearLabel(st.year) + ') calendar' +
      (C.region().id === 'home' ? '' : ' · ' + C.region().name + ' (' + (C.region().format === 'league' ? 'league' : 'qualifiers') + ', ' +
        C.region().worlds + ' Worlds spots)') + '</h3><div class="timeline"><div class="' + (st.kickoff ? '' : 'next') +
        '"><div class="muted">September</div><b>Kickoff</b><div class="muted">' + (st.kickoff ? D.game(st.game).name : 'Game reveal') +
        '</div></div>' + cal + '</div></div>' + '<div class="card c12"><h3>The game</h3>' +
        (st.kickoff ? '<h2>' + D.game(st.game).name + '</h2>' + gameInfo(D.game(st.game)) : '<p class="muted">Revealed at kickoff.</p>') + '</div>' + oaCard(),
      rivals: () => '<div class="card c12"><h3>Top programs in ' + (C.region().id === 'home' ? 'your region' : C.region().name) +
      '</h3><div class="scroll"><table><tr><th>Team</th><th>Strength</th><th></th></tr>' + rivals + '</table></div></div>',
      offseason: () => offCard(),
      history: () => charts() + '<div class="card c12"><h3>Banners</h3>' +
      (st.banners.length ? bannerWall() : '<p class="muted">Win an event, the Inspire Award (a World Inspire Award is the biggest prize in the game) or the Compass Award to hang a banner here.</p>') +
      '</div>' + (hist ? '<div class="card c12"><h3>Team history</h3><div class="scroll"><table>' + hist + '</table></div></div>' : ''),
    }[part || 'season'];
    return '<div class="grid">' + page() + '</div>';
  }

  /* ---------- History ---------- */
  /** Line chart of one series from the season trend, with a marker at each new season. */
  function lineChart(label, key, fmt, color, lo) {
    const pts = (G.state.trend || []).filter((x) => x[key] != null);
    if (pts.length < 2) return '<div class="chart"><h3>' + label + '</h3><p class="muted">Play a few turns to see it.</p></div>';
    const W = 560, H = 160, padL = 46, padB = 18, vals = pts.map((x) => x[key]);
    const min = lo != null ? lo : Math.min.apply(null, vals), max = Math.max.apply(null, vals.concat([min + 1]));
    const X = (i) => padL + i / (pts.length - 1) * (W - padL - 8), Y = (v) => 8 + (1 - (v - min) / (max - min)) * (H - padB - 8);
    const seasons = pts.map((x, i) => [x.s, i]).filter((x, i, a) => i === 0 || a[i - 1][0] !== x[0]);
    return '<div class="chart"><h3>' + label + '</h3><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + label + ' over time">' +
      [min, (min + max) / 2, max].map((v) => '<line x1="' + padL + '" x2="' + (W - 8) + '" y1="' + Y(v) + '" y2="' + Y(v) +
        '" class="grid"/><text x="' + (padL - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + fmt(v) + '</text>').join('') +
      seasons.map(([s, i]) => '<line x1="' + X(i) + '" x2="' + X(i) + '" y1="8" y2="' + (H - padB) + '" class="sep"/><text x="' + (X(i) + 3) +
        '" y="' + (H - 4) + '">S' + s + '</text>').join('') +
      '<polyline fill="none" stroke="' + color + '" stroke-width="2.5" points="' + pts.map((x, i) => X(i).toFixed(1) + ',' + Y(x[key]).toFixed(1)).join(' ') + '"/>' +
      '<circle cx="' + X(pts.length - 1) + '" cy="' + Y(vals[vals.length - 1]) + '" r="4" fill="' + color + '"/></svg>' +
      '<div class="muted">Now ' + fmt(vals[vals.length - 1]) + ' · high ' + fmt(Math.max.apply(null, vals)) + '</div></div>';
  }
  function charts() {
    const st = G.state, seasons = st.history.filter((h) => h.power != null);
    const bars = seasons.length ? '<div class="chart"><h3>Robot by season</h3>' +
      seasons.map((h) => '<div class="stat"><span>S' + h.season + ' ' + D.game(h.game).name + '</span>' + bar(h.power, 'b') +
        '<b class="num right">' + h.power + '</b></div>').join('') +
      '<div class="muted">Average of the five subsystem stats at the end of each season.</div></div>' : '';
    return '<div class="card c12"><h3>Trends</h3><div class="charts">' + lineChart('Reputation', 'rep', (v) => Math.round(v), '#f57e25', 0) +
      lineChart('Budget', 'money', (v) => U.money(v), '#46c37b') + lineChart('Robot strength', 'power', (v) => Math.round(v), '#3e7bfa') + bars + '</div></div>';
  }
  /** The banner wall, one row per season, newest first. */
  function bannerWall() {
    const st = G.state, seasons = [];
    st.banners.forEach((b) => { if (!seasons.includes(b.season)) seasons.push(b.season); });
    const banner = (b) => '<div class="banner' + (b.epic ? ' epic' : '') + (b.compass ? ' compass' : '') + (b.community ? ' community' : '') + '">' +
      (b.compass ? '<i class="banner-icon">🧭</i>' : b.community ? '<i class="banner-icon">🏘️</i>' : '') + '<b>' + e(b.text) + '</b>' +
      (b.who ? '<span class="who">' + e(b.who) + '</span>' : '') + '<span>' + e(b.sub) + '</span></div>';
    return seasons.sort((a, b) => b - a).map((n) => {
      const h = n === st.season ? { year: st.year, game: st.game } : st.history.find((x) => x.season === n) || {};
      const list = st.banners.filter((b) => b.season === n);
      return '<div class="banner-season"><div class="banner-season-head"><b>Season ' + n + '</b>' + (h.year ? ' · ' + C.yearLabel(h.year) : '') +
        (h.game && (n !== st.season || st.kickoff) ? ' · ' + D.game(h.game).name : '') +
        '<span class="muted"> · ' + list.length + ' banner' + (list.length === 1 ? '' : 's') + '</span></div><div class="banners">' +
        list.map(banner).join('') + '</div></div>';
    }).join('');
  }

  /* ---------- Achievements ---------- */
  /** Achievements: this career's, and those from other careers in this browser. */
  function achievementsPage() {
    const st = G.state, mine = st.achievements || {}, ever = C.achievementsEver();
    const got = D.ACHIEVEMENTS.filter((a) => mine[a.id]).length;
    return '<div class="grid"><div class="card c12"><h3>Achievements · ' + got + ' of ' + D.ACHIEVEMENTS.length +
      ' this career</h3><div class="achs">' + D.ACHIEVEMENTS.map((a) => {
      const m = mine[a.id], v = ever[a.id];
      return '<div class="ach ' + (m ? 'got' : v ? 'ever' : '') + '"><span class="ach-icon">' + (m ? '🏅' : v ? '🎖️' : '🔒') + '</span><div><b>' +
        a.name + '</b><div class="muted">' + a.desc + '</div><div class="muted">' +
        (m ? 'Season ' + m.season + ', ' + m.date : v ? 'Earned in another career' : 'Not yet') + '</div></div></div>';
    }).join('') + '</div>' + tip('Achievements are kept in this browser across careers too: ones earned in another career show a medal of their own.') + '</div></div>';
  }

  Object.assign(shared, { achievementsPage, gameInfo, season });
})(window.FTC);
