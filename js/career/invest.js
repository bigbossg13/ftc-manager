/* FTC Manager — career: upkeep, buildings and giving back */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- What the program costs to keep going ---------- */
  C.upkeep = () => Math.round(D.FACILITIES.reduce((a, f) => a + (G.state.facilities[f.id] ? f.cost * D.UPKEEP : 0), 0) / 10) * 10;
  /** Everything billed automatically when the next season starts: [label, amount]. */
  C.nextBills = function () {
    const st = G.state;
    return [
      ['Mentor expenses', st.mentors.reduce((a, m) => a + (m.cost || 0), 0)],
      ['Equipment upkeep', C.upkeep()],
      [C.home().name, C.home().running],
      ['B team registration', st.bteam ? D.BTEAM.renew : 0],
      ['FLL registration', D.FLL.renew * (st.fll || []).length],
    ].filter((x) => x[1]);
  };
  function payUpkeep() {
    const eq = C.upkeep(), home = C.home();
    if (eq) { C.pay(eq); C.news('Equipment upkeep for the season: ' + U.money(eq) + '.'); }
    if (home.running) { C.pay(home.running); C.news(home.name + ' running costs: ' + U.money(home.running) + '.'); }
  }

  /* ---------- Buildings ---------- */
  C.home = () => D.HOMES[G.state.home || 0];
  C.homeLocked = function () {
    const st = G.state, next = D.HOMES[(st.home || 0) + 1];
    if (!next) return 'Nothing bigger to move to';
    if (!st.facilities.space) return 'Needs the Bigger Workshop first';
    return st.team.money < next.cost ? 'Not enough money' : '';
  };
  C.moveUp = function () {
    if (C.homeLocked()) return false;
    const st = G.state, next = D.HOMES[(st.home || 0) + 1];
    C.pay(next.cost); st.home = (st.home || 0) + 1;
    st.morale = U.clamp(st.morale + 6, 5, 100);
    C.news('🏠 Moving day! The team now works out of its own ' + next.name.toLowerCase() + ' (' + U.money(next.cost) + '). Morale +6.');
    return true;
  };
  /** Give up the building for the next one down, to stop its running costs. Nothing is refunded. */
  C.moveDown = function () {
    const st = G.state;
    if (!st.home) return false;
    const was = C.home(); st.home--;
    st.morale = U.clamp(st.morale - 6, 5, 100);
    C.sanitizeAlloc();
    C.news('The team gives up its ' + was.name.toLowerCase() + ' and moves back to a ' + C.home().name.toLowerCase() + '.');
    return true;
  };

  /* ---------- Scholarships and rookie grants ---------- */
  C.scholarshipLocked = function (id) {
    const st = G.state, s = st.students.find((x) => x.id === id);
    if (!s || s.grade < 12) return 'Seniors only';
    if (s.scholar) return 'Awarded';
    return st.team.money < D.SCHOLARSHIP.cost ? 'Not enough money' : '';
  };
  C.scholarship = function (id) {
    if (C.scholarshipLocked(id)) return false;
    const st = G.state, s = st.students.find((x) => x.id === id), X = D.SCHOLARSHIP;
    C.pay(X.cost); s.scholar = true;
    st.morale = U.clamp(st.morale + X.morale, 5, 100);
    st.awards.outreach = Math.min(100, st.awards.outreach + X.outreach);
    C.rep(X.rep);
    C.news('🎓 ' + s.name + ' receives a team scholarship of ' + U.money(X.cost) + '. Morale +' + X.morale + '.');
    C.grantDream('college', (x) => x.id === id);
    return true;
  };
  const grants = () => { const g = G.state.grants; return g && g.season === G.state.season ? g.n : 0; };
  C.grantsLeft = () => D.ROOKIE_GRANT.max - grants();
  C.rookieLocked = () => (!C.grantsLeft() ? 'All given this season' : G.state.team.money < D.ROOKIE_GRANT.cost ? 'Not enough money' : '');
  /** Fund one of the region's weakest teams. They get better, and they do not forget who helped. */
  C.rookieGrant = function () {
    if (C.rookieLocked()) return false;
    const st = G.state, X = D.ROOKIE_GRANT;
    const t = U.pick(st.world.teams.filter((x) => !x.backed && !x.rival).sort((a, b) => a.rating - b.rating).slice(0, 10));
    if (!t) return false;
    C.pay(X.cost);
    st.grants = { season: st.season, n: grants() + 1 };
    t.rating = Math.min(94, t.rating + X.rating); t.backed = st.season;
    st.awards.outreach = Math.min(100, st.awards.outreach + X.outreach);
    C.rep(X.rep);
    C.news('🤝 A ' + U.money(X.cost) + ' grant from your program keeps team ' + t.num + ' ' + t.name + ' running. They won\'t forget it.');
    return true;
  };

  /* ---------- Hosting ---------- */
  C.hostLocked = function () {
    const st = G.state;
    if (st.hosted === st.season) return 'Done this season';
    if (st.hosting) return 'Booked for this month';
    if (!C.inPre()) return 'Offseason only';
    if (C.tier() < D.HOST.minTier) return 'Needs a ' + D.PROGRAM[D.HOST.minTier].name;
    if (!st.facilities.field) return 'Needs a Field Perimeter & Tiles';
    if (C.hours() - C.used() < D.HOST.hours && C.hours() < D.HOST.hours) return 'Needs ' + D.HOST.hours + ' team hours';
    return st.team.money < D.HOST.cost ? 'Not enough money' : '';
  };
  C.hostEvent = function () {
    if (C.hostLocked()) return false;
    const st = G.state;
    C.pay(D.HOST.cost); st.hosting = true;
    st.hoursMod = (st.hoursMod || 0) - D.HOST.hours;
    C.sanitizeAlloc();
    C.news('Booked: the ' + st.team.name + ' Invitational, at the end of ' + C.dateLabel() + ' (' + U.money(D.HOST.cost) + ').');
    return true;
  };
  function hostTurn() {
    const st = G.state, H = D.HOST;
    if (!st.hosting) return;
    st.hosting = false; st.hosted = st.season;
    const back = Math.round(U.rint(H.back[0], H.back[1]) * C.region().sponsors / 50) * 50;
    const field = U.shuffle(st.world.teams).slice(0, 16), winner = field.slice().sort((a, b) => b.rating + U.bell() * 15 - a.rating)[0];
    C.earn(back);
    C.rep(H.rep);
    st.morale = U.clamp(st.morale + H.morale, 5, 100);
    st.practice = U.clamp(st.practice + H.practice, 0, 100);
    st.awards.outreach = Math.min(100, st.awards.outreach + H.outreach);
    field.forEach((t) => { st.scoutBook[t.id] = Math.min(15, (st.scoutBook[t.id] || 0) + 4); });
    C.news('🏟️ Sixteen teams came to the ' + st.team.name + ' Invitational and ' + winner.num + ' ' + winner.name + ' won it. Entry fees and pizza brought back ' +
      U.money(back) + '. Outreach +' + H.outreach + ', morale +' + H.morale + ', driver practice +' + H.practice + '.');
  }

  /* Shared with the other career files. */
  Object.assign(_, { hostTurn, payUpkeep });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
