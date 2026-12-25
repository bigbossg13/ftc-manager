/* FTC Manager — the build lead's advice: what to work on next in season.
   Upgrades are judged by simulating matches against teams like the ones at the
   next event, with and without each improvement, so the advice follows each
   game's real scoring thresholds. Simulations use fixed seeds and never touch
   the career RNG. */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, M = G.Match;
  const A = (G.Advice = {});
  const PERF_KEY = { drive: 'speed', intake: 'intake', scorer: 'scorer', endgame: 'endgame', software: 'auto' };
  const SEEDS = 24;
  let cache = { key: null, value: null };
  const PERF_LABEL = (subId) => D.sub(subId).stat;

  /** A typical rival at the next event, with no random spread. */
  function rival(rating, week) {
    const prog = G.World.progress(week), p = {};
    ['speed', 'intake', 'scorer', 'endgame', 'auto', 'driver'].forEach((s) => { p[s] = Math.round(U.clamp(rating * prog, 5, 100)); });
    p.rel = Math.round(U.clamp(45 + rating * 0.45 * prog, 30, 97));
    return p;
  }
  function fieldRating(ev) {
    const teams = G.state.world.teams.map((t) => t.rating).sort((a, b) => b - a);
    if (!ev || ev.type === 'worlds') return 80;
    if (ev.type === 'regional') return teams.slice(0, 31).reduce((a, b) => a + b, 0) / Math.min(31, teams.length);
    return teams[Math.floor(teams.length / 2)];
  }
  /** Average alliance score with the given player robot, over fixed seeds. */
  function score(game, perf, other, plan) {
    const st = G.state;
    let total = 0;
    for (let i = 1; i <= SEEDS; i++) {
      const red = [{ id: 'P', num: st.team.number, name: st.team.name, isPlayer: true, perf, plan: plan || st.plan }, { id: 'a', num: 1, name: 'Partner', perf: other }];
      const blue = [{ id: 'b', num: 2, name: 'Rival', perf: other }, { id: 'c', num: 3, name: 'Rival', perf: other }];
      total += M.run(M.create(game, red, blue, 7919 * i + 13)).r;
    }
    return total / SEEDS;
  }
  /** Best score over the scoring-focus settings, once the robot can reach the high goal at all.
      Returns { v, focus }: focus is the setting that scored best. */
  const FOCI = ['high', 'mix', 'low'];
  function bestScore(game, perf, other) {
    const st = G.state;
    if (perf.scorer < game.high.req) return { v: score(game, perf, other), focus: st.plan.focus };
    let best = null;
    FOCI.forEach((f) => { const v = score(game, perf, other, Object.assign({}, st.plan, { focus: f }));
        if (!best || v > best.v + 0.01 || (f === st.plan.focus && v >= best.v - 0.01)) best = { v, focus: f }; });
    return best;
  }
  const FOCUS_NAME = (game, f) => (f === 'high' ? game.high.name : f === 'low' ? game.low.name : 'Mixed');
  /** A subsystem's stat one level up. */
  function nextStat(subId) {
    const s = G.state.robot.subs[subId], c = C.concept(subId);
    return s.level === 0 ? Math.min(100, c.base + c.per + C.perk(subId, 'stat') + C.skillStat(subId)) : Math.min(100, C.stat(subId) + c.per);
  }
  /** Hours of team time a subsystem still needs for its next level. */
  function hoursLeft(subId) {
    const s = G.state.robot.subs[subId];
    return Math.max(1, Math.ceil((C.levelWork(subId) - (s.active ? s.progress : 0)) / C.eff(subId)));
  }
  /** Notes on scoring thresholds a stat change crosses. */
  function thresholds(game, subId, from, to) {
    const out = [];
    if (subId === 'scorer' && from < game.high.req && to >= game.high.req) out.push('unlocks scoring in the ' + game.high.name);
    if (subId === 'endgame') game.end.forEach((e) => { if (e.req > 0 && from < e.req && to >= e.req) out.push('reaches ' + e.name.toLowerCase()); });
    if (subId === 'software') {
      if (game.autoBonus && from < game.autoBonus.req && to >= game.autoBonus.req) out.push('unlocks ' + game.autoBonus.name.toLowerCase());
      if (Math.floor(to / 28) > Math.floor(from / 28)) out.push('scores one more ' + game.element + ' in autonomous');
    }
    return out;
  }
  /** Points a stat still needs to reach the next scoring threshold, if any is close. */
  function nextThreshold(game, subId, v) {
    if (subId === 'scorer' && v < game.high.req) return { req: game.high.req, what: 'the ' + game.high.name };
    if (subId === 'endgame') { const e = game.end.find((x) => x.req > v); if (e) return { req: e.req, what: e.name.toLowerCase() }; }
    if (subId === 'software' && game.autoBonus && v < game.autoBonus.req) return { req: game.autoBonus.req, what: game.autoBonus.name.toLowerCase() };
    return null;
  }

  /** Offseason suggestions: simple rules, no simulated matches (there is no game to simulate yet). */
  A.offseason = function () {
    const st = G.state, items = [];
    if (!C.inPre() || st.event) return null;
    const months = D.MONTHS.length - st.month, upcoming = C.offList().some((x) => { const o = (st.offseason || []).find((y) => y.id === x.id);
          return o && !o.done && x.month >= st.month; });
    const b = C.offBot();
    if (upcoming && !C.offRobotPerf() && !b.active &&
        !C.offBotLocked()) items.push({ kind: 'best', text: 'Start the offseason robot. Summer events need at least one finished stage, and they are the drive team\'s best practice before kickoff.', button: ['Start stage 1', 'offbot', ''] });
    const d = st.robot.subs.drive;
    if (!d.active && d.level === 0 && !C.canUpgrade('drive')) items.push({ kind: items.length ? 'good' : 'best', text: 'The drivetrain is the one subsystem you can build before the game is known. Starting it now frees weeks after kickoff.', sub: 'drive', start: true });
    if (!C.studyHours() && D.SKILLS.some((k) => !C.maxed(k.id) &&
          !C.skillLocked(k.id))) items.push({ kind: 'idea', text: 'Nobody is studying a skill. The offseason is the quiet time to work through the skill tree.', button: ['Open Skills', 'tab', 'skills'] });
    const startable = D.SUMMER.filter((P) => { const x = (st.summer || {})[P.id]; return !(x && (x.active || x.done)) && !C.summerLocked(P.id); });
    if (startable.length && !D.SUMMER.some((P) => ((st.summer || {})[P.id] ||
            {}).active)) items.push({ kind: 'idea', text: 'No summer project is running. ' + startable[0].name + ' is one to start: ' +
            C.fxText(C.summerFx(startable[0])) + '.', button: ['Start it', 'summer', startable[0].id] });
    if (st.team.money < 1500 && !st.alloc.fundraise) items.push({ kind: 'warn', text: 'Money is tight (' + U.money(st.team.money) +
          '). The offseason has no events competing for hours, so it is the best time to fundraise.', act: 'fundraise' });
    if (!st.pitched && st.offers.length) items.push({ kind: 'idea', text: 'You have one sponsor pitch this month and ' + st.offers.length +
          ' prospect' + (st.offers.length === 1 ? '' : 's') + ' to choose from.', button: ['Program', 'tab', 'program'] });
    if (st.month >= 2 && !st.fieldKit) items.push({ kind: 'idea', text: 'Preorder a field kit before kickoff: after the reveal it costs ' +
          Math.round(D.FIELD_MARKUP * 100) + '% more and takes ' + D.FIELD_DELAY + ' weeks to arrive.', button: ['Parts & Shop', 'tab', 'shop'] });
    if (st.month >= 2 && Object.keys(C.shortfall()).length) items.push({ kind: 'idea', text: 'Parts are at list price until kickoff, then ' +
          Math.round(D.IN_SEASON_MARKUP * 100) + '% more and they start selling out. Stock up for the first upgrades now.', button: ['Parts & Shop', 'tab', 'shop'] });
    if (!items.length) items.push({ kind: 'good', text: 'The summer plan looks good. Keep the hours busy and you will hit kickoff ready.' });
    return { pre: true, months, items: items.slice(0, 5) };
  };

  /** The build lead's advice: { ev, weeks, base, items: [{ kind, text, sub?, act? }] }, or null out of season. */
  A.get = function () {
    const st = G.state;
    if (!st.kickoff) return A.offseason();
    if (st.event || st.phase === 'review') return null;
    const game = D.game(st.game), ev = C.nextEvent();
    const weeks = ev ? ev.week - st.week : null;
    const base = C.playerPerf();
    const key = JSON.stringify([st.game, st.week, base, st.plan, D.SUBS.map((s) => { const r = st.robot.subs[s.id];
              return [r.concept, r.level, r.active, Math.floor(r.progress), st.alloc[s.id] || 0]; }), st.inventory, st.team.money, ev && ev.week,
      // Anything that changes how fast work goes or how many hours are free.
      C.hours(), C.used(), D.SUBS.map((s) => C.eff(s.id)), C.eff('test'), C.eff('practice'), st.practice, st.robot.rel, st.robot.wear]);
    if (cache.key === key) return cache.value;

    const other = rival(fieldRating(ev), ev ? ev.week : st.week);
    const now = score(game, base, other);
    const opts = [];
    D.SUBS.forEach((s) => {
      const r = st.robot.subs[s.id], c = C.concept(s.id);
      if (r.level >= c.max && !r.active) return;
      const k = PERF_KEY[s.id], to = nextStat(s.id);
      const perf = Object.assign({}, base, { [k]: to });
      const b = s.id === 'scorer' ? bestScore(game, perf, other) : { v: score(game, perf, other), focus: st.plan.focus };
      const gain = b.v - now, hrs = hoursLeft(s.id);
      opts.push({ sub: s.id, name: s.name, gain, hrs, per: gain / hrs, from: base[k], to, notes: thresholds(game, s.id, base[k], to), active: r.active, level: r.level + 1, focus: b.focus });
    });
    // Test & Tune and driver practice, 15 hours each.
    const relCap = C.has('checklists') ? 99 : 96;
    const relUp = Math.min(relCap, st.robot.rel + 15 * C.eff('test') * C.RATE.test);
    if (Object.values(st.robot.subs).some((x) => x.level > 0) && relUp > st.robot.rel + 0.5) {
      const gain = score(game, Object.assign({}, base, { rel: Math.round(Math.min(99, relUp)) }), other) - now;
      opts.push({ act: 'test', name: 'Test & Tune', gain, hrs: 15, per: gain / 15 });
    }
    if (C.avgWear() >= 5 && !C.locked('maintain')) {
      // Maintenance: try 15 hours of repair on a copy of the wear and see what the robot gains.
      const map = C.wearMap(), save = Object.assign({}, map);
      let pts = 15 * C.eff('maintain') * C.RATE.maintain;
      while (pts > 0.5) { const id = Object.keys(map).sort((a, b) => map[b] - map[a])[0]; if (!id || map[id] < 0.5) break;
        const t = Math.min(pts, map[id]); map[id] -= t; pts -= t; }
      const gain = score(game, C.playerPerf(), other) - now;
      Object.keys(map).forEach((k) => { map[k] = save[k]; });
      opts.push({ act: 'maintain', name: 'Maintenance', gain, hrs: 15, per: gain / 15 });
    }
    if (st.robot.subs.drive.level > 0 && st.practice < 100) {
      const save = st.practice;
      st.practice = Math.min(100, st.practice + 15 * C.eff('practice') * C.RATE.practice);
      const driver = C.driverSkill();
      st.practice = save;
      const gain = score(game, Object.assign({}, base, { driver }), other) - now;
      opts.push({ act: 'practice', name: 'Driver practice', gain, hrs: 15, per: gain / 15 });
    }
    opts.sort((a, b) => b.per - a.per);

    const items = [], pts = (x) => (x >= 1.5 ? '+' + Math.round(x) + ' points' : x >= 0.95 ? '+1 point' : x > 0.05 ? '+' + x.toFixed(1) +
        ' points' : 'little or nothing');
    const free = C.hours() - C.used();
    // A rookie robot with most subsystems unbuilt: the starter bot is the fastest way to a working robot.
    if (!C.starterLocked() && C.starterSubs().length >= 3) items.push({ kind: 'idea', text: 'The starter bot would give ' + C.starterSubs().length +
          ' unbuilt subsystems a working level 1 this week for ' + U.money(D.STARTER.cost) + ' and ' + D.STARTER.hours +
          ' h. Upgrade from there.', button: ['Build it', 'starter'] });
    // The match plan's scoring focus, if another setting already does better.
    if (base.scorer >= game.high.req) {
      const b = bestScore(game, base, other);
      if (b.focus !== st.plan.focus && b.v - now > 1) items.push({ kind: 'idea', text: 'Set the match plan\'s scoring focus to ' +
            FOCUS_NAME(game, b.focus) + ': about ' + pts(b.v - now) + ' a match with the robot as it is.', plan: 'focus:' + b.focus });
    }
    // Projects in progress first: unfinished work earns nothing at the event.
    D.SUBS.forEach((s) => {
      const r = st.robot.subs[s.id];
      if (!r.active) return;
      const n = st.alloc[s.id] || 0, left = C.levelWork(s.id) - r.progress, eta = n ? Math.ceil(left / (n * C.eff(s.id))) : Infinity;
      if (!n) items.push({ kind: 'warn', idle: true, name: s.name + ' level ' + (r.level + 1), text: s.name + ' level ' + (r.level + 1) +
            ' has no hours assigned this week and will sit unfinished.', sub: s.id, assign: Math.min(free, Math.ceil(left / C.eff(s.id))) });
      else if (weeks != null && eta > weeks) {
        const need = Math.ceil(left / (weeks * C.eff(s.id)));
        items.push({ kind: 'warn', text: s.name + ' level ' + (r.level + 1) + ' won\'t be ready for the ' + ev.name + ' at this pace (about ' + eta +
            ' weeks). It needs about ' + need + ' h a week to make it.', sub: s.id, assign: Math.max(0, Math.min(need - n, free)) });
      }
    });
    const best = opts.filter((o) => o.gain > 0.3).slice(0, 3);
    best.forEach((o, i) => {
      const lead = i === 0 ? 'Best use of hours: ' : 'Also worth it: ';
      if (o.sub) {
        // Reaching the high goal only helps if the robot then aims for it.
        const highNote = o.sub === 'scorer' && o.notes.length && o.focus === 'low';
        const list = highNote ? [] : o.notes;
        const notes = (list.length ? ' It ' + list.join(' and ') + '.' : '') +
          (highNote ? ' It can then reach the ' + game.high.name + ', but the robot still scores more on the ' + game.low.name +
            (st.plan.focus === 'low' ? '.' : ', so set the scoring focus to ' + game.low.name + ' once it\'s done.')
            : o.focus !== st.plan.focus ? ' Set the scoring focus to ' + FOCUS_NAME(game, o.focus) + ' once it\'s done.' : '');
        const verb = o.active ? 'Finish' : 'Build';
        let tail = '';
        if (!o.active) {
          const why = C.canUpgrade(o.sub), cost = C.levelCost(o.sub);
          const out = C.soldOut(o.sub);
          tail = why ? ' Blocked right now: ' + why.toLowerCase() + '.' : cost ? ' Parts to buy: ' + U.money(cost) +
            (out.length ? ' (the shop is out of ' + out.map((id) => D.part(id).name).join(', ') +
              ', so that includes the second vendor\'s premium)' : '') + '.' : ' Parts are in stock.';
          if (weeks != null && o.hrs > Math.max(free, 1) * weeks * 1.2) tail += ' It probably won\'t be done before the ' + ev.name + '.';
        }
        items.push({ kind: i === 0 ? 'best' : 'good', text: lead + verb.toLowerCase() + ' ' + o.name + ' level ' + o.level + ' (' +
            PERF_LABEL(o.sub) + ' ' + o.from + ' → ' + o.to + '): about ' + pts(o.gain) + ' a match for ~' + o.hrs + ' h of work.' + notes + tail,
          sub: o.sub, start: !o.active && !C.canUpgrade(o.sub) });
      } else items.push({ kind: i === 0 ? 'best' : 'good', text: lead + o.name.toLowerCase() + ': about ' + pts(o.gain) + ' a match for every 15 h.', act: o.act });
    });
    // Stats sitting just short of a threshold.
    D.SUBS.forEach((s) => {
      const k = PERF_KEY[s.id], v = base[k], t = nextThreshold(game, s.id, v);
      const r = st.robot.subs[s.id], c = C.concept(s.id);
      if (!t || r.level === 0 || best.some((o) => o.sub === s.id)) return;
      // Only worth a mention if reaching the threshold would actually score more.
      const at = bestScore(game, Object.assign({}, base, { [k]: t.req }), other), gain = at.v - now;
      if (gain <= 0.5) return;
      const cap = c.base + c.per * c.max + C.skillStat(s.id);
      if (cap < t.req) {
        const better = s.concepts.find((x) => !C.conceptLocked(x.id) && x.base + x.per * x.max + C.skillStat(s.id) >= t.req);
        items.push({ kind: 'idea', text: 'Your ' + C.conceptName(s.id) + ' tops out at ' + PERF_LABEL(s.id) + ' ' + cap + ', short of the ' + t.req +
            ' needed for ' + t.what + ' (worth about ' + pts(gain) + ' a match). ' +
          (better ? 'Switching to ' + C.conceptName(s.id, better) +
            ' could get there, but halves the level, so do it right after an event.' : 'A better concept needs a skill from the Skills page first.') });
      } else if (t.req - v <= c.per * 2) items.push({ kind: 'idea', text: PERF_LABEL(s.id) + ' is ' + v + ', ' + (t.req - v) + ' short of ' + t.what +
          ', which would be worth about ' + pts(gain) + ' a match.', sub: s.id });
    });
    if (ev && weeks != null && weeks <= 2) {
      const ins = C.inspectionRisk(ev.week);
      if (ins.p >= 0.12) items.push({ kind: 'warn', text: 'Inspection risk at the ' + ev.name + ' is ' + C.riskWord(ins.p).toLowerCase() + ' (' +
            Math.round(ins.p * 100) + '%): ' + ins.reasons.join(', ') + '. A robot that fails sits out its first qualification match' +
            (ins.reasons.length >= 2 ? 'es' : '') + '. Finishing upgrades earlier and keeping it maintained helps.' });
    }
    if (C.avgWear() >= 40 && !best.some((o) => o.act === 'maintain')) items.push({ kind: 'warn', text: 'The robot is ' + C.avgWear() +
          '% worn, costing ' + C.wearRelLoss() + ' reliability at events' +
          (D.SUBS.some((s) => C.wearStatLoss(s.id)) ? ' and some performance' : '') + '. Put some hours into Maintenance.', act: 'maintain' });
    if (st.robot.rel < 70 && !best.some((o) => o.act === 'test')) items.push({ kind: 'warn', text: 'Reliability is ' + Math.round(st.robot.rel) +
          '. Expect breakdowns at the event: put some hours into Test & Tune.', act: 'test' });
    if (weeks != null && weeks <= 1) items.push({ kind: 'idea', text: 'The ' + ev.name + ' is ' + (weeks <= 0 ? 'this week' : 'next week') +
          '. Every finished upgrade costs some reliability, so close out with Test & Tune and driver practice.' });
    if (st.team.money < 150 && D.SUBS.some((s) => C.canUpgrade(s.id) === 'Not enough money')) items.push({ kind: 'warn', text: 'There\'s no money for parts. A few hours of fundraising would unblock the next upgrade.', act: 'fundraise' });
    if (!items.length) items.push({ kind: 'good', text: 'Nothing urgent. The robot is in good shape for the ' + (ev ? ev.name : 'rest of the season') + '.' });

    const value = { ev, weeks, base: now, items: items.slice(0, 6) };
    cache = { key, value };
    return value;
  };
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
