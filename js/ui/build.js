/* FTC Manager — UI: the Build page: the plan, projects and advice */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, shared = G.UI.shared;
  const { bar, btn, e, pips, relCls, seg, stat, tip } = G.UI.kit;

  /* ---------- Hours ---------- */
  function stepper(id) {
    const st = G.state, n = st.alloc[id] || 0, lock = C.locked(id);
    if (lock) return '<span class="muted">' + lock + '</span>';
    return '<span class="step">' + btn('−', 'alloc', id + ':-5', { off: n <= 0, title: 'Remove 5 hours' }) +
      '<input class="hrs" type="number" min="0" step="1" inputmode="numeric" aria-label="Hours" data-c="hours" data-v="' + id + '" value="' + n +
      '"><span class="muted">h</span>' +
      btn('+', 'alloc', id + ':5', { off: C.used() >= C.hours(), title: 'Add 5 hours' }) + '</span>';
  }
  const ACT_COLORS = { pbot: '#b5835a', maintain: '#6c8ebf', research: '#ffffff', summer: '#e0a458', offbot: '#c86b3c', drive: '#f57e25', intake: '#f0c33d', scorer: '#e5484d', endgame: '#d6409f', software: '#8e6cf0', test: '#3e7bfa', practice: '#2bb8c4', portfolio: '#46c37b', outreach: '#9bd44a', fundraise: '#c9a36b', training: '#9aa5b8' };
  const actName = (id) => (id === 'research' ? 'Skill Development' : id === 'summer' ? 'Summer projects' : id === 'offbot' ? 'Offseason robot' : id === 'pbot' ? 'Practice robot' : (D.sub(id) ||
        D.ACTS.find((a) => a.id === id)).name);
  /** The week's team hours as one stacked bar, a segment per job. */
  function hoursBar(legend) {
    const st = G.state, total = C.hours() || 1, free = C.hours() - C.used();
    const hrs = (id) => (id === 'research' ? C.studyHours() : id === 'summer' ? Object.keys(st.alloc).reduce((a, k) => a +
          (C.summerOf(k) ? st.alloc[k] : 0), 0) : st.alloc[id] || 0);
    const ids = Object.keys(ACT_COLORS).filter((id) => hrs(id) > 0);
    return '<div class="hbar" role="img" aria-label="Team hours this ' + C.turn() + '">' +
      ids.map((id) => '<i style="width:' + hrs(id) / total * 100 + '%;background:' + ACT_COLORS[id] + '" title="' + actName(id) + ': ' + hrs(id) +
        ' h">' + (hrs(id) / total > 0.07 ? hrs(id) + 'h' : '') + '</i>').join('') +
      (free > 0 ? '<i class="free" style="width:' + free / total * 100 + '%" title="Idle: ' + free + ' h">' +
        (free / total > 0.1 ? free + 'h idle' : '') + '</i>' : '') + '</div>' +
      (legend ? '<div class="hlegend">' + ids.map((id) => '<span><i style="background:' + ACT_COLORS[id] + '"></i>' + actName(id) + ' ' + hrs(id) +
          ' h</span>').join('') + (free > 0 ? '<span><i class="free"></i>Idle ' + free + ' h</span>' : '') + '</div>' : '');
  }
  const projHours = (id) => { const std = C.baseHours(id), mine = C.levelWork(id); return mine < std ? mine + ' h (standard ' + std + ' h)' : std + ' h project'; };

  /* ---------- Advice ---------- */
  function adviceCard() {
    const a = G.Advice && G.Advice.get();
    if (!a) return '';
    const icon = { warn: '⚠️', best: '⭐', good: '✅', idea: '💡' };
    const idle = a.items.filter((x) => x.idle), items = idle.length > 1 ? a.items.filter((x) => !x.idle) : a.items;
    const idleRow = idle.length > 1 ? '<div class="advice k-warn"><span class="ai">⚠️</span><span>' + idle.length + ' projects have no hours this ' +
      C.turn() + ' and will sit unfinished: ' + idle.map((x) => x.name).join(', ') + '.</span><span class="right">' +
      btn('Fill all · ' + idle.reduce((t, x) => t + x.assign, 0) +
          ' h', 'allocMany', idle.map((x) => x.sub + ':' + x.assign).join(','), { cls: 'small primary' }) + '</span></div>' : '';
    const rows = idleRow + items.map((x) => {
      let act = '';
      if (x.button) act = btn(x.button[0], x.button[1], x.button[2], { cls: 'small' + (x.kind === 'best' ? ' primary' : '') });
      else if (x.start) act = btn('Start it', 'upgrade', x.sub, { cls: 'small primary' });
      else if (x.assign) act = btn('Add ' + x.assign + ' h', 'alloc', x.sub + ':' + x.assign, { cls: 'small primary' });
      else if (x.act && !C.locked(x.act)) act = btn('Add 10 h', 'alloc', x.act + ':10', { cls: 'small' });
      else if (x.plan) act = btn('Change plan', 'plan', x.plan, { cls: 'small' });
      return '<div class="advice k-' + x.kind + '"><span class="ai">' + icon[x.kind] + '</span><span>' + e(x.text) +
        '</span><span class="right">' + act + '</span></div>';
    }).join('');
    if (a.pre) return '<div class="card c12"><div class="row spread"><h3>Build lead\'s advice</h3><span class="muted">Offseason · kickoff in ' +
      a.months + ' month' + (a.months === 1 ? '' : 's') + '</span></div>' + rows + '</div>';
    return '<div class="card c12"><div class="row spread"><h3>Build lead\'s advice</h3><span class="muted">' +
      (a.ev ? 'Next: ' + e(a.ev.name) + (a.weeks > 0 ? ' in ' + a.weeks + ' week' + (a.weeks === 1 ? '' : 's') : ' this week') + ' · ' : '') +
      'about ' + Math.round(a.base) + ' points a match against this field today</span></div>' + rows +
      tip('Estimates come from practice matches against teams like the ones at the next event, so treat them as a guide.') + '</div>';
  }

  /* ---------- Projects outside the robot itself ---------- */
  /** One-off offseason projects. */
  function summerCard() {
    const st = G.state;
    if (!C.inPre()) return '';
    const done = D.SUMMER.filter((P) => ((st.summer || {})[P.id] || {}).done);
    const rows = D.SUMMER.filter((P) => !done.includes(P)).map((P) => {
      const s = (st.summer || {})[P.id], key = 'sp_' + P.id, n = st.alloc[key] || 0, why = C.summerLocked(P.id);
      let proj;
      if (s && s.done) proj = '<span class="tag a">Done</span>';
      else if (s && s.active) { const eta = n ? Math.ceil((P.hours - s.progress) / (n * C.eff(key))) : 0; proj = bar(s.progress / P.hours * 100) +
          '<div class="muted">' + Math.floor(s.progress) + ' / ' + P.hours + ' h' +
          (n ? ' · about ' + eta + ' month' + (eta === 1 ? '' : 's') : ' · no hours assigned') + '</div>'; }
      else proj = btn('Start' + (P.cost ? ' · ' +
            U.money(P.cost) : ''), 'summer', P.id, { off: !!why, title: why, cls: why ? 'small' : 'small primary' }) + '<div class="muted">' + (why ||
            P.hours + ' h project') + '</div>';
      return '<tr><td><b>' + P.name + '</b><div class="muted">' + P.desc + '</div></td><td class="muted">' + C.fxText(C.summerFx(P)) +
        '</td><td style="min-width:150px">' + proj + '</td><td class="right">' + (s && s.active ? stepper(key) : '') + '</td></tr>';
    }).join('');
    return '<div class="card c12"><h3><i class="dot" style="background:' + ACT_COLORS.summer + '"></i>Summer projects</h3>' +
      (rows ? '<div class="scroll"><table><tr><th>Project</th><th>When it\'s done</th><th>Progress</th><th class="right">Hours this month</th></tr>' +
        rows + '</table></div>' : '') +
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
      proj = '<div>Building stage ' + (b.stage + 1) + '</div>' + bar(b.progress / need * 100) + '<div class="muted">' + Math.floor(b.progress) +
        ' / ' + need + ' h' + (n ? ' · about ' + eta + ' month' + (eta === 1 ? '' : 's') : ' · no hours assigned') + '</div>';
    } else if (!next) proj = '<span class="tag a">Fully built</span>';
    else proj = btn('Start stage ' + next.stage + ' · ' + U.money(next.cost), 'offbot', '', { off: !!why, title: why, cls: why ? '' : 'primary' }) +
      '<div class="muted">' + (why || next.hours + ' h project') + '</div>';
    const stats = perf ? ['speed', 'intake', 'scorer', 'endgame', 'auto', 'rel'].map((k) => '<span class="tag">' +
        { speed: 'Speed', intake: 'Intake', scorer: 'Scoring', endgame: 'Endgame', auto: 'Auto', rel: 'Reliability' }[k] + ' ' + perf[k] +
        '</span>').join(' ') : '<span class="muted">No robot yet: finish stage 1 to enter offseason events.</span>';
    return '<div class="card c12"><h3><i class="dot" style="background:' + ACT_COLORS.offbot + '"></i>Offseason robot · ' + game +
      '</h3><div class="scroll"><table><tr><td style="width:40%"><div class="muted">' +
      (fresh ? 'Build a robot for an older game, ' + game +
        ', so the team can play in summer events.' : 'Rebuild last season\'s robot for summer events: each stage adds speed, scoring and reliability.') +
      '</div><div style="margin-top:6px">' + stats + '</div><div class="muted" style="margin-top:4px">Stage ' + b.stage + ' / ' + D.OFFBOT.stages +
      '</div></td><td style="min-width:170px">' + proj + '</td><td class="right">' + stepper('offbot') + '</td></tr></table></div>' +
      tip('Uses mechanical efficiency and the build equipment bonuses (3D printer, CNC router, lathe). It is only for offseason events: work stops at kickoff and an unfinished stage is lost.') + '</div>';
  }
  /** A second copy of this season's robot, for drivers and testing. */
  function pbotCard() {
    const st = G.state;
    if (!st.kickoff) return '';
    const b = C.pbot(), why = C.pbotLocked(), n = st.alloc.pbot || 0;
    let proj;
    if (b.built) proj = '<span class="tag a">Built</span> <span class="muted">+' + Math.round(D.PBOT.practice * 100) + '% driver practice, +' +
      Math.round(D.PBOT.test * 100) + '% testing, and practice no longer wears the competition robot.</span>';
    else if (b.active) { const need = C.pbotWork(), eta = n ? Math.ceil((need - b.progress) / (n * C.eff('pbot'))) : 0;
        proj = bar(b.progress / need * 100) + '<div class="muted">' + Math.floor(b.progress) + ' / ' + need + ' h' +
          (n ? ' · about ' + eta + ' wk' : ' · no hours assigned') + '</div>'; }
    else proj = btn('Build it · ' + U.money(C.pbotCost()), 'pbot', '', { off: !!why, title: why, cls: why ? '' : 'primary' }) +
      '<div class="muted">' + (why || C.pbotWork() + ' h project') + '</div>';
    return '<div class="card c12"><h3><i class="dot" style="background:' + ACT_COLORS.pbot +
      '"></i>Practice robot</h3><div class="scroll"><table><tr><td style="width:40%" class="muted">A second copy of this season\'s robot. Drivers practise on it and testing runs on it, so the competition robot stays fresh for events. It costs half the parts on the robot so far, and it is stripped for parts at the end of the season.</td><td style="min-width:170px">' +
      proj + '</td><td class="right">' + (b.active ? stepper('pbot') : '') + '</td></tr></table></div></div>';
  }
  /** This season's starter bot kit, while there are unbuilt subsystems for it to fill in. */
  function starterCard() {
    const st = G.state;
    if (!st.kickoff || st.starterBot === st.season || !C.starterSubs().length) return '';
    const why = C.starterLocked(), subs = C.starterSubs();
    return '<div class="card c12"><div class="row spread"><div><h3>Starter bot</h3><p style="margin:0">The vendors\' reference robot for ' +
      D.game(st.game).name + ': a build guide and every part in one box. It gives ' +
      subs.map((id) => D.sub(id).name).join(', ') + ' a working level 1 this week, built as ' +
      subs.map((id) => { const want = D.STARTER.concepts[id]; return C.conceptName(id, C.conceptLocked(want) ? C.concept(id) : D.concept(id, want));
          }).join(', ') + '.</p><p class="muted" style="margin:4px 0 0">' + U.money(D.STARTER.cost) + ' · ' + D.STARTER.hours +
          ' h of assembly from this week\'s hours · proven parts, so no reliability hit</p></div>' +
      btn('Build the starter bot', 'starter', undefined, { off: !!why, title: why, cls: why ? '' : 'primary' }) + '</div>' +
        (why ? '<p class="muted" style="margin:6px 0 0">' + why + '.</p>' : '') +
      tip('A starter bot gets a rookie team driving in week one. Its simple concepts top out early, so most teams upgrade or replace it as the season goes on.') + '</div>';
  }

  /* ---------- The page ---------- */
  /** A line naming parts the shop is out of that an upgrade would buy from the second vendor. */
  function altNote(subId) {
    const out = C.soldOut(subId);
    if (!out.length) return '';
    const m = C.missing(subId), extra = out.reduce((a, id) => a + (m[id] - C.stock(id)) * (C.altPrice(id) - C.partPrice(id)), 0);
    return '<div class="warn">Sold out at the shop: ' + out.map((id) => D.part(id).name).join(', ') + '. Starting now buys it from ' +
      D.ALT_VENDOR.name + ' (+' + U.money(extra) + '), or wait a week for the shelves to refill.</div>';
  }
  function wearTag(id) {
    const w = C.wear(id), loss = C.wearStatLoss(id);
    return '<div class="' + (w >= D.WEAR.statFrom ? 'warn' : 'muted') +
      '" title="Matches and driving wear the robot out. Maintenance fixes it.">Wear ' + w + '%' + (loss ? ' · −' + loss + ' ' + D.sub(id).stat : '') + '</div>';
  }
  function build() {
    const st = G.state;
    const effRow = [['mech', 'Mechanical', 'drive'], ['soft', 'Software', 'software'], ['drive', 'Driving', 'practice'], ['biz', 'Business', 'outreach']].map((x) => '<span class="tag">' +
        x[1] + ' ×' + C.eff(x[2]).toFixed(2) + '</span>').join(' ');
    // Before kickoff only the drivetrain can be built; the rest are folded into one line.
    const shown = st.kickoff ? D.SUBS : D.SUBS.filter((s) => s.id === 'drive' || st.robot.subs[s.id].level || st.robot.subs[s.id].active);
    const waiting = D.SUBS.filter((s) => !shown.includes(s));
    const subs = shown.map((s) => {
      const r = st.robot.subs[s.id], c = C.concept(s.id), n = st.alloc[s.id] || 0;
      let proj;
      if (r.active) {
        const need = C.levelWork(s.id), eta = n ? Math.max(1, Math.ceil((need - r.progress) / (n * C.eff(s.id)))) : 0;
        proj = '<div>Building level ' + (r.level + 1) +
          (r.slip ? ' <span class="tag s" title="Setbacks add rework hours to this level">Setback +' + r.slip + ' h</span>' : '') + '</div>' +
          bar(r.progress / need * 100) + '<div class="muted">' + Math.floor(r.progress) + ' / ' + need + ' h' +
            (n ? ' · about ' + eta + ' ' + (C.inPre() ? 'mo' : 'wk') : ' · no hours assigned') + '</div>' +
          '<div class="effort">' + seg('effort', s.id + ':' +
            (r.effort || 'std'), Object.keys(D.EFFORT).map((k) => [s.id + ':' + k, D.EFFORT[k].name])) + '</div><div class="muted">Setback risk ' +
            Math.round(C.slipChance(s.id) * 100) + '% a ' + C.turn() + '</div>';
      } else {
        const why = C.canUpgrade(s.id);
        const need = C.recipe(s.id), short = C.missing(s.id), cost = C.levelCost(s.id);
        proj = why === 'Maxed out' ? '<span class="tag a">Maxed out</span>' : btn('Start level ' + (r.level + 1) + ' · ' +
            (cost ? 'buy parts ' + U.money(cost) : 'parts in stock'), 'upgrade', s.id, { off: !!why, title: why, cls: why ? '' : 'primary' }) +
          '<div class="muted">' + (why && why !== 'In progress' ? why : projHours(s.id)) + '</div>' + altNote(s.id) +
          '<div class="muted">Needs ' + Object.keys(need).map((id) => '<span class="' + (short[id] ? 'warn' : '') + '">' + need[id] + '× ' +
            D.part(id).name + '</span>').join(', ') + '</div>';
      }
      return '<tr><td><b><i class="dot" style="background:' + ACT_COLORS[s.id] + '"></i>' + s.name + '</b><div class="muted">' + s.stat + ' ' +
        C.stat(s.id) + '</div></td>' +
        '<td><select data-c="concept" data-v="' + s.id + '">' +
        s.concepts.map((x) => { const lock = C.conceptLocked(x.id); return '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') +
            (lock ? ' disabled' : '') + '>' + C.conceptName(s.id, x) + (lock ? ' (needs ' + lock + ')' : ' (max ' + (x.base + x.per * x.max) + ')') +
            '</option>'; }).join('') + '</select><div class="muted">' + c.desc + '</div></td>' +
        '<td>' + pips(r.level, c.max) + '<div class="muted">Level ' + r.level + ' / ' + c.max + '</div>' + (r.level ? wearTag(s.id) : '') +
        '</td><td style="min-width:170px">' + proj + '</td><td class="right">' + stepper(s.id) + '</td></tr>';
    }).join('') + (waiting.length ? '<tr><td colspan="5" class="muted">' + waiting.map((s) => s.name).join(', ') +
    ' open at kickoff, once the game is revealed. Their design concepts can be picked then too.</td></tr>' : '');
    const acts = D.ACTS.map((a) => {
      const per = C.eff(a.id) * 10;
      const fx = a.id === 'training' ? 'about 3 skill gains' : a.id === 'maintain' ? '−' +
        Math.round(per * C.RATE.maintain / Math.max(1, D.SUBS.filter((x) => G.state.robot.subs[x.id].level > 0).length)) +
        '% average wear' : a.id === 'fundraise' ? 'half rate beyond ' + C.fundCap() + ' h; +' + U.money(C.fundPerHour() * 10) : '+' +
        (per * C.RATE[a.id]).toFixed(1) + ' ' + { test: 'reliability', practice: 'practice', portfolio: 'portfolio', outreach: 'outreach' }[a.id];
      return '<tr><td><b><i class="dot" style="background:' + ACT_COLORS[a.id] + '"></i>' + a.name + '</b><div class="muted">' + a.desc +
        '</div></td><td class="muted">' + fx + ' per 10 h' + '</td><td class="right">' + stepper(a.id) + '</td></tr>';
    }).join('');
    // Skills being studied get their hours here too; the full tree is on the Skills tab.
    const studying = D.SKILLS.filter((k) => !C.maxed(k.id) && !C.skillLocked(k.id) && (st.alloc[C.skillKey(k.id)] || (C.tree().progress[k.id] || 0) > 0)).slice(0, 4);
    const studyRow = '<tr><td><b><i class="dot" style="background:' + ACT_COLORS.research + '"></i>Skill Development</b><div class="muted">' +
      (studying.length ? 'Skills in progress below. Pick new ones from the skill tree.' : 'Study toward the team skill tree.') +
      '</div></td><td class="muted">' + C.studyHours() + ' h assigned</td><td class="right">' + btn('Skill tree', 'tab', 'skills', { cls: 'small' }) + '</td></tr>' +
      studying.map((k) => { const key = C.skillKey(k.id), need = C.skillHours(k.id), prog = C.tree().progress[k.id] || 0;
        return '<tr class="sub"><td><span class="muted">↳</span> ' + k.name +
          (k.max > 1 ? ' <span class="muted">level ' + (C.lvl(k.id) + 1) + '</span>' : '') + '</td><td class="muted">' + Math.floor(prog) + ' / ' +
          need + ' h' + bar(prog / need * 100) + '</td><td class="right">' + stepper(key) + '</td></tr>'; }).join('');
    return '<div class="grid"><div class="card c12"><div class="row spread"><div><h2>This ' + C.turn() +
      '\'s plan</h2><span class="muted">Team hours assigned: </span><b>' + C.used() + ' / ' + C.hours() + ' h</b>' +
      (C.oaHours() ? ' <span class="muted">(after ' + C.oaHours() + ' h of Open Alliance posts)</span>' : '') + '</div>' +
      (C.hours() - C.used() > 0 ? btn('Fill ' + (C.hours() - C.used()) +
          ' idle h', 'fillIdle', undefined, { cls: 'small primary', title: 'First whatever lets projects in progress finish, then maintenance, testing, practice and the portfolio as needed, then fundraising and student training' }) : '') +
      (C.inPre() ? '<span class="tag">Offseason month: ' + D.HOURS.perStudentMonth + ' h per student + ' + D.HOURS.monthBase +
        '</span>' : '<div class="row"><span class="muted" title="Overtime: +18 h, −5 morale a week. Light week: −' + D.LIGHT_WEEK.hours + ' h, +' +
        D.LIGHT_WEEK.morale + ' morale a week.">Pace</span>' +
        seg('workPace', st.overtime ? 'over' : st.light ? 'light' : 'normal', [['light', 'Light week'], ['normal', 'Normal'], ['over', 'Overtime']]) +
          '<span class="muted">' + (st.overtime ? '+18 h, −5 morale' : st.light ? '−' + D.LIGHT_WEEK.hours + ' h, +' + D.LIGHT_WEEK.morale +
            ' morale' : '') + '</span></div>') + '</div>' + hoursBar(true) +
      '<p class="muted" style="margin-top:10px"><span class="tip">Type hours into any job, or use − and + for steps of 5. Projects and skills keep their hours until they finish; other jobs reset each turn. Efficiency is how much standard work one of your hours gets done. </span>Efficiency: ' + effRow + '</p></div>' +
      adviceCard() + starterCard() + offBotCard() + summerCard() + pbotCard() +
      '<div class="card c12"><div class="row spread"><h3>Robot' + (st.kickoff ? ' · ' + D.game(st.game).name : '') +
      '</h3><div class="row"><span class="muted" title="' + Object.keys(D.EFFORT).map((k) => D.EFFORT[k].name + ': ' + D.EFFORT[k].desc).join('. ') +
      '.">New projects</span>' + seg('buildStyle', st.buildStyle || 'std', Object.keys(D.EFFORT).map((k) => [k, D.EFFORT[k].name])) +
      '</div></div><div class="scroll"><table><tr><th>Subsystem</th><th>Design concept</th><th>Level</th><th>Project</th><th class="right">Hours this ' +
      C.turn() + '</th></tr>' + subs + '</table></div>' +
      tip('Rush builds take 30% fewer hours but hit reliability harder, add wear and slip more often; Thorough builds take 35% more hours, barely touch reliability, slip less and add +1 to the stat. Projects can run into setbacks that add rework: experience with the concept, mechanical skill, mentors and CAD make them rarer. The drivetrain can be started in the offseason, before the game is known; everything else waits for kickoff. Advanced concepts need a skill from the Skills page first. Changing a concept halves that subsystem\'s level. Experience with a concept carries into future seasons and makes it quicker to build.') + '</div>' +
      '<div class="card c8"><h3>Other work</h3><div class="scroll"><table>' + acts + studyRow + '</table></div></div>' +
      '<div class="card c4"><h3>Readiness</h3>' + stat('Reliability', st.robot.rel, relCls(st.robot.rel)) +
      stat('Wear', C.avgWear(), C.avgWear() >= 50 ? 'r' : C.avgWear() >= 25 ? 'w' : 'g') + stat('Practice', st.practice, 'b') +
        stat('Portfolio', st.awards.portfolio, 'g') + stat('Outreach', st.awards.outreach, 'g') +
      (C.wearRelLoss() ? '<p class="warn" style="margin:8px 0 0">Wear is costing ' + C.wearRelLoss() + ' reliability at events.</p>' : '') +
      tip('Every match and hour of driving wears the robot; Maintenance rebuilds it and an upgrade replaces half the wear on that subsystem. Unreliable robots jam, brown out or drop off the field entirely. Judges read the portfolio and outreach record for awards.') + '</div></div>';
  }

  Object.assign(shared, { build, hoursBar, stepper });
})(window.FTC);
