/* FTC Manager — career: student personalities: traits, dreams and friendships */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- Traits ---------- */
  C.hasTrait = (s, id) => !!s && (s.traits || []).includes(id);
  /** Total of one trait effect (a key such as 'morale') over the given students. */
  const traitSum = (students, key) => students.reduce((a, s) => a + (s.traits || []).reduce((b, id) => b + ((D.trait(id) || {})[key] || 0), 0), 0);
  const withRole = (role) => G.state.students.find((s) => s.id === G.state.driveTeam[role]);
  const offDrive = () => G.state.students.filter((s) => !C.ROLES.some((r) => G.state.driveTeam[r] === s.id));
  C.traitTotal = (key) => traitSum(G.state.students, key);
  /** Traits that only work for students in the stands or the pit. */
  C.crewTrait = (key) => traitSum(offDrive(), key);
  /** How much further work of a skill goes thanks to the students who love it. */
  C.traitEff = (skill) => G.state.students.reduce((a, s) => a + (s.traits || []).reduce((b, id) => { const e = (D.trait(id) || {}).eff; return b + (e && e[0] === skill ? e[1] : 0); }, 0), 0);

  /** What the people behind the controls add to the drive team rating, with the reasons. */
  C.driveChemistry = function () {
    const ev = G.state.event, playoffs = !!ev && (ev.stage === 'playoffs' || ev.stage === 'grand'), notes = [];
    let total = 0;
    [['driver', 1], ['operator', 0.5]].forEach(([role, k]) => {
      const s = withRole(role);
      (s ? s.traits || [] : []).forEach((id) => {
        const t = D.trait(id) || {}, v = Math.round(((t.drive || 0) + (playoffs ? t.playoffs || 0 : 0)) * k);
        if (v) { total += v; notes.push(t.name + ' ' + (v > 0 ? '+' : '−') + Math.abs(v)); }
      });
    });
    const crew = C.ROLES.map(withRole).filter(Boolean);
    const pairs = crew.filter((s) => crew.some((x) => x.id === s.friend)).length / 2;
    const bond = Math.min(D.FRIENDS.max, Math.floor(pairs) * D.FRIENDS.drive);
    if (bond) { total += bond; notes.push('friends on the drive team +' + bond); }
    return { total, notes };
  };
  /** Foul multiplier from hotheads behind the controls. */
  C.foulRate = () => 1 + ['driver', 'operator'].reduce((a, r) => a + traitSum([withRole(r)].filter(Boolean), 'fouls') * (r === 'driver' ? 1 : 0.5), 0);
  /** How good a student is behind the controls, for picking a drive team. */
  C.driveValue = (s) => s.drive + traitSum([s], 'drive') * 2 + traitSum([s], 'playoffs');
  /** Lose morale after a bad result: a team clown takes the edge off. */
  C.moraleHit = function (n) {
    const st = G.state, k = st.students.some((s) => C.hasTrait(s, 'clown')) ? 0.5 : 1;
    st.morale = U.clamp(st.morale - n * k, 5, 100);
  };

  /* ---------- Dreams ---------- */
  C.dreamText = (s) => (s.dream ? D.DREAMS.find((x) => x.id === s.dream.id).text.replace('{skill}', D.SKILL_NAMES[s.dream.k]) + (s.dream.id === 'skill' ? ' (' + Math.min(s.dream.to, Math.round(s[s.dream.k])) + ' / ' + s.dream.to + ')' : '') : '');
  function dreamUp(s) {
    const d = U.pick(D.DREAMS);
    if (d.id !== 'skill') return { id: d.id, done: false };
    const k = U.pick(_.SKILLS);
    return { id: 'skill', k, to: Math.min(95, Math.ceil((s[k] + D.DREAM.skillGain) / 5) * 5), done: false };
  }
  /** A dream comes true: the student grows and the whole team is happy for them. */
  function fulfil(s) {
    if (!s.dream || s.dream.done) return;
    const st = G.state;
    s.dream.done = true; s.dream.season = st.season; st.dreamsMet = (st.dreamsMet || 0) + 1;
    _.SKILLS.forEach((k) => { s[k] = Math.min(100, s[k] + D.DREAM.skill); });
    st.morale = U.clamp(st.morale + D.DREAM.morale, 5, 100);
    C.news('💛 ' + s.name + '\'s dream came true: ' + C.dreamText(s).replace(/ \(.*/, '').replace(/^./, (c) => c.toLowerCase()) + '. Morale +' + D.DREAM.morale + '.');
  }
  C.grantDream = (id, who) => G.state.students.filter((s) => s.dream && s.dream.id === id && (!who || who(s))).forEach(fulfil);
  /** After an event: whose dream did it make come true? */
  function eventDreams(ev, s) {
    if (ev.stats.P && ev.stats.P.n) C.grantDream('drive', (x) => ['driver', 'operator'].some((r) => G.state.driveTeam[r] === x.id));
    if (s.result === 'Winning Alliance') C.grantDream('win');
    if (ev.type === 'worlds') C.grantDream('worlds');
    if ((s.awards || []).length) C.grantDream('award');
  }

  /* ---------- Friendships and the turn ---------- */
  /** Give anyone without them a trait, a dream and, if someone is free, a friend. */
  function meet() {
    const st = G.state, ids = st.students.map((s) => s.id);
    st.students.forEach((s) => {
      if (!s.traits) {
        const first = U.pick(D.TRAITS).id, second = U.pick(D.TRAITS).id;
        s.traits = G.rand() < 0.25 && second !== first ? [first, second] : [first];
      }
      if (!s.dream) s.dream = dreamUp(s);
      if (s.friend && !ids.includes(s.friend)) s.friend = null;
    });
    U.shuffle(st.students.filter((s) => !s.friend)).forEach((s, i, all) => {
      const mate = !s.friend && all.slice(i + 1).find((x) => !x.friend);
      if (mate && G.rand() < D.FRIENDS.chance) { s.friend = mate.id; mate.friend = s.id; }
    });
  }
  C.friendOf = (s) => G.state.students.find((x) => x.id === s.friend) || null;
  /** What the students' personalities do every turn. */
  function studentTurn() {
    const st = G.state;
    if (st.students.some((s) => !s.traits)) meet(); // someone joined mid-season
    const lift = Math.min(3, C.traitTotal('morale'));
    if (lift) st.morale = U.clamp(st.morale + lift, 5, 100);
    st.students.filter((s) => C.hasTrait(s, 'teacher')).forEach((s) => {
      const mate = U.pick(st.students.filter((x) => x !== s)), k = _.SKILLS.slice().sort((a, b) => s[b] - s[a])[0];
      if (mate) mate[k] = Math.min(100, mate[k] + (C.hasTrait(mate, 'quick') ? 1.5 : 0.75));
    });
    C.grantDream('skill', (s) => s[s.dream.k] >= s.dream.to);
  }
  /** Seniors say goodbye. Friends left behind and dreams that never came true both sting. */
  function farewell(seniors) {
    const st = G.state;
    const missed = st.students.filter((s) => s.grade < 12 && seniors.some((x) => x.id === s.friend));
    const unmet = seniors.filter((s) => s.dream && !s.dream.done), met = seniors.filter((s) => s.dream && s.dream.done);
    const loss = Math.min(D.DREAM.unmetMax, unmet.length * D.DREAM.unmet) + Math.min(3, missed.length);
    if (loss) st.morale = U.clamp(st.morale - loss, 5, 100);
    if (missed.length) C.news('Goodbyes are hard: ' + missed.map((s) => s.name + ' misses ' + seniors.find((x) => x.id === s.friend).name).join(', ') + '.');
    if (met.length) C.news(met.map((s) => s.name).join(', ') + ' graduate' + (met.length === 1 ? 's' : '') + ' with their dream fulfilled.');
  }

  /* Shared with the other career files. */
  Object.assign(_, { eventDreams, farewell, meet, studentTurn });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
