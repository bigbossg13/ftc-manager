/* FTC Manager — career: the inbox: notices and decisions */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- Inbox ---------- */
  C.mail = function (from, title, body) {
    const st = G.state;
    st.inbox.unshift({ id: 'm' + st.inbox.length + '_' + Math.floor(G.rand() * 1e6), info: true, done: true, from, title, body, date: C.dateLabel(), season: st.season });
    if (st.inbox.length > 40) st.inbox.length = 40;
  };
  /** Put a fixed decision (one never rolled at random) on the desk now. */
  C.ask = function (tid) {
    const st = G.state;
    st.inbox.unshift({ id: 'd' + st.season + '_' + tid + '_' +
        Math.floor(G.rand() * 1e6), t: tid, vars: pickVars(), scale: 1, done: false, date: C.dateLabel(), season: st.season });
  };
  C.pending = () => G.state.inbox.filter((m) => !m.done).length;
  const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (whole, k) => (vars && vars[k]) || '');
  C.msgText = (m, key) => { const t = D.INBOX.find((x) => x.id === m.t); return fill(t ? t[key] : m[key], m.vars); };
  /* Each message rolls its own scale, so the same decision costs and pays a bit differently every time. */
  const SCALED = ['money', 'hours', 'rep', 'morale', 'rel', 'practice', 'portfolio', 'outreach', 'skillUp'];
  function scaleFx(fx, k) {
    if (!k || k === 1) return fx;
    const out = Object.assign({}, fx);
    SCALED.forEach((key) => {
      if (typeof out[key] !== 'number') return;
      const v = out[key] * k;
      out[key] = key === 'money' ? Math.round(v / 10) * 10 : key === 'rep' ? Math.round(v * 2) / 2 : Math.round(v);
    });
    return out;
  }
  C.msgOptions = function (m) {
    if (m.info) return [];
    const opts = D.INBOX.find((x) => x.id === m.t).options;
    return opts.map((o) => Object.assign({}, o, { label: fill(o.label, m.vars), fx: scaleFx(o.fx, m.scale),
      risk: o.risk && Object.assign({}, o.risk, { win: Object.assign({}, o.risk.win, { fx: scaleFx(o.risk.win.fx, m.scale) }), lose: Object.assign({}, o.risk.lose, { fx: scaleFx(o.risk.lose.fx, m.scale) }) }) }));
  };
  /** Whether an inbox message or happening can come up right now. */
  function eligible(t, pre) {
    const st = G.state, hasRobot = st.kickoff && Object.values(st.robot.subs).some((s) => s.level > 0);
    if (!(t.when === 'any' || t.when === (pre ? 'pre' : 'season'))) return false;
    switch (t.need) {
      case 'sponsor': return st.sponsors.length > 0;
      case 'mentor': return st.mentors.length > 0;
      case 'robot': return hasRobot;
      case 'senior': return st.students.some((x) => x.grade >= 12);
      case 'rival': return C.rivals().length > 0;
      case 'rivalPoach': return st.mentors.length > 0 && C.rivals().some((x) => x.r.kind === 'poacher');
      case 'friends': return st.students.some((x) => x.friend);
      case 'benched': return st.students.length > C.ROLES.length;
      case 'space': return st.students.length < C.rosterCap();
      case 'many': return st.students.length > 6;
      case 'slot': return st.mentors.length < C.mentorSlots();
      case 'alumni': return C.alumni().length >= 5;
      case 'decade': return st.mentors.length > 0 && st.season >= 2 && !st.decadeDone;
      default: return true;
    }
  }
  function pickVars() {
    const st = G.state, dt = st.driveTeam;
    const offDrive = st.students.filter((x) => !C.ROLES.some((r) => dt[r] === x.id));
    const seniors = st.students.filter((x) => x.grade >= 12);
    const a = U.pick(st.students.filter((x) => x.friend && C.friendOf(x)).concat(null)) || st.students.find((x) => x.friend && C.friendOf(x));
    const v = { friendA: a ? a.name : '', friendB: a ? C.friendOf(a).name : '', sponsor: st.sponsors.length ? U.pick(st.sponsors).name : '', mentor: st.mentors.length ? U.pick(st.mentors).name : '',
      student: (offDrive.length ? U.pick(offDrive) : U.pick(st.students) || {}).name || '', senior: seniors.length ? U.pick(seniors).name : '',
      skill: U.pick(_.SKILLS) };
    return Object.assign(v, C.rivalVars());
  }
  const SKILL_WORDS = { mech: 'mechanical work', soft: 'programming', drive: 'driving', biz: 'business and outreach' };
  function rollInbox(quiet) {
    const st = G.state, pre = C.inPre();
    // One or, now and then, two decisions land on the desk.
    const count = G.rand() < (pre ? 0.85 : 0.55) ? (G.rand() < 0.22 ? 2 : 1) : 0;
    for (let n = 0; n < count; n++) {
      const ok = D.INBOX.filter((t) => !st.recent.includes(t.id) && eligible(t, pre));
      if (!ok.length) break;
      const t = U.pick(ok);
      st.inbox.unshift({ id: 'd' + st.season + '_' +
          Math.floor(G.rand() * 1e9), t: t.id, vars: pickVars(), scale: Math.round((0.7 +
              G.rand() * 0.65) * 100) / 100, done: false, date: C.dateLabel(), season: st.season });
      st.recent.push(t.id);
      if (st.recent.length > 14) st.recent.shift();
      if (t.need === 'decade') st.decadeDone = true; // once a career
    }
    // Things that just happen, good and bad.
    if (quiet || G.rand() > (pre ? 0.3 : 0.28)) return;
    st.recentHap = st.recentHap || [];
    const ok = D.HAPPENINGS.filter((h) => !st.recentHap.includes(h.id) && eligible(h, pre));
    if (!ok.length) return;
    const h = U.pick(ok), vars = Object.assign(pickVars(), h.skill ? { skill: h.skill } : {}), fx = scaleFx(h.fx, 0.7 + G.rand() * 0.65);
    vars.skillName = SKILL_WORDS[vars.skill];
    applyFx(fx, vars);
    const body = fill(h.body.replace('{skill}', '{skillName}'), vars), what = C.fxText(fx);
    C.mail('Around the team', h.title, body + (what ? ' (' + what + ')' : ''));
    C.news(h.title + ': ' + body.charAt(0).toLowerCase() + body.slice(1) + (what ? ' ' + what + '.' : ''));
    st.recentHap.push(h.id);
    if (st.recentHap.length > 6) st.recentHap.shift();
  }
  /** Plain-language summary of what an option does. */
  C.fxText = function (fx) {
    const out = [], sign = (n) => (n > 0 ? '+' : '−') + Math.abs(n);
    if (fx.hours) out.push(sign(fx.hours) + ' h this ' + C.turn());
    if (fx.money) out.push((fx.money > 0 ? '+' : '−') + U.money(Math.abs(fx.money)));
    [['rep', 'reputation'], ['morale', 'morale'], ['rel', 'reliability'], ['practice', 'practice'], ['portfolio', 'portfolio'], ['outreach', 'outreach']].forEach((x) => { if (fx[x[0]]) out.push(sign(fx[x[0]]) + ' ' + x[1]); });
    if (fx.train) out.push('students learn');
    if (fx.heat) out.push('rivalry ' + (fx.heat > 0 ? 'heats up' : 'cools'));
    if (fx.scoutRival) out.push('scout the rival');
    if (fx.loseMentor) out.push('the mentor leaves');
    if (fx.split) out.push('a friendship ends');
    if (fx.work) out.push((Object.keys(fx.work).length === D.SUBS.length ? 'all robot' : Object.keys(fx.work).map((id) => D.sub(id).name).join(', ')) +
        ' work −' + Math.round(Object.values(fx.work)[0] * 100) + '% this season');
    if (fx.skillUp) out.push('+' + fx.skillUp + ' skill for one student');
    if (fx.recruit) out.push('+' + fx.recruit + ' experienced student');
    if (fx.loseStudent) out.push('a student leaves');
    if (fx.addMentor) out.push('a free mentor joins');
    if (fx.parts) out.push(Object.keys(fx.parts).map((id) => (fx.parts[id] > 0 ? '+' : '−') + Math.abs(fx.parts[id]) + ' ' + D.part(id).name).join(', '));
    return out.join(' · ');
  };
  function applyFx(fx, vars) {
    const st = G.state;
    if (fx.money > 0) C.earn(fx.money); else if (fx.money < 0) C.pay(-fx.money);
    if (fx.rep) C.rep(fx.rep);
    if (fx.morale) st.morale = U.clamp(st.morale + fx.morale, 5, 100);
    if (fx.hours) { st.hoursMod = (st.hoursMod || 0) + fx.hours; C.sanitizeAlloc(); }
    if (fx.rel) st.robot.rel = U.clamp(st.robot.rel + fx.rel, 20, 96);
    if (fx.practice) st.practice = U.clamp(st.practice + fx.practice, 0, 100);
    if (fx.portfolio) st.awards.portfolio = Math.min(100, st.awards.portfolio + fx.portfolio);
    if (fx.outreach) st.awards.outreach = Math.min(100, st.awards.outreach + fx.outreach);
    if (fx.work) { st.summerWork = st.summerWork || {}; Object.keys(fx.work).forEach((id) => { st.summerWork[id] = Math.max(st.summerWork[id] || 0, fx.work[id]); }); }
    for (let i = 0; i < (fx.train || 0); i++) _.grow(null, 1);
    if (fx.parts) Object.keys(fx.parts).forEach((id) => { st.inventory[id] = Math.max(0, (st.inventory[id] || 0) + fx.parts[id]); });
    if (fx.skillUp) { const s = st.students.find((x) => x.name === vars.student) || U.pick(st.students), k = vars.skill || U.pick(_.SKILLS);
        if (s) s[k] = Math.min(100, s[k] + fx.skillUp); }
    for (let i = 0; i < (fx.recruit || 0) && st.students.length < C.rosterCap(); i++) st.students.push(_.student(U.pick([10, 11]), 35, 62));
    if (fx.loseStudent) {
      const i = st.students.findIndex((x) => x.name === vars.student);
      if (i >= 0) { const id = st.students[i].id; st.students.splice(i, 1);
          C.ROLES.forEach((r) => { if (st.driveTeam[r] === id) st.driveTeam[r] = null; }); C.autoDriveTeam(); }
    }
    if (fx.addMentor && st.mentors.length < C.mentorSlots()) {
      const skill = U.rint(2, 4), area = U.pick(Object.keys(D.MENTOR_AREAS)), name = _.personName();
      st.mentors.push({ id: _.newId('m'), name, bg: U.pick(D.MENTOR_BG), area, skill, minRep: 0, cost: 0 });
      C.news(name + ' joins as a volunteer ' + D.MENTOR_AREAS[area] + ' mentor, at no cost.');
    }
    if (fx.heat && vars.rivalId) C.addHeat(vars.rivalId, fx.heat);
    if (fx.scoutRival && vars.rivalId) st.scoutBook[vars.rivalId] = Math.min(15, (st.scoutBook[vars.rivalId] || 0) + fx.scoutRival);
    if (fx.split) st.students.filter((x) => x.name === vars.friendA || x.name === vars.friendB).forEach((x) => { x.friend = null; });
    if (fx.loseMentor) { const i = st.mentors.findIndex((m) => m.name === vars.mentor); if (i >= 0) C.dismiss(i); }
  }
  /** '' if an option can be picked, otherwise why not. */
  C.chooseBlock = function (opt) {
    const st = G.state, fx = opt.fx;
    if (fx.money < 0 && st.team.money < -fx.money) return 'Not enough money';
    if (fx.addMentor && st.mentors.length >= C.mentorSlots()) return 'No free mentor slot';
    if (fx.recruit && st.students.length >= C.rosterCap()) return 'The roster is full';
    return '';
  };
  C.canChoose = (opt) => !C.chooseBlock(opt);
  C.decide = function (msgId, index) {
    const st = G.state, m = st.inbox.find((x) => x.id === msgId);
    if (!m || m.done) return false;
    const opt = C.msgOptions(m)[index];
    if (!opt || !C.canChoose(opt)) return false;
    applyFx(opt.fx, m.vars);
    m.done = true; m.choice = index; m.result = opt.after ? fill(opt.after, m.vars) : '';
    if (opt.risk) {
      const r = G.rand() < opt.risk.p ? opt.risk.win : opt.risk.lose;
      applyFx(r.fx, m.vars);
      // {amount} in an outcome text is the money it actually paid, after this message's scale.
      m.result = fill(r.text, Object.assign({}, m.vars, { amount: r.fx.money ? U.money(Math.abs(r.fx.money)) : '' }));
    }
    return true;
  };

  /* Shared with the other career files. */
  Object.assign(_, { applyFx, rollInbox });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
