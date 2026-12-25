/* FTC Manager — career: team hours: planning the week, efficiency and the work itself */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- Team hours and the plan ---------- */
  /** Team hours available this week. */
  C.hours = function () {
    const st = G.state;
    const H = D.HOURS, n = st.students.length;
    const base = C.inPre() ? n * H.perStudentMonth + H.monthBase + (st.facilities.space ? 18 : 0) + C.home().hours * 3 : n * H.perStudentWeek + H.weekBase +
      (st.facilities.space ? 6 : 0) + C.home().hours + (st.overtime ? 18 : st.light ? -D.LIGHT_WEEK.hours : 0);
    return Math.max(0, base + (st.hoursMod || 0) - C.fllHours() - C.bteamHours() - C.oaHours());
  };
  C.used = () => Object.values(G.state.alloc).reduce((a, b) => a + b, 0);
  C.locked = function (id) {
    const st = G.state, sub = st.robot.subs[id];
    if (sub) return !st.kickoff && id !== 'drive' ? 'Opens at kickoff' : !sub.active ? 'Start an upgrade first' : '';
    if (id === 'test') return Object.values(st.robot.subs).some((s) => s.level > 0) ? '' : 'Nothing to test yet';
    if (id === 'practice') return st.robot.subs.drive.level > 0 ? '' : 'Needs a drivetrain';
    if (C.skillOf(id)) return C.skillLocked(C.skillOf(id).id);
    if (C.summerOf(id)) return !C.inPre() ? 'Offseason only' : !(G.state.summer[C.summerOf(id).id] || {}).active ? 'Start the project first' : '';
    if (id === 'maintain') return !_.builtSubs().length ? 'Nothing built yet' : !C.avgWear() && !Object.values(C.wearMap()).some((v) => v > 0.5) ? 'No wear to fix' : '';
    if (id === 'offbot') return !C.inPre() ? 'Offseason only' : !C.offBot().active ? 'Start a stage first' : '';
    if (id === 'pbot') return !C.pbot().active ? 'Start it first' : '';
    return '';
  };
  C.setAlloc = function (id, delta) {
    const st = G.state;
    if (C.locked(id)) return;
    const cur = st.alloc[id] || 0;
    st.alloc[id] = U.clamp(Math.round(cur + delta), 0, cur + C.hours() - C.used());
  };
  /** Set an activity's hours outright (typed in); capped at what is still free. */
  C.setHours = function (id, value) { C.setAlloc(id, (Math.round(+value) || 0) - (G.state.alloc[id] || 0)); };
  C.sanitizeAlloc = function () {
    const st = G.state;
    Object.keys(st.alloc).forEach((id) => {
      // Drop anything this version does not know (plans from older saves).
      if (!st.robot.subs[id] && !D.ACTS.some((a) => a.id === id) && !C.skillOf(id) && id !== 'offbot' && id !== 'pbot' && !C.summerOf(id)) delete st.alloc[id];
      else if (C.locked(id)) st.alloc[id] = 0;
    });
    let over = C.used() - C.hours();
    Object.keys(st.alloc).reverse().forEach((id) => { const cut = Math.min(over, st.alloc[id]); if (cut > 0) { st.alloc[id] -= cut; over -= cut; } });
  };
  /** Hand out the idle hours: first whatever lets projects in progress finish, then the jobs
      a team usually needs (maintenance, testing, practice, the portfolio), then fundraising
      up to its cap and student training with the rest. Returns the hours assigned. */
  C.fillIdle = function () {
    const st = G.state, before = C.used();
    const free = () => C.hours() - C.used();
    const finish = (id, left) => { if (free() > 0 && !C.locked(id) && left > 0) { const want = Math.ceil(left / C.eff(id)) - (st.alloc[id] || 0);
          if (want > 0) C.setAlloc(id, Math.min(want, free())); } };
    D.SUBS.forEach((x) => { const r = st.robot.subs[x.id]; if (r.active) finish(x.id, C.levelWork(x.id) - r.progress); });
    if (st.pbot && st.pbot.active && st.pbot.season === st.season) finish('pbot', C.pbotWork() - C.pbot().progress);
    if (C.inPre() && C.offBot().active) finish('offbot', C.offBotWork() - C.offBot().progress);
    D.SUMMER.forEach((P) => { const x = (st.summer || {})[P.id]; if (x && x.active && !x.done) finish('sp_' + P.id, P.hours - x.progress); });
    Object.keys(st.alloc).forEach((k) => { const sk = C.skillOf(k);
        if (sk && st.alloc[k] > 0 && !C.maxed(sk.id)) finish(k, C.skillHours(sk.id) - (C.tree().progress[sk.id] || 0)); });
    const add = (id, h) => { if (free() > 0 && !C.locked(id) && h > 0) C.setAlloc(id, Math.min(h, free())); };
    if (!C.inPre()) {
      if (C.avgWear() >= 15) add('maintain', 10);
      if (st.robot.rel < 88) add('test', st.robot.rel < 70 ? 20 : 10);
      if (st.practice < 90) add('practice', 15);
      if (st.awards.portfolio < 70) add('portfolio', 8);
    }
    add('fundraise', C.fundCap() - (st.alloc.fundraise || 0));
    add('training', free());
    return C.used() - before;
  };

  /* ---------- Efficiency and rates ---------- */
  const FAC = {
    offbot: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, pbot: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, drive: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, intake: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, scorer: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, endgame: { printer: 0.1, cnc: 0.15, lathe: 0.1 },
    software: { sensors: 0.2, laptops: 0.1 }, maintain: { bench: 0.15, lathe: 0.1 }, test: { field: 0.3, bench: 0.2 }, practice: { field: 0.3, practicebot: 0.2 }, portfolio: { laptops: 0.1, camera: 0.1 },
    outreach: { pit: 0.15, camera: 0.1 }, fundraise: { pit: 0.15 }, training: {},
  };
  /** Equipment bonus for a job, as a fraction (0.25 = +25%). */
  C.facBonus = (id) => Object.keys(FAC[id] || {}).reduce((a, f) => a + (G.state.facilities[f] ? FAC[id][f] : 0), 0) +
    (C.kitActive() ? D.FIELD_KITS[G.state.fieldKit.type].bonus[id] || 0 : 0) + (C.pbotBuilt() ? D.PBOT[id] || 0 : 0);
  C.actSkill = (id) => (id === 'offbot' || id === 'pbot' ? 'mech' : C.summerOf(id) ? C.summerOf(id).skill : C.skillOf(id) ? D.BRANCH_SKILL[C.skillOf(id).branch] : D.sub(id) ? D.sub(id).skill : D.ACTS.find((a) => a.id === id).skill);
  /** Efficiency: how much progress one assigned hour makes (1.0 = one standard hour). */
  C.eff = function (id) {
    const k = C.actSkill(id);
    const fac = C.facBonus(id);
    const skill = k ? C.skillAvg(k) : 50;
    const boost = D.SKILL_EFF[id] ? D.SKILL_EFF[id][1] * C.power(D.SKILL_EFF[id][0]) : 0;
    return (0.5 + skill / 100) * (1 + (k ? C.mentorBonus(k) + C.traitEff(k) : 0)) * (1 + fac) * (1 + boost) * (1 + C.home().work) * C.moraleEff();
  };
  /** What one hour of each side activity produces. */
  C.RATE = { test: 0.53, practice: 0.59, portfolio: 0.35, outreach: 0.35, maintain: 8 };
  C.fundPerHour = () => C.eff('fundraise') * (9.3 + G.state.team.rep * 0.16);
  /** Fundraising runs out of easy money: hours beyond the cap bring in half as much. */
  C.fundCap = () => (C.inPre() ? D.HOURS.fundCapMonth : D.HOURS.fundCapWeek);
  C.fundYield = (hours) => Math.round(C.fundPerHour() * (Math.min(hours, C.fundCap()) + 0.5 * Math.max(0, hours - C.fundCap())));

  /* ---------- Summer projects ---------- */
  /** The summer project behind a job id (sp_<id>), or undefined. */
  C.summerOf = (id) => (typeof id === 'string' && id.startsWith('sp_') ? D.summer(id.slice(3)) : undefined);
  /** The project's effects, with the sponsor tour scaled by how generous the region's businesses are. */
  C.summerFx = function (P) {
    if (P.id !== 'tour') return P.fx;
    return Object.assign({}, P.fx, { money: Math.round(P.fx.money * C.region().sponsors / 50) * 50 });
  };
  C.summerLocked = function (pid) {
    const st = G.state, P = D.summer(pid), s = (st.summer || {})[pid];
    if (!C.inPre()) return 'Offseason only';
    if (s && s.done) return 'Done';
    if (s && s.active) return 'In progress';
    if (P.need === 'robot' && !C.offRobotPerf()) return 'Needs an offseason robot';
    if (st.team.money < P.cost) return 'Not enough money';
    return '';
  };
  C.startSummer = function (pid) {
    if (C.summerLocked(pid)) return false;
    const st = G.state, P = D.summer(pid);
    if (!st.summer) st.summer = {};
    if (P.cost) C.pay(P.cost);
    st.summer[pid] = { progress: 0, active: true, done: false };
    C.setAlloc('sp_' + pid, Math.min(Math.ceil(P.hours / C.eff('sp_' + pid)), C.hours() - C.used()));
    return true;
  };
  function finishSummer(P) {
    const fx = C.summerFx(P);
    _.applyFx(fx, {});
    C.news('Summer project finished: ' + P.name + ' (' + C.fxText(fx) + ').');
  }

  /* ---------- Open Alliance ---------- */
  C.oaHours = () => (G.state.openAlliance ? (C.inPre() ? D.OPEN_ALLIANCE.hoursMonth : D.OPEN_ALLIANCE.hoursWeek) : 0);
  C.joinOA = function () {
    const st = G.state;
    if (st.openAlliance) return false;
    st.openAlliance = true; C.sanitizeAlloc();
    C.news('The team joins the Open Alliance and starts a public build thread.');
    return true;
  };
  C.leaveOA = function () {
    const st = G.state;
    if (!st.openAlliance) return false;
    st.openAlliance = false; C.rep(-D.OPEN_ALLIANCE.leaveRep);
    C.news('The team leaves the Open Alliance. The build thread goes quiet.');
    return true;
  };

  /* ---------- A turn's work ---------- */
  function grow(k, amount) {
    const s = U.pick(G.state.students);
    const key = k || U.pick(_.SKILLS);
    s[key] = Math.min(100, s[key] + amount * (C.hasTrait(s, 'quick') ? 2 : 1));
  }
  function applyWork() {
    const st = G.state;
    C.sanitizeAlloc();
    _.fllTurn();
    Object.keys(st.alloc).forEach((id) => {
      const n = st.alloc[id];
      if (!n) return;
      const p = n * C.eff(id), sub = st.robot.subs[id];
      if (id === 'training') for (let i = 0; i < Math.round(n / 3); i++) grow(null, 1);
      else for (let i = 0; i < Math.round(n / 6); i++) grow(C.actSkill(id), 0.25);
      if (sub) {
        sub.progress += p;
        if (sub.progress < C.levelWork(id)) _.maybeSlip(id);
        if (sub.progress >= C.levelWork(id)) {
          const c = C.concept(id), key = id + ':' + sub.concept;
          const ef = D.EFFORT[sub.effort] || D.EFFORT.std;
          sub.level++; sub.progress = 0; sub.active = false; sub.slip = 0; st.alloc[id] = 0;
          if (ef.polish) { sub.polish = (sub.polish || 0) + ef.polish; st.flags.thorough = (st.flags.thorough || 0) + 1; }
          C.wearMap()[id] = (C.wearMap()[id] || 0) * 0.5; // the upgrade replaces a lot of worn parts
          if (st.kickoff) st.robot.lastUpgrade = st.week;
          st.robot.rel = Math.max(20, st.robot.rel - (c.rel + 3) * ef.rel * Math.max(0.1, 1 - 0.4 * C.power('fab') - 0.2 * C.power('power')));
          if (ef.wear) C.wearMap()[id] = (C.wearMap()[id] || 0) + ef.wear;
          st.practice = Math.max(0, st.practice - 2);
          st.knowledge[key] = Math.max(st.knowledge[key] || 0, sub.level);
          C.news(D.sub(id).name + ' upgraded to level ' + sub.level + ' (' + C.conceptName(id) + ').');
        }
      } else if (C.skillOf(id)) {
        const t = C.tree(), k = C.skillOf(id);
        t.progress[k.id] = (t.progress[k.id] || 0) + p;
        if (t.progress[k.id] >= C.skillHours(k.id)) {
          const first = !C.has(k.id);
          t.done[k.id] = C.lvl(k.id) + 1; t.progress[k.id] = 0;
          // Keep studying toward the next level; stop only once the skill is mastered.
          if (C.maxed(k.id)) st.alloc[id] = 0;
          if (first) {
            const next = D.SKILLS.filter((x) => x.req === k.id).map((x) => x.name);
            C.news('The team has learned ' + k.name + '. ' + k.desc);
            C.mail('Team captain', 'New skill: ' + k.name, k.desc + (next.length ? ' This opens up ' + next.join(' and ') + '.' : '') +
              (k.max > 1 ? ' Keep studying it to reach level 2.' : ''));
          } else C.news(k.name + ' reaches level ' + C.lvl(k.id) + ': its effect is now ×' + C.power(k.id) + '.');
        }
      } else if (C.summerOf(id)) {
        const P = C.summerOf(id), s = st.summer[P.id];
        s.progress += p;
        if (s.progress >= P.hours) { s.active = false; s.done = true; s.progress = P.hours; st.alloc[id] = 0; finishSummer(P); }
      } else if (id === 'pbot') {
        const b = C.pbot();
        b.progress += p;
        if (b.progress >= C.pbotWork()) { b.built = true; b.active = false; st.alloc[id] = 0;
            C.news('The practice robot is finished: drivers practise on it and testing runs on it, so the competition robot stays fresh.'); }
      } else if (id === 'offbot') {
        const b = C.offBot();
        b.progress += p;
        if (b.progress >= C.offBotWork()) {
          b.stage++; b.progress = 0; b.active = false; st.alloc[id] = 0;
          C.news('Offseason robot stage ' + b.stage + ' is finished: it\'s ready for ' + D.game(C.offGame()).name + ' events.');
        }
      } else if (id === 'test') st.robot.rel = Math.min(C.has('checklists') ? 99 : 96, st.robot.rel + p * C.RATE.test);
      else if (id === 'practice') { st.practice = Math.min(100, st.practice + p * C.RATE.practice); if (!C.pbotBuilt()) C.addWear(p * D.WEAR.practice); }
      else if (id === 'maintain') _.maintain(p * C.RATE.maintain);
      else if (id === 'portfolio') st.awards.portfolio = Math.min(100, st.awards.portfolio + p * C.RATE.portfolio);
      else if (id === 'outreach') {
        st.awards.outreach = Math.min(100, st.awards.outreach + p * C.RATE.outreach);
        // Outreach builds a name only so fast: each season's first few points come easily, then it tails off.
        const got = st.flags.outRep || 0, gain = p * 0.021 * Math.max(0, 1 - got / D.REP.outreachCap);
        st.flags.outRep = got + gain; C.rep(gain);
      }
      else if (id === 'fundraise') C.earn(C.fundYield(n));
    });
  }

  /* Shared with the other career files. */
  Object.assign(_, { applyWork, grow });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
