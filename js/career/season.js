/* FTC Manager — career: the turn, achievements and the season review */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- The turn ---------- */
  /** Advance one turn: a month in the offseason, a week in season.
      Returns 'inbox' (decisions waiting) | 'month' | 'kickoff' | 'week' | 'event' | 'review'. */
  C.advanceWeek = function () {
    const st = G.state;
    if (st.event || st.phase === 'review') return 'blocked';
    if (C.pending()) return 'inbox';
    _.applyWork();
    _.studentTurn();
    _.hostTurn();
    _.rivalTurn();
    if (C.home().outreach) st.awards.outreach = Math.min(100, st.awards.outreach + C.home().outreach);
    // Multi-turn projects keep their hours; one-off jobs are planned afresh each turn.
    const carried = {};
    Object.keys(st.alloc).forEach((id) => {
      const sub = st.robot.subs[id], skill = C.skillOf(id);
      if (st.alloc[id] > 0 && ((sub && sub.active) || (skill && !C.maxed(skill.id)) || (id === 'offbot' && C.offBot().active) ||
            (id === 'pbot' && C.pbot().active) || (C.summerOf(id) && (st.summer[C.summerOf(id).id] || {}).active))) carried[id] = st.alloc[id];
    });
    st.alloc = carried;
    const hoursBefore = C.hours();
    st.hoursMod = 0;
    if (st.openAlliance) { C.rep(D.OPEN_ALLIANCE.rep * (C.inPre() ? 2 : 1));
        st.awards.outreach = Math.min(100, st.awards.outreach + D.OPEN_ALLIANCE.outreach * (C.inPre() ? 2 : 1)); }
    const light = st.light && !C.inPre() ? D.LIGHT_WEEK.morale : 0;
    st.morale = U.clamp(st.morale + (st.overtime && !C.inPre() ? -5 : light + (st.morale < 75 ? 2 : 0)), 5, 100);
    st.pitched = false;
    st.turnNo = (st.turnNo || 0) + 1;
    let out;
    if (C.inPre()) {
      st.month++;
      out = 'month';
      if (st.month === D.VENDOR_MONTH) C.mail('Vendors', 'Summer product launches', 'This year\'s new products are on the Parts & Shop page: ' +
          st.vendor.map((id) => D.VENDOR.find((x) => x.id === id).name).join(', ') + '. Parts are also at list price until kickoff.');
      if (st.month === D.MONTHS.length - 1 && !st.fieldKit) C.mail('Field supplier', 'Field preorders close at kickoff', 'Game sets for the new season can be preordered on the Parts & Shop page until kickoff: ' +
          U.money(D.FIELD_KITS.half.price) + ' for a half field, ' + U.money(D.FIELD_KITS.full.price) +
          ' for a full one. After the reveal they cost ' + Math.round(D.FIELD_MARKUP * 100) + '% more and take ' + D.FIELD_DELAY + ' weeks to arrive.');
      const camp = (st.offseason || []).find((o) => o.entered && !o.done && C.offInfo(o.id).month === st.month);
      if (camp && _.startOffseason(camp) !== false) out = 'event';
      if (st.month >= D.MONTHS.length) {
        st.period = 'season'; st.week = 1; st.kickoff = true;
        // Summer builds stop at kickoff; a half-built stage is left on the shelf.
        if (st.offBot && st.offBot.active) { st.offBot.active = false; st.offBot.progress = 0; delete st.alloc.offbot; }
        Object.keys(st.summer || {}).forEach((pid) => { const s = st.summer[pid];
            if (s.active) { s.active = false; delete st.alloc['sp_' + pid];
                C.news('The ' + D.summer(pid).name.toLowerCase() + ' was not finished before kickoff and is shelved.'); } });
        // Kickoff rush: every team orders at once.
        D.PARTS.forEach((part) => { st.stock[part.id] = Math.floor(D.STOCK_MAX[part.id] / 2); });
        C.pay(300);
        C.news('KICKOFF! This season\'s game is ' + D.game(st.game).name + '. Season registration: $300.');
        st.modal = 'kickoff';
        out = 'kickoff';
        if (st.fieldKit) C.news('Your ' + D.FIELD_KITS[st.fieldKit.type].name + ' arrived with the game reveal.');
        _.openMentorMarket(st, true);
        C.ask('ri30h');
        C.mail('Vendors', 'Starter bot released', 'The vendors have published this season\'s starter bot: a reference robot for ' +
          D.game(st.game).name + ' with a build guide and every part in one box. ' + U.money(D.STARTER.cost) + ' and ' + D.STARTER.hours +
          ' hours of assembly give every subsystem you have not started a working level 1. It is on the Build page.' +
          (st.openAlliance ? '' : ' Teams in the Open Alliance are posting their first build threads too: you can join from the Season page.'));
      }
    } else {
      const next = C.nextEvent();
      if (!next) { C.makeReview(); return 'review'; }
      st.week++;
      out = 'week';
      _.restock();
      if (st.fieldKit && !st.fieldKit.preordered && st.fieldKit.arrives === st.week) C.news('Your ' + D.FIELD_KITS[st.fieldKit.type].name + ' has arrived.');
      if (st.bteam && st.week === D.WEEKS.q1 && !st.bteam.history.some((h) => h.season === st.season)) _.bteamEvent(st);
      if (st.week === next.week) { _.startEvent(next); out = 'event'; }
      else _.communityAward(st);
    }
    if (out === 'month') _.restock();
    _.rollInbox(out === 'event');
    trend();
    C.checkAchievements();
    // A month's plan shrinks to a week's at kickoff; never carry more than a project still needs.
    const scale = Math.min(1, C.hours() / (hoursBefore || 1));
    Object.keys(st.alloc).forEach((id) => {
      const sub = st.robot.subs[id], skill = C.skillOf(id);
      const left = sub ? C.levelWork(id) - sub.progress : id === 'offbot' ? C.offBotWork() - C.offBot().progress : id === 'pbot' ? C.pbotWork() - C.pbot().progress : C.summerOf(id) ? C.summerOf(id).hours - ((st.summer[C.summerOf(id).id] ||
            {}).progress || 0) : C.skillHours(skill.id) - (C.tree().progress[skill.id] || 0);
      st.alloc[id] = Math.min(Math.round(st.alloc[id] * scale), Math.max(1, Math.ceil(left / C.eff(id))));
    });
    C.sanitizeAlloc();
    return out;
  };

  /* ---------- Achievements ---------- */
  const ACH_KEY = 'ftc-manager-achievements';
  /** Achievements unlocked in any career in this browser. */
  C.achievementsEver = function () {
    try { return JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(ACH_KEY)) || '{}'); } catch (err) { return {}; }
  };
  function unlock(id) {
    const st = G.state;
    st.achievements = st.achievements || {};
    if (st.achievements[id]) return;
    const a = D.ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return;
    st.achievements[id] = { season: st.season, date: C.dateLabel() };
    C.news('🏅 Achievement unlocked: ' + a.name + '. ' + a.desc);
    (st.toasts = st.toasts || []).push(id);
    try {
      if (typeof localStorage !== 'undefined') { const all = C.achievementsEver();
          if (!all[id]) { all[id] = { team: st.team.number, season: st.season }; localStorage.setItem(ACH_KEY, JSON.stringify(all)); } }
    } catch (err) { /* private mode: kept in this career only */ }
  }
  /** Check everything that can be read from the state; ev/s add an event that just ended. */
  C.checkAchievements = function (ev, s) {
    const st = G.state, b = (t) => st.banners.some((x) => x.text === t || (t === 'Division' && / Division Winner$/.test(x.text)));
    if (ev && s && ev.type !== 'offseason') {
      if (ev.stats.P && ev.stats.P.w > 0) unlock('firstWin');
      if (s.seed > 0) unlock('playoffs');
      if (s.rank === 1 && ev.type !== 'meet') unlock('captain');
      if (ev.type !== 'meet' && ev.stats.P && ev.stats.P.l === 0 && ev.stats.P.n >= 4) unlock('unbeaten');
      if (s.result === 'Winning Alliance' && s.seed >= 3) unlock('underdog');
    }
    if (b('Winning Alliance')) unlock('eventWin');
    if (b('Inspire Award') || b('World Inspire Award')) unlock('inspire');
    if (b('Compass Award')) unlock('compass');
    if (st.flags.qualWorlds) unlock('worlds');
    if (b('Division')) unlock('division');
    if (st.flags.rivalFinal) unlock('rivalFinal');
    if ((st.dreamsMet || 0) >= 10) unlock('dreams');
    if ((st.home || 0) >= 2) unlock('lab');
    if (Object.keys(st.bonds || {}).some((id) => C.bond(id) >= 3)) unlock('friends');
    if (st.flags.wonWorlds) unlock('worldChamp');
    if (st.flags.inspireWorlds) unlock('worldInspire');
    if (b('Offseason Champion') || b('Premier Event Champion')) unlock('offChamp');
    if (D.SUBS.some((x) => st.robot.subs[x.id].level >= C.concept(x.id).max)) unlock('maxed');
    if ((st.flags.thorough || 0) >= 5) unlock('thorough');
    if (st.flags.defWin) unlock('defender');
    if (D.SKILLS.filter((k) => C.has(k.id)).length >= 10) unlock('skills');
    if (st.team.rep >= 90) unlock('rep90');
    if (st.team.money >= 20000) unlock('bank');
    if (C.tier() >= 3) unlock('flagship');
  };
  C.achievementCareer = () => unlock('career');

  /* ---------- Season trend, for the History charts ---------- */
  function trend() {
    const st = G.state, p = C.playerPerf();
    (st.trend = st.trend || []).push({ s: st.season, d: C.dateLabel(), rep: Math.round(st.team.rep), money: Math.round(st.team.money),
      power: st.kickoff ? Math.round((p.speed + p.intake + p.scorer + p.endgame + p.auto) / 5) : null });
    if (st.trend.length > 260) st.trend.splice(0, st.trend.length - 260);
  }

  /* ---------- Season review and rollover ---------- */
  const GIFT_NOTES = [
    '"For whoever has to fix the robot at 11 p.m. before the next qualifier."',
    '"We never had one of these. You will. Go win something."',
    '"Thanks for four years. Don\'t let the freshmen touch the good screwdrivers."',
    '"From the class that broke three drivetrains. Sorry. Here\'s something to make up for it."',
  ];
  /** After a happy season, the graduating seniors quietly club together on a parting gift. */
  function seniorGift(st, seniors) {
    if (!seniors.length || st.morale < 60 || G.rand() > 0.08 + seniors.length * 0.04 + (st.morale - 60) / 250) return null;
    const note = U.pick(GIFT_NOTES), from = seniors.length === 1 ? seniors[0] : 'The class of ' + (st.year + 1);
    const cheap = D.FACILITIES.filter((f) => !st.facilities[f.id] && f.cost <= 700);
    if (cheap.length) { const f = U.pick(cheap); return { from, note, facility: f.id, text: from + ' quietly paid for the workshop\'s new ' + f.name }; }
    return { from, note, parts: { motor: 2, servo: 2, sensor: 1 }, text: from + ' left a box of 2 motors, 2 servos and a sensor on the workbench' };
  }
  C.makeReview = function () {
    const st = G.state, goal = D.GOALS[st.goal];
    const met = !!st.flags[goal.id] || (st.goal === 0 && st.flags.qualRegional);
    st.review = { goal: goal.text, met, grant: met ? goal.grant : 0, rep: met ? 6 : st.goal >= 3 ? D.REP.missTop : -3, fade: C.repFade(),
      dreams: st.students.filter((s) => s.grade >= 12 && s.dream).map((s) => ({ name: s.name, text: C.dreamText(s), done: s.dream.done })),
      graduating: st.students.filter((s) => s.grade >= 12).map((s) => s.name), knowhow: C.knowhowRisk(),
      events: st.calendar.filter((c) => c.done).map((c) => ({ name: c.name, s: c.summary })),
      income: st.ledger.income, spent: st.ledger.spent, champion: !!st.flags.wonWorlds, inspire: !!st.flags.inspireWorlds,
      grade: st.flags.wonWorlds && st.flags.inspireWorlds ? 'S+' : st.flags.wonWorlds ||
      st.flags.inspireWorlds ? 'S' : st.flags.qualWorlds ? 'A' : st.flags.qualRegional ? 'B' : st.flags.playoffsQ ? 'C' : 'D' };
    const r = st.review, coach = r.events.find((x) => x.s && x.s.coachCompass);
    r.coachCompass = coach ? coach.name : null;
    r.mentorCompass = r.events.filter((x) => x.s && x.s.compassMentor && x.s.awards.includes('Compass Award')).map((x) => ({ name: x.s.compassMentor, event: x.name }));
    r.community = !!st.flags.community;
    r.gift = seniorGift(st, r.graduating);
    st.phase = 'review';
  };
  C.nextSeason = function () {
    const st = G.state, r = st.review;
    const pf = C.playerPerf();
    st.history.push({ season: st.season, year: st.year, game: st.game, goal: r.goal, met: r.met, events: r.events, champion: r.champion, inspire: r.inspire, coachCompass: r.coachCompass,
      rep: Math.round(st.team.rep), money: Math.round(st.team.money), power: Math.round((pf.speed + pf.intake + pf.scorer + pf.endgame + pf.auto) / 5) });
    if (st.mode !== 'single' && st.season >= D.CAREER_SEASONS) C.achievementCareer();
    if (r.gift) {
      if (r.gift.facility) st.facilities[r.gift.facility] = true;
      if (r.gift.parts) Object.keys(r.gift.parts).forEach((id) => { st.inventory[id] = (st.inventory[id] || 0) + r.gift.parts[id]; });
      C.news('🎁 Parting gift: ' + r.gift.text + ', with a note: ' + r.gift.note);
    }
    if (r.grant) C.earn(r.grant);
    C.rep(r.rep);
    // Last year's results fade from memory: the program has to keep earning its name.
    if (r.fade) { G.state.team.rep = Math.max(0, G.state.team.rep - r.fade); }
    st.ledger = { income: 0, spent: 0 };
    const forgotten = r.graduating.length ? _.loseKnowhow(r.knowhow || C.knowhowRisk()) : [];
    const seniors = st.students.filter((s) => s.grade >= 12);
    _.farewell(seniors);
    _.graduate(st, seniors);
    st.students = st.students.filter((s) => s.grade < 12);
    st.students.forEach((s) => { s.grade++; });
    const recruits = U.clamp(2 + Math.floor(st.team.rep / 25) + (st.awards.outreach > 50 ? 1 : 0) + (seniors.some((s) => s.scholar) ? 1 : 0) +
        (r.inspire ? 3 : 0), 2, Math.max(2, C.rosterCap() - st.students.length));
    for (let i = 0; i < recruits && st.students.length < C.rosterCap(); i++) st.students.push(_.student(U.pick([9, 9, 9, 10]), 10, 32 + Math.floor(st.team.rep / 5)));
    // FLL teams that have run a full season send kids up: freshmen who already know their way around a robot.
    const fllGrads = (st.fll || []).filter((t) => t.since < st.season && G.rand() < 0.6).length;
    for (let i = 0; i < fllGrads && st.students.length < C.rosterCap(); i++) st.students.push(_.student(9, 25, 45));
    if (fllGrads) C.news(fllGrads + ' FLL graduate' + (fllGrads === 1 ? ' joins' : 's join') + ' the team as freshm' + (fllGrads === 1 ? 'an' : 'en') + '.');
    if (st.bteam) {
      // The B team sends its best students up, already trained.
      let up = 0;
      for (let i = 0; i < D.BTEAM.promote && st.students.length < C.rosterCap(); i++) { st.students.push(_.student(10, 28 + 2 * C.tier(), 48 + 2 * C.tier())); up++; }
      if (up) C.news('The B team sends up ' + up + ' student' + (up === 1 ? '' : 's') + ' who already know their way around an FTC robot.');
      C.pay(D.BTEAM.renew); C.news('B team registration renewed: ' + U.money(D.BTEAM.renew) + '.');
    }
    if ((st.fll || []).length) { C.pay(D.FLL.renew * st.fll.length);
        C.news('FLL registration renewed for ' + st.fll.length + ' team' + (st.fll.length === 1 ? '' : 's') + ': ' + U.money(D.FLL.renew * st.fll.length) + '.'); }
    const kept = [];
    st.sponsors.forEach((s) => {
      if (kept.length < 6 && (r.inspire || G.rand() < 0.45 + st.team.rep / 300 + (r.met ? 0.15 : 0))) { kept.push(s); C.earn(s.amount); }
    });
    const lost = st.sponsors.length - kept.length, renewed = kept.length;
    if (r.inspire) {
      // Companies line up to back a World Inspire team.
      const pool = D.SPONSORS.filter((n) => !kept.some((k) => k.name === n));
      for (let i = 0; i < 2 && kept.length < 6 && pool.length; i++) {
        const name = pool.splice(Math.floor(G.rand() * pool.length), 1)[0], amount = 2500 + Math.round(G.rand() * 10) * 250;
        kept.push({ name, amount }); C.earn(amount);
        C.news(name + ' seeks you out after your World Inspire Award and signs on for ' + U.money(amount) + ' a year.');
      }
    }
    st.sponsors = kept;
    const mentorBill = st.mentors.reduce((a, m) => a + (m.cost || 0), 0);
    if (mentorBill) C.pay(mentorBill);
    _.payUpkeep();
    const salvaged = [];
    Object.keys(st.robot.used || {}).forEach((id) => { const n = Math.floor(st.robot.used[id] * D.SALVAGE);
        if (n) { st.inventory[id] = (st.inventory[id] || 0) + n; salvaged.push(n + ' ' + D.part(id).name); } });
    _.meet();
    st.season++; st.year++; st.phase = 'play'; st.kickoff = false; st.review = null;
    st.flags = {}; st.alloc = {}; st.overtime = false; st.light = false; st.pitched = false;
    st.awards = { portfolio: 0, outreach: Math.round(st.awards.outreach * 0.3) };
    st.lastRobot = { game: st.game, perf: C.playerPerf() };
    st.practice = Math.round(st.practice * 0.35);
    st.robot = _.freshRobot();
    G.World.newSeason(st.world);
    _.rivalSeason(st);
    if (!st.program) st.program = { tier: 0 };
    _.programSeason(st);
    _.alumniSeason(st);
    _.setupSeason(st);
    if (forgotten.length) {
      C.news('The seniors took some know-how with them: ' + forgotten.join(', ') + '.');
      C.mail('Team captain', 'Know-how lost at graduation', 'With last year\'s seniors gone, the team has slipped in: ' + forgotten.join(', ') +
        '. Relearning a lost level starts half done. Mentors and a strong engineering portfolio help keep know-how through graduation.');
    } else if (r.graduating.length && D.SKILLS.some((k) => C.has(k.id))) C.news('The seniors graduated, but the team held on to all of its know-how.');
    if (salvaged.length) C.news('Stripped last year\'s robot for parts: ' + salvaged.join(', ') + '.');
    if (mentorBill) C.news('Mentor expenses for the new season: ' + U.money(mentorBill) + '.');
    C.news('Season ' + st.season + ' begins. ' + recruits + ' new students join' + (r.graduating.length ? ', ' + r.graduating.length + ' graduated' : '') +
      '. ' + renewed + ' sponsor' + (renewed === 1 ? '' : 's') + ' renewed' + (lost ? ', ' + lost + ' left' : '') + '.');
  };
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
