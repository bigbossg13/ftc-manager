/* FTC Manager — career: the program's growth, money, sponsors and feeder teams */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- Program tiers ---------- */
  C.tier = () => (G.state.program ? G.state.program.tier : 0);
  C.tierInfo = (t) => D.PROGRAM[t == null ? C.tier() : t];
  C.rosterCap = () => C.tierInfo().roster;
  /** What the next tier still needs, as a list of short phrases ([] when it is met). */
  C.tierNeeds = function (t) {
    const st = G.state, P = D.PROGRAM[t], out = [];
    if (!P || !P.need) return out;
    const n = P.need, done = st.history.length, met = st.history.filter((h) => h.met).length;
    const banners = st.banners.filter((b) => b.season > st.season - 3 && !b.bteam).length;
    if (n.seasons && done < n.seasons) out.push(n.seasons + ' season' + (n.seasons === 1 ? '' : 's') + ' played (' + done + ')');
    if (n.rep && st.team.rep < n.rep) out.push('reputation ' + n.rep + ' (' + Math.round(st.team.rep) + ')');
    if (n.met && met < n.met) out.push('season goal met ' + n.met + ' times (' + met + ')');
    if (n.banners && banners < n.banners) out.push(n.banners + ' banners in the last three seasons (' + banners + ')');
    return out;
  };
  /** At the turn of a season: move up a tier if the bar is met, then the school pays its share. */
  function programSeason(st) {
    const next = C.tier() + 1;
    if (D.PROGRAM[next] && !C.tierNeeds(next).length) {
      st.program.tier = next;
      C.news('The program is now a ' + D.PROGRAM[next].name + '. ' + D.PROGRAM[next].desc);
      C.mail('School principal', 'The program moves up: ' + D.PROGRAM[next].name, D.PROGRAM[next].desc + ' The school will put ' +
        U.money(D.PROGRAM[next].funding) + ' toward each season, and the team can carry up to ' + D.PROGRAM[next].roster + ' students.');
      st.inbox[0].date = D.MONTHS[0]; // sent as the new season opens, before the calendar resets
    }
    const fund = C.tierInfo().funding;
    if (fund) { C.earn(fund); C.news('School funding for the season: ' + U.money(fund) + '.'); }
  }

  /* ---------- B team ---------- */
  C.bteamHours = () => (G.state.bteam ? (C.inPre() ? D.BTEAM.hoursMonth : D.BTEAM.hoursWeek) : 0);
  C.bteamLocked = function () {
    const st = G.state;
    if (st.bteam) return 'Already running';
    if (C.tier() < D.BTEAM.minTier) return 'Needs a ' + D.PROGRAM[D.BTEAM.minTier].name;
    if (st.team.money < D.BTEAM.start) return 'Not enough money';
    return '';
  };
  C.startBTeam = function () {
    if (C.bteamLocked()) return false;
    const st = G.state, used = {};
    st.world.teams.forEach((t) => { used[t.num] = 1; });
    let num = st.team.number + 1;
    while (used[num] || num === st.team.number) num = U.rint(10000, 29999);
    C.pay(D.BTEAM.start);
    st.bteam = { name: st.team.name + ' B', number: num, since: st.season, history: [] };
    C.sanitizeAlloc();
    C.news('Team ' + num + ' ' + st.bteam.name + ' is registered: a second FTC team for newer students (' + U.money(D.BTEAM.start) +
      '). Your team coaches it every ' + C.turn() + '.');
    return true;
  };
  C.closeBTeam = function () {
    const st = G.state;
    if (!st.bteam) return false;
    C.news(st.bteam.name + ' is folded into the main team.');
    st.bteam = null;
    return true;
  };
  /** How strong the B team is this season: it grows with the program, its age and the mentors. */
  C.bteamRating = function () {
    const st = G.state, b = st.bteam;
    return b ? Math.round(U.clamp(26 + 4 * C.tier() + 3 * Math.min(4, st.season - b.since) + 1.5 * st.mentors.length + C.skillAvg('mech') * 0.15, 15, 75)) : 0;
  };
  /** The B team plays the Autumn Qualifier week; the result comes back as news. */
  function bteamEvent(st) {
    const b = st.bteam;
    const field = U.shuffle(st.world.teams).slice(0, 23).map((t) => t.rating * W_PROGRESS(st.week) + U.bell() * 8);
    const mine = C.bteamRating() + U.bell() * 8, rank = 1 + field.filter((v) => v > mine).length;
    const roll = G.rand(), result = rank <= 2 ? (roll < 0.45 ? 'Winning Alliance' : roll < 0.8 ? 'Finalist' : '3rd place') : rank <= 6 ? (roll < 0.15 ? 'Winning Alliance' : roll < 0.4 ? 'Finalist' : '3rd place') : rank <= 10 &&
      roll < 0.4 ? 'Semifinalist' : 'Not selected';
    b.history.push({ season: st.season, rank, result });
    C.rep(result === 'Winning Alliance' ? 2 : result === 'Not selected' ? 0 : 0.5);
    if (result === 'Winning Alliance') st.banners.push({ season: st.season, text: 'B team: Winning Alliance', sub: b.number + ' ' + b.name, bteam: true });
    C.news('Your B team, ' + b.number + ' ' + b.name + ', played its qualifier: ranked ' + rank + ' of 24, ' + result.toLowerCase() + '.');
  }
  const W_PROGRESS = (week) => G.World.progress(week);

  /* ---------- Alumni network ---------- */
  /** The alumni list, converting records from the earlier format ({area, best: number}). */
  const alumList = (st) => {
    st.alumni = st.alumni || [];
    st.alumni.forEach((a) => { if (typeof a.best === 'number') { a.level = a.best; a.best = a.area || 'mech'; } });
    return st.alumni;
  };
  C.alumni = () => alumList(G.state);
  const yearsOut = (a) => G.state.year + 1 - a.year;
  /** What an alum is up to now, for the Alumni page. */
  C.alumStatus = function (a) {
    const st = G.state;
    if (st.mentors.some((m) => m.alum === a.name)) return 'Mentoring the team';
    if (st.mentorPool.some((m) => m.alum === a.name)) return 'Offering to mentor';
    if (a.coaching) return 'Coaches team ' + a.coaching;
    if (st.sponsors.some((s) => s.alum === a.name) || st.offers.some((s) => s.alum === a.name)) return 'Runs a company that backs the team';
    if (a.judged) return 'Volunteers as a judge';
    return yearsOut(a) <= 4 ? 'In college' : 'Working as an engineer';
  };
  /** Seniors leave for the alumni network. */
  function graduate(st, seniors) {
    seniors.forEach((s) => {
      const best = _.SKILLS.slice().sort((a, b) => s[b] - s[a])[0];
      C.alumni().push({ name: s.name, year: st.year + 1, best, level: s[best], drove: C.ROLES.some((r) => st.driveTeam[r] === s.id), happy: !!(s.dream && s.dream.done) });
    });
  }
  /** Each season some alumni come back into the program's story. */
  function alumniSeason(st) {
    const ready = C.alumni().filter((a) => yearsOut(a) >= 3 && !a.coaching);
    // An alum takes over a rival team: they learned from the best.
    if (ready.length && G.rand() < 0.3) {
      const a = U.pick(ready), t = U.pick(st.world.teams.filter((x) => !x.coach && x.num !== 23511 && x.num !== 23383));
      if (t) { t.coach = a.name; t.rating = Math.min(94, t.rating + 4); a.coaching = t.num;
          C.news('Alum ' + a.name + ' (class of ' + a.year + ') is now head coach of rival team ' + t.num + ' ' + t.name + '.'); }
    }
  }
  /** An alum who has been out a few years may turn up in the mentor market, at a discount. */
  function alumMentor(st, announce) {
    const cand = alumList(st).filter((a) => st.year + 1 - a.year >= 4 && !a.coaching && !st.mentors.some((m) => m.alum === a.name));
    if (!cand.length || G.rand() > 0.5) return;
    const a = U.pick(cand), area = { mech: 'mech', soft: 'soft', drive: 'drive', biz: 'biz' }[a.best], skill = U.clamp(Math.round(a.level / 18), 2, 5);
    const i = st.mentorPool.findIndex((m) => m.area === area);
    const m = { id: _.newId('m'), name: a.name, alum: a.name, bg: 'Alum, class of ' +
        a.year, area, skill, minRep: 0, cost: Math.round((100 + skill * 110) * 0.4 / 10) * 10 };
    if (i >= 0) st.mentorPool[i] = m; else st.mentorPool.push(m);
    if (announce) C.news(a.name + ', class of ' + a.year + ', wants to come back and mentor. Find them under Team → Mentors.');
  }
  /** Sponsor offer from an alum's company. */
  function alumOffer(st, offers) {
    const cand = alumList(st).filter((a) => st.year + 1 - a.year >= 6);
    if (!cand.length || G.rand() > 0.45) return offers;
    const a = U.pick(cand), name = a.name.split(' ').slice(-1)[0] + ' ' + U.pick(['Engineering', 'Robotics', 'Labs', 'Automation', 'Design']);
    if (offers.some((o) => o.name === name) || st.sponsors.some((o) => o.name === name)) return offers;
    return offers.concat([{ name, alum: a.name, minRep: 0, amount: Math.round(1200 * C.region().sponsors / 50) * 50 }]);
  }
  /** At a judged event an alum may be on the judging panel. */
  function alumJudge(st, ev) {
    if (ev.type === 'offseason' || ev.type === 'meet') return;
    const cand = C.alumni().filter((a) => yearsOut(a) >= 4);
    if (!cand.length || G.rand() > Math.min(0.35, 0.06 * cand.length)) return;
    const a = U.pick(cand);
    a.judged = true; ev.alumJudge = a.name;
    ev.feed.push('Your alum ' + a.name + ' is judging here. They sit out your interview, but the panel has heard plenty about your program.');
  }
  /** Rivals at this event coached by your alumni. */
  function alumRivals(ev) {
    ev.teams.forEach((t) => { const w = G.state.world.teams.find((x) => x.id === t.id);
        if (w && w.coach) ev.feed.push('Your alum ' + w.coach + ' is here coaching team ' + w.num + ' ' + w.name + '.'); });
  }

  /* ---------- FLL feeder teams ---------- */
  /** Student hours this turn spent coaching the program's FIRST LEGO League teams. */
  C.fllHours = () => (G.state.fll || []).length * (C.inPre() ? D.FLL.hoursMonth : D.FLL.hoursWeek);
  C.fllLocked = function () {
    const st = G.state;
    if ((st.fll || []).length >= D.FLL.max) return 'At most ' + D.FLL.max + ' teams';
    if (st.team.money < D.FLL.start) return 'Not enough money';
    return '';
  };
  C.startFll = function () {
    if (C.fllLocked()) return false;
    const st = G.state;
    if (!st.fll) st.fll = [];
    const name = st.team.name + ' ' + D.FLL.names.find((n) => !st.fll.some((t) => t.name.endsWith(n)));
    C.pay(D.FLL.start);
    st.fll.push({ name, since: st.season });
    C.sanitizeAlloc();
    C.news('The program starts a FIRST LEGO League team, ' + name + ': ' + U.money(D.FLL.start) +
      ' for kits and registration. Students will coach it every ' + C.turn() + '.');
    return true;
  };
  C.closeFll = function (i) {
    const st = G.state, t = (st.fll || [])[i];
    if (!t) return false;
    st.fll.splice(i, 1);
    C.rep(-1);
    C.news(t.name + ' is folded. The families are disappointed.');
    return true;
  };
  /** Outreach from coaching the FLL teams, every turn. */
  function fllTurn() {
    const st = G.state, n = (st.fll || []).length;
    if (!n) return;
    st.awards.outreach = Math.min(100, st.awards.outreach + n * (C.inPre() ? D.FLL.outreachMonth : D.FLL.outreachWeek));
    C.rep(n * 0.1);
  }

  /* ---------- Sponsors, equipment and vendor products ---------- */
  C.pitchChance = (o) => U.clamp(0.55 + (G.state.team.rep - o.minRep) / 35 + (C.skillAvg('biz') - 30) / 250 + Math.min(0.15, C.traitTotal('pitch')) + 0.15 * C.power('deck') + (o.alum ? 0.3 : 0), 0.05, 0.95);
  C.pitch = function (i) {
    const st = G.state, o = st.offers[i];
    if (!o || st.pitched) return null;
    st.pitched = true;
    st.offers.splice(i, 1);
    if (G.rand() < C.pitchChance(o)) {
      st.sponsors.push({ name: o.name, amount: o.amount });
      C.earn(o.amount);
      C.news(o.name + ' signs on as a sponsor: ' + U.money(o.amount) + '.');
      if (o.rival) C.addHeat(o.rival, 6);
      return true;
    }
    C.news(o.name + ' passes on sponsoring the team this year.');
    return false;
  };
  C.buy = function (id) {
    const st = G.state, f = D.FACILITIES.find((x) => x.id === id);
    if (!f || st.facilities[id] || st.team.money < f.cost) return false;
    C.pay(f.cost); st.facilities[id] = true;
    return true;
  };
  C.vendorOpen = () => !C.inPre() || G.state.month >= D.VENDOR_MONTH;
  C.buyPerk = function (id) {
    const st = G.state, x = D.VENDOR.find((p) => p.id === id);
    if (!x || st.perks[id] || !st.vendor.includes(id) || !C.vendorOpen() || st.team.money < x.cost) return false;
    C.pay(x.cost); st.perks[id] = true;
    return true;
  };

  /* Shared with the other career files. */
  Object.assign(_, { alumJudge, alumMentor, alumOffer, alumRivals, alumniSeason, bteamEvent, fllTurn, graduate, programSeason });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
