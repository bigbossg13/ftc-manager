/* FTC Manager — career: students, the drive team, mentors, morale and the event crew */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career;

  /* ---------- Drive team ---------- */
  C.driverSkill = function () {
    const st = G.state, dt = st.driveTeam;
    const val = (role) => {
      const m = C.coachMentor();
      if (role === 'coach' && m) return C.mentorCoachSkill(m);
      const s = st.students.find((x) => x.id === dt[role]); return s ? s.drive : 10;
    };
    const skill = val('driver') * 0.5 + val('operator') * 0.25 + val('coach') * 0.15 + val('human') * 0.1;
    return Math.round(U.clamp(0.45 * skill + 0.45 * st.practice + 40 * C.mentorBonus('drive') + 5 + 6 * C.power('assist') + 5 * C.power('strategy') +
      C.driveChemistry().total, 5, 100));
  };
  C.ROLES = ['driver', 'operator', 'coach', 'human'];
  C.ROLE_NAMES = { driver: 'Driver', operator: 'Operator', coach: 'Drive Coach', human: 'Human Player' };
  C.setRole = function (studentId, role) {
    const dt = G.state.driveTeam;
    const old = C.ROLES.find((r) => dt[r] === studentId);
    // A mentor can only be the drive coach: never swap one into a student's old role.
    const fromMentor = !!role && C.isMentorRef(dt[role]);
    if (fromMentor && C.coachLocked()) return false;
    if (old) dt[old] = role && !fromMentor ? dt[role] : null;
    if (role) dt[role] = studentId;
    // Only refill a role that a mentor swap left empty; a role cleared on purpose stays empty.
    if (old && fromMentor) C.autoDriveTeam();
  };
  /* The drive coach may be an adult mentor instead of a student: driveTeam.coach is then 'm:<name>'. */
  C.isMentorRef = (ref) => typeof ref === 'string' && ref.indexOf('m:') === 0;
  /** A mentor's stable key: its id, or its name for mentors from older saves. */
  C.mentorKey = (m) => m.id || m.name;
  C.isCoach = (m) => G.state.driveTeam.coach === 'm:' + C.mentorKey(m);
  C.coachMentor = function () {
    const ref = G.state.driveTeam.coach;
    return C.isMentorRef(ref) ? G.state.mentors.find((m) => C.mentorKey(m) === ref.slice(2)) || null : null;
  };
  /** The drive team is fixed once you have played a match at an event, like the event crew. */
  C.coachLocked = () => !!(G.state.event && G.state.event.crewLocked);
  /** A drive coach mentor's rating: a Drive Coach specialist is far better than another kind of mentor. */
  C.mentorCoachSkill = (m) => (m.area === 'drive' ? 40 + m.skill * 12 : 25 + m.skill * 7);
  C.setMentorCoach = function (i) {
    const m = G.state.mentors[i];
    if (!m || C.coachLocked()) return false;
    G.state.driveTeam.coach = 'm:' + C.mentorKey(m);
    C.news(m.name + ' takes over as drive coach. The student who held the role joins the event crew.');
    return true;
  };
  /** Hand the drive coach role back to the best free student. */
  C.clearMentorCoach = function () { if (!C.coachLocked() && C.isMentorRef(G.state.driveTeam.coach)) { G.state.driveTeam.coach = null; C.autoDriveTeam(); } };
  C.autoDriveTeam = function () {
    const st = G.state, dt = st.driveTeam, by = st.students.slice().sort((a, b) => C.driveValue(b) - C.driveValue(a));
    C.ROLES.forEach((role) => {
      if (st.students.some((s) => s.id === dt[role])) return;
      if (role === 'coach' && C.coachMentor()) return;
      const free = by.find((s) => !C.ROLES.some((r) => dt[r] === s.id));
      dt[role] = free ? free.id : null;
    });
  };

  /* ---------- Skills and mentors as a whole ---------- */
  C.skillAvg = function (k) {
    const top = G.state.students.map((s) => s[k]).sort((a, b) => b - a).slice(0, 6);
    return U.avg(top);
  };
  C.mentorBonus = (k) => G.state.mentors.filter((m) => m.area === k).reduce((a, m) => a + 0.06 * m.skill, 0);
  C.mentorSlots = () => 3 + (G.state.facilities.space ? 1 : 0) + C.home().slots;
  C.invite = function (i) {
    const st = G.state, m = st.mentorPool[i];
    if (!m || st.mentors.length >= C.mentorSlots() || st.team.rep < m.minRep || st.team.money < m.cost) return false;
    C.pay(m.cost);
    st.mentors.push(m); st.mentorPool.splice(i, 1);
    C.news(m.name + ' joins as a ' + D.MENTOR_AREAS[m.area] + ' mentor. Expenses for the season: ' + U.money(m.cost) + '.');
    return true;
  };
  C.dismiss = function (i) {
    const st = G.state, m = st.mentors.splice(i, 1)[0];
    if (m && st.compass === m.name) st.compass = null;
    if (m && st.driveTeam.coach === 'm:' + C.mentorKey(m)) { st.driveTeam.coach = null; C.autoDriveTeam(); }
  };
  /** One mentor per season can be put forward for the Compass Award. */
  C.nominate = function (i) { const m = G.state.mentors[i]; if (m) G.state.compass = m.name; };

  /* ---------- Morale ---------- */
  /** How much of a normal week's work an hour gets done at this morale. */
  C.moraleEff = () => 0.7 + 0.3 * G.state.morale / 100;
  C.moraleCost = (a) => Math.round(a.perStudent * Math.max(4, G.state.students.length) / 5) * 5;
  /** Why a morale boost can't be bought now, or ''. */
  C.moraleLocked = function (id) {
    const st = G.state, a = D.MORALE_ACTS.find((x) => x.id === id), used = (st.moraleUsed || {})[id];
    if (!a) return 'Unknown';
    if (used && (a.season ? used.season === st.season : (st.turnNo || 0) - used.turn < a.every)) {
      if (a.season) return 'Already done this season';
      const left = a.every - ((st.turnNo || 0) - used.turn);
      return left === a.every ? 'Done this ' + C.turn() : 'Again in ' + left + ' ' + C.turn() + (left === 1 ? '' : 's');
    }
    if (st.morale >= 100) return 'Morale is already full';
    if (st.team.money < C.moraleCost(a)) return 'Not enough money';
    return '';
  };
  C.boostMorale = function (id) {
    const st = G.state, a = D.MORALE_ACTS.find((x) => x.id === id);
    if (C.moraleLocked(id)) return false;
    const cost = C.moraleCost(a), before = st.morale;
    C.pay(cost);
    st.morale = U.clamp(st.morale + a.morale, 5, 100);
    if (a.rep) C.rep(a.rep);
    (st.moraleUsed = st.moraleUsed || {})[id] = { turn: st.turnNo || 0, season: st.season };
    C.news(a.name + ' (' + U.money(cost) + '): morale ' + Math.round(before) + ' → ' + Math.round(st.morale) + (a.rep ? ', reputation +' + a.rep : '') + '.');
    return true;
  };
  /** Overtime, normal or a light week ('over' | 'normal' | 'light'). */
  C.setPace = function (v) {
    const st = G.state;
    st.overtime = v === 'over'; st.light = v === 'light';
    C.sanitizeAlloc();
  };

  /* ---------- Event crew: students not on the drive team scout or work the pit ---------- */
  C.crewPool = () => Math.max(0, G.state.students.length - C.ROLES.length + (C.coachMentor() ? 1 : 0));
  /** Scouts in the stands; the rest of the crew stays in the pit. */
  C.scouts = function () { const st = G.state, pool = C.crewPool(); return U.clamp(st.scouts == null ? Math.ceil(pool / 2) : st.scouts, 0, pool); };
  C.eventScouts = () => { const ev = G.state.event; return ev && ev.scouts != null ? U.clamp(ev.scouts, 0, C.crewPool()) : C.scouts(); };
  C.setScouts = function (delta) {
    const st = G.state, ev = st.event;
    if (ev && ev.crewLocked) return false;
    st.scouts = U.clamp(C.scouts() + delta, 0, C.crewPool());
    if (ev) ev.scouts = st.scouts;
    return true;
  };
  /** Scouting accuracy, 0-100: more scouts and the Match Scouting skill see more clearly. */
  C.scoutAccuracy = (scouts) => U.clamp(25 + 7 * (scouts == null ? C.eventScouts() : scouts) + 25 * C.power('scouting') + C.pitFx().scout + C.crewTrait('scout') + C.prepFx('scout'), 0, 100);
  /** Reliability gained at an event from students keeping the robot running. */
  C.pitBonus = () => Math.round((C.crewPool() - C.eventScouts()) * 1.5) + (G.state.facilities.batteries ? 2 : 0) + C.pitFx().rel + C.crewTrait('pit');
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
