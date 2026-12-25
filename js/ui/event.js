/* FTC Manager — UI: the event screen: matches, alliance selection, playoffs and crew */
(function (G) {
  'use strict';
  const D = G.Data, C = G.Career, E = G.Event, V = G.MatchView, UI = G.UI, shared = G.UI.shared;
  const { btn, e, planSeg, seg, tip, tname } = G.UI.kit;

  /* ---------- Match screens ---------- */
  function ensureNeed() {
    if (G.state.event && !UI.need && !UI.live && !UI.result) { UI.need = E.advance(G.state.event); G.save(); }
  }
  function allianceCard(ev, ids, side) {
    return '<div class="al-card ' + (side ? 'b' : '') + '"><h3 class="' + (side ? 'bluec' : 'redc') + '">' + (side ? 'Blue' : 'Red') +
      ' alliance</h3>' + ids.map((id) => {
      const t = E.team(ev, id), s = E.stats(ev, id), sc = t.isPlayer ? null : E.scout(ev, id);
      return '<div style="margin:6px 0">' + tname(t) + (t.isPlayer ? ' <span class="tag a">you</span>' : '') + '<div class="muted">' + s.w + '-' +
        s.l + '-' + s.t + ' · avg ' + (s.n ? E.avg(ev, id).toFixed(0) + ' pts' : 'unknown') +
        (sc ? ' · scouted ' + sc.power + ' (auto ' + sc.auto + ', teleop ' + sc.tele + ', endgame ' + sc.end + ')' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function scoreHead(r, b, sub) {
    return '<div class="score"><div class="al r"><div class="pts" id="sc-r">' + r + '</div><div>' + sub[0] +
      '</div></div><div class="clock"><b id="clock">2:30</b><div class="muted" id="phase">READY</div></div><div class="al b"><div class="pts" id="sc-b">' +
      b + '</div><div>' + sub[1] + '</div></div></div>';
  }
  const nums = (ev, ids) => ids.map((id) => E.team(ev, id).num).join(' · ');
  function eventMain(ev) {
    const st = G.state, g = D.game(ev.game || st.game);
    if (UI.live) {
      const m = UI.live.match, p = V.player() || UI.live.m.robots.find((r) => r.isPlayer);
      return '<h2>' + m.label + '</h2>' + scoreHead(0, 0, [nums(ev, m.red), nums(ev, m.blue)]) + '<canvas id="field"></canvas>' +
        '<div class="row spread" style="margin:10px 0"><div class="row"><span class="muted">Speed</span>' +
        seg('speed', String(V.speed), [['1', '1×'], ['2', '2×'], ['4', '4×'], ['8', '8×']]) + btn('Skip to end', 'skip', undefined, { off: UI.liveDone }) + '</div>' +
        (UI.liveDone ? btn('Continue ▶', 'finishLive', undefined, { cls: 'primary' }) : '') + '</div>' +
        '<div class="row" style="margin-bottom:10px"><span class="muted">Coach calls</span>' +
        seg('pace', p.plan.pace, [['safe', 'Play it safe'], ['normal', 'Normal'], ['push', 'Push!']]) +
        seg('liveRole', p.plan.role || 'score', [['score', 'Score'], ['defend', 'Defend'], ['feed', 'Feed']]) +
        '<button id="endnow" data-a="endnow" disabled>Go for endgame now</button></div><ul class="mlog" id="mlog"></ul>';
    }
    if (UI.result) {
      const { match: m, res } = UI.result, side = m.red.includes('P') ? 0 : 1;
      const mine = side ? res.b : res.r, theirs = side ? res.r : res.b;
      const head = mine > theirs ? '<span class="good">Victory</span>' : mine < theirs ? '<span class="bad">Defeat</span>' : 'Tie';
      const row = (label, k) => '<tr><td class="right num">' + res.score[0][k] + '</td><th class="center">' + label + '</th><td class="num">' +
        res.score[1][k] + '</td></tr>';
      const contrib = (ids) => ids.map((id) => E.team(ev, id).num + ': ' + res.contrib[id] + ' pts').join(' · ');
      return '<h2>' + m.label + ' · ' + head + '</h2>' + scoreHead(res.r, res.b, [contrib(m.red), contrib(m.blue)]).replace('2:30', 'FINAL').replace('READY', '') +
        '<table>' + row('Autonomous', 'auto') + row('Teleop', 'tele') + row('Endgame', 'end') + row('Opponent penalties', 'pen') + '</table>' +
        '<ul class="mlog" style="margin-top:10px">' +
        UI.result.log.filter((l) => l.side >= 0).slice(-12).map((l) => '<li class="' + (l.side ? 'bluec' : 'redc') + '">' + e(l.text) + '</li>').join('') + '</ul>' +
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
      const roleRow = '<tr><td>Role</td><td>' + planSeg('role', Object.keys(D.MATCH_ROLES).map((k) => [k, D.MATCH_ROLES[k]])) +
        '<div class="muted">' + { score: 'Cycle and score like normal.', defend: 'In teleop, sit where their best scorer is headed and get in its way. Costs your own points and draws contact fouls.', feed: 'In teleop, collect and hand pieces to your partner, who then skips its own trips to collect.' }[st.plan.role] + '</div>' +
        '<div class="muted"><b>Scouts\' read on ' + g.name + ':</b> ' + e(g.note || '') + ' ' + readWord + '</div></td></tr>';
      const partnerRow = captain ? '<tr><td>Partner orders</td><td>' +
        seg('partner', st.partnerPlan.role, [['auto', 'Their call'], ['score', 'Score'], ['defend', 'Defend'], ['feed', 'Feed you']]) +
        '<div class="muted">You captain this alliance, so ' + E.team(ev, partnerId).num + ' takes your call.</div></td></tr>' : '';
      return note + '<h2>' + m.label + '</h2><p class="muted">You are on the <b class="' + (side ? 'bluec' : 'redc') + '">' +
        (side ? 'blue' : 'red') + '</b> alliance. Set the match plan, then watch or simulate.</p>' + shared.matchOdds(ev, m) +
        '<div class="vs">' + allianceCard(ev, m.red, 0) + allianceCard(ev, m.blue, 1) + '</div>' +
        '<h3 style="margin-top:14px">Match plan</h3><table>' +
        '<tr><td>Autonomous</td><td>' + planSeg('auto', [['safe', 'Safe'], ['std', 'Standard'], ['bold', 'Ambitious']]) +
        '<div class="muted">Ambitious routines score more but fail more often.</div></td></tr>' +
        '<tr><td>Scoring focus</td><td>' + planSeg('focus', [['high', g.high.name], ['mix', 'Mixed'], ['low', g.low.name]]) + '<div class="muted">' +
        (canHigh ? 'Your robot can reach the ' + g.high.name + '.' : '<span class="warn">Scoring ' + p.scorer + ' is below the ' + g.high.req +
          ' needed for the ' + g.high.name + '. You will score low.</span>') + '</div></td></tr>' +
        '<tr><td>Endgame</td><td>' + planSeg('end', [['early', 'Leave early'], ['normal', 'Normal'], ['late', 'Last second'], ['park', 'Just park']]) +
        '<div class="muted">Leaving late squeezes in more cycles but risks running out of time.</div></td></tr>' + roleRow + partnerRow + '</table>' +
        '<div class="row" style="margin-top:14px">' + btn('Watch match', 'watch', undefined, { cls: 'primary big' }) +
        btn('Quick sim', 'quick', undefined, { cls: 'big' }) +
        (m.kind === 'qual' ? btn(ev.type === 'meet' ? 'Sim the rest of the meet' : 'Sim to alliance selection', 'simQuals', undefined, { cls: 'big', title: 'Simulate every remaining qualification match with this match plan' }) : '') + '</div>';
    }
    if (need.need === 'pick') {
      const order = E.rankings(ev), recs = E.recommend(ev, need.options), acc = C.scoutAccuracy(ev.scouts);
      const cell = (v) => '<td class="num">' + (v == null ? '?' : v) + '</td>';
      return note + '<h2>Alliance selection</h2><p>You are captain of <b>Alliance ' + need.seed + '</b>. Pick your partner for the playoffs.</p>' +
        '<p class="muted">Sorted by your scouts\' recommendation. Scouting accuracy at this event: <b>' + acc + '%</b>' +
        (acc < 50 ? ', so treat these numbers with caution' : '') +
        '. Ratings are out of 100; "?" means nobody watched that team. Notes from earlier events this season count too, at half weight.</p>' +
        '<div class="scroll"><table><tr><th></th><th>Team</th><th>Rank</th><th>Record</th><th>Avg pts</th><th>Auto</th><th>Teleop</th><th>Endgame</th><th>Reliab.</th><th></th></tr>' +
        recs.map((r, i) => { const t = E.team(ev, r.id), s = ev.stats[r.id], sc = r.scout || {};
          return '<tr class="' + (i === 0 ? 'me' : '') + '"><td>' + (i < 3 ? '<span class="tag a">#' + (i + 1) + '</span>' : '') + '</td><td>' +
            tname(t) + (i < 3 ? '<div class="muted">' + r.reason + '</div>' : '') + '</td><td class="num">' + (order.indexOf(r.id) + 1) +
              '</td><td class="num">' + s.w + '-' + s.l + '-' + s.t + '</td><td class="num">' + E.avg(ev, r.id).toFixed(1) + '</td>' +
            cell(sc.auto) + cell(sc.tele) + cell(sc.end) +
              cell(sc.rel).replace('</td>', (sc.before && !sc.seen ? ' <span class="tag" title="From notes at earlier events">earlier</span>' : '') +
                  '</td>') + '<td class="right">' + btn('Pick', 'pick', r.id, { cls: 'small ' + (i === 0 ? 'primary' : '') }) +
                  '</td></tr>'; }).join('') + '</table></div>';
    }
    if (need.need === 'invite') {
      const t = E.team(ev, need.from), sc = E.scout(ev, need.from), st2 = ev.stats[need.from], order = E.rankings(ev);
      const myRank = order.indexOf('P') + 1, captainsLeft = ev.nAlliances - ev.sel.alliances.length;
      const higher = ev.sel.order.filter((id) => id !== 'P' && !(ev.declined || []).includes(id) &&
          ![].concat.apply([], ev.sel.alliances).includes(id) && id !== need.from && order.indexOf(id) < order.indexOf('P')).length;
      return note + '<h2>Alliance selection</h2><p><b>' + tname(t) + '</b>, captain of <b>Alliance ' + need.seed + '</b>, invites you to join them.</p>' +
        '<table style="max-width:560px"><tr><td>Their rank</td><td class="right num">' + (order.indexOf(need.from) + 1) + ' (' + st2.w + '-' + st2.l +
        '-' + st2.t + ')</td></tr><tr><td>Average points</td><td class="right num">' + E.avg(ev, need.from).toFixed(1) + '</td></tr>' +
        (sc ? '<tr><td>Scouted</td><td class="right">auto ' + sc.auto + ' · teleop ' + sc.tele + ' · endgame ' + sc.end + ' · reliability ' + sc.rel +
          '</td></tr>' : '<tr><td>Scouted</td><td class="right muted">Nobody watched them</td></tr>') + '</table>' +
        '<p class="muted" style="margin-top:10px">You are ranked ' + myRank +
        '. If you decline, no other alliance can pick you at this event, but you still become a captain if a captain\'s spot reaches you: ' +
        (higher < captainsLeft ? '<b>that looks likely</b>, with ' + higher + ' unpicked team' + (higher === 1 ? '' : 's') +
          ' ranked above you and ' + (captainsLeft - 1) + ' more captain spot' + (captainsLeft - 1 === 1 ? '' : 's') +
          ' after this one.' : '<b>that looks unlikely</b>, with ' + higher + ' unpicked teams ranked above you and ' + (captainsLeft - 1) +
          ' captain spots left. Declining probably means sitting out the playoffs.') + '</p>' +
        '<div class="row" style="margin-top:14px">' + btn('Accept', 'invite', '1', { cls: 'primary big' }) + btn('Decline', 'invite', '0', { cls: 'big' }) + '</div>';
    }
    const s = ev.summary;
    if (ev.type === 'meet') return note + '<h2>' + ev.name + ' complete</h2><table><tr><td>Record at this meet</td><td class="right"><b>' + s.record +
      '</b></td></tr><tr><td>League standing</td><td class="right"><b>' + s.rank + '</b> of ' + s.of + '</td></tr></table>' +
      '<p class="muted" style="margin-top:10px">League meets have no playoffs or awards. Your standing carries into the League Tournament.</p><div class="row" style="margin-top:14px">' +
      btn('Pack up and head home ▶', 'leave', undefined, { cls: 'primary big' }) + '</div>';
    if (ev.type === 'offseason') return note + '<h2>' + ev.name + ' complete</h2><table><tr><td>Qualification rank</td><td class="right"><b>' +
      s.rank + '</b> of ' + s.of + ' (' + s.record + ')</td></tr><tr><td>Playoffs</td><td class="right"><b>' + s.result + '</b></td></tr></table>' +
      '<p class="muted" style="margin-top:10px">' +
      (ev.premier ? 'A Premier Event finish earns reputation (more the further you go) and the drive team comes home with practice and experience. There are no judged awards in this game\'s version.' : 'Offseason events have no judged awards and nothing rides on them, but the drive team gains practice and experience.') +
      '</p><div class="row" style="margin-top:14px">' + btn('Pack up and head home ▶', 'leave', undefined, { cls: 'primary big' }) + '</div>';
    const wi = ev.type === 'worlds' && s.awards.includes('Inspire Award');
    return note + (wi ? '<div class="gamename inspire">🌟 WORLD INSPIRE AWARD 🌟</div><p class="good">The judges name ' + e(G.state.team.name) +
        ' the best all-round team in the world. This changes everything for the program.</p>' : '') + '<h2>' + ev.name +
        ' complete</h2><table><tr><td>Qualification rank</td><td class="right"><b>' + s.rank + '</b> of ' + s.of + ' (' + s.record +
        ')</td></tr><tr><td>Playoffs</td><td class="right"><b>' + s.result + '</b></td></tr>' +
      '<tr><td>Awards</td><td class="right">' + (s.awards.length ? '<b>' + s.awards.join(', ') + '</b>' : 'None') + '</td></tr>' +
      (ev.type !== 'worlds' ? '<tr><td>Advancement</td><td class="right">' +
        (s.advanced ? '<b class="good">Advanced!</b>' : s.premier ? '<b class="good">Premier Event invitation</b> (pick one next summer)' : 'Did not advance') +
        '</td></tr>' : '') + '</table>' +
      '<h3 style="margin-top:14px">Event awards</h3><table>' +
      ev.awards.map((a) => '<tr><td>' + a.name + '</td><td>' + tname(E.team(ev, a.id)) + '</td></tr>').join('') + '</table>' +
      '<div class="row" style="margin-top:14px">' + btn('Pack up and head home ▶', 'leave', undefined, { cls: 'primary big' }) + '</div>';
  }

  /* ---------- Side column ---------- */
  /** The team's pit spot: picked by teams that volunteer and do outreach, assigned otherwise. */
  function pitRow(ev) {
    if (!ev.pit || !D.PITS[ev.pit]) return '';
    const P = D.PITS[ev.pit];
    if (!ev.pitPicked || ev.crewLocked) return '<h3 style="margin-top:12px">Pit spot</h3><p style="margin:0"><b>' + P.name +
      '</b> <span class="muted">· ' + P.desc + (ev.pitPicked ? '' : ' Assigned: teams with an outreach record of ' + D.PIT_PICK.outreach +
        ' or more pick their own.') + '</span></p>';
    return '<h3 style="margin-top:12px">Pit spot · you pick</h3>' + seg('pit', ev.pit, Object.keys(D.PITS).map((k) => [k, D.PITS[k].name])) +
      '<p class="muted" style="margin:6px 0 0">' + P.desc + ' Your volunteering earned an early pick.</p>';
  }
  function crewCard(ev) {
    const pool = C.crewPool(), sc = C.eventScouts(), lock = ev.crewLocked;
    return '<div class="card" style="margin-bottom:14px"><h3>Event crew</h3><div class="row spread"><span><b>' + sc + '</b> scouting · <b>' +
      (pool - sc) + '</b> in the pit</span>' +
      '<span class="step">' + btn('−', 'crew', -1, { off: lock || sc <= 0, title: 'Move a scout to the pit' }) +
      btn('+', 'crew', 1, { off: lock || sc >= pool, title: 'Send a pit crew member to scout' }) + '</span></div>' +
      '<table style="margin-top:6px"><tr><td>Scouting accuracy</td><td class="right num"><b>' + C.scoutAccuracy(sc) +
      '%</b></td></tr><tr><td>Pit crew</td><td class="right num"><b>+' + C.pitBonus() + '</b> reliability</td></tr></table>' +
      '<p class="muted" style="margin-top:6px">' + (lock ? 'Locked in for this event.' : 'Set before your first match; it stays for the event.') +
      ' The ' + pool + ' students not on the drive team make up the crew.</p>' + pitRow(ev) + '</div>';
  }
  /** The da Vinci field at Worlds: division winners in a round robin, then the top two in the finals. */
  function daVinci(ev) {
    const g = ev.grand, h = '<h3 style="margin-top:12px">da Vinci field: division winners</h3>';
    // Saves from before the round robin keep their old finals until the da Vinci field restarts.
    if (!g || !g.table) return h + '<p class="muted" style="margin:0">Once all ' + (E.others(ev).length + 1) +
      ' divisions finish, their winning alliances meet on the da Vinci field, records reset: a round robin where every alliance plays every other once, then the top two play the finals, first to two wins.</p>';
    const me = (i) => g.teams[i].includes('P');
    const rows = E.grandOrder(g).map((i, k) => '<tr class="' + (me(i) ? 'me' : '') + '"><td class="num">' + (k + 1) + '</td><td>' + g.div[i] +
        ' <span class="muted">' + nums(ev, g.teams[i]) + '</span></td><td class="num">' + g.table[i].w + '-' + g.table[i].l + '-' + g.table[i].t +
        '</td><td class="num">' + g.table[i].rp + '</td></tr>').join('');
    const left = g.rr.length - g.ri;
    const games = g.played.slice().reverse().slice(0, 10).map((p) => '<tr class="' + (me(p.a) || me(p.c) ? 'me' : '') + '"><td>' +
        (p.fin ? p.label.replace('da Vinci finals', 'Finals') : 'RR') + '</td><td class="num right"><span class="' + (p.r > p.b ? 'good' : '') +
        '">' + g.div[p.a] + ' ' + p.r + '</span> - <span class="' + (p.b > p.r ? 'good' : '') + '">' + p.b + ' ' + g.div[p.c] + '</span></td></tr>').join('');
    return h + (g.rr.length ? '<table><tr><th>#</th><th>Division</th><th>W-L-T</th><th>RP</th></tr>' + rows + '</table>' +
        '<p class="muted" style="margin:4px 0">' +
        (left ? left + ' round-robin match' + (left === 1 ? '' : 'es') +
          ' left. Ranked by ranking points, then points scored; the top two meet in the finals.' : 'Finals: ' + g.div[g.final.a[0]] + ' vs ' +
          g.div[g.final.a[1]] + ', first to two wins.') + '</p>' : '') +
      (games ? '<table>' + games + '</table>' : '') +
      (g.champ != null ? '<p class="good" style="margin:6px 0 0">The ' + g.div[g.champ] + ' Division alliance are World Champions.</p>' : '');
  }

  /* ---------- The page ---------- */
  function eventScreen() {
    const ev = G.state.event;
    if (!ev) return '<div class="card">No event in progress.</div>';
    const order = E.rankings(ev);
    const ranks = order.map((id, i) => { const t = E.team(ev, id), s = ev.stats[id]; return '<tr class="' + (t.isPlayer ? 'me' : '') +
          '"><td class="num">' + (i + 1) + '</td><td>' + tname(t) + '</td><td class="num">' + s.w + '-' + s.l + '-' + s.t + '</td><td class="num">' +
          s.rp + '</td><td class="num">' + (s.n ? E.avg(ev, id).toFixed(0) : '-') + '</td></tr>'; }).join('');
    const prep = shared.prepCards(ev);
    let bracket = '';
    if (ev.alliances) {
      bracket = '<div class="card" style="margin-bottom:14px"><h3>Playoffs</h3>' +
        ev.alliances.map((a, i) => '<div class="tt ' + (a.includes('P') ? 'good' : '') + '" data-tip="' +
          e('Alliance ' + (i + 1) + '\n' + a.map((id) => { const t = E.team(ev, id); return t.num + ' ' + t.name +
                  (t.isPlayer ? ' (you)' : ' · avg ' + E.avg(ev, id).toFixed(1)); }).join('\n')) + '"><span class="muted">A' + (i + 1) + '</span> ' +
                  nums(ev, a) + (E.place(ev, i) ? ' <span class="muted">· ' + E.place(ev, i) + '</span>' : ev.bracket &&
                      ev.bracket.losses[i] ? ' <span class="muted">· lower bracket</span>' : '') + '</div>').join('') +
        '<table style="margin-top:8px">' + ev.bracket.played.map((p) => '<tr class="' +
          (ev.alliances[p.red].includes('P') || ev.alliances[p.blue].includes('P') ? 'me' : '') + '"><td>' +
          p.label.replace(' bracket · Match ', ' M') + '</td><td class="num right"><span class="' + (p.r > p.b ? 'good' : '') + '">A' + (p.red + 1) +
          ' ' + p.r + '</span> - <span class="' + (p.b > p.r ? 'good' : '') + '">' + p.b + ' A' + (p.blue + 1) + '</span></td></tr>').join('') + '</table>' +
        tip('Double elimination: an alliance is out after its second loss. The finals go on until one finalist has lost twice, so the upper-bracket winner can afford one loss there.') +
        (E.others(ev).length ? daVinci(ev) : '') + '</div>';
    }
    return '<div class="grid"><div class="c8">' + (UI.live || UI.result || ev.crewLocked ? '' : prep) + '<div class="card" style="margin-bottom:14px"><div class="muted">' + ev.name +
      (ev.division ? ' · ' + ev.division + ' Division (' + ev.teams.length + ' of ' +
        E.others(ev).reduce((n, o) => n + o.teams.length, ev.teams.length) + ' teams)' : ' · ' + ev.teams.length + ' teams') + '</div>' + eventMain(ev) + '</div>' + (!UI.live && !UI.result && ev.crewLocked ? prep : '') + '</div>' +
      '<div class="c4">' + bracket + crewCard(ev) + shared.forecastCard(ev) +
      '<div class="card" style="margin-bottom:14px"><h3>Rankings</h3><div style="max-height:380px;overflow:auto"><table><tr><th>#</th><th>Team</th><th>W-L-T</th><th>RP</th><th>Avg</th></tr>' +
      ranks + '</table></div></div>' +
      (ev.feed.length ? '<div class="card"><h3>Event feed</h3><ul class="news">' +
        ev.feed.slice().reverse().map((f) => '<li>' + e(f) + '</li>').join('') + '</ul></div>' : '') + '</div></div>';
  }

  Object.assign(shared, { ensureNeed, eventScreen });
})(window.FTC);
