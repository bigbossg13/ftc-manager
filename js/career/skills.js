/* FTC Manager — career: the team skill tree and know-how lost at graduation */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- Skill tree ---------- */
  C.tree = () => { const st = G.state; if (!st.research) st.research = { current: null, progress: {}, done: {} }; return st.research; };
  /** Level the team has reached in a skill: 0 if not learned. Old saves stored true for level 1. */
  C.lvl = (id) => +C.tree().done[id] || 0;
  C.has = (id) => C.lvl(id) > 0;
  /** How strong a skill's effect is at the team's level: 0 if not learned, 1 at level 1. */
  C.power = (id) => (C.has(id) ? D.SKILL_LEVEL_POWER[Math.min(C.lvl(id), D.SKILL_LEVEL_POWER.length) - 1] : 0);
  C.maxed = (id) => C.lvl(id) >= D.skill(id).max;
  /** Hours the next level of a skill takes. */
  C.skillHours = (id) => Math.round(D.skill(id).hours * D.SKILL_LEVEL_COST[Math.min(C.lvl(id), D.SKILL_LEVEL_COST.length - 1)]);
  /** '' if a skill can be studied now, otherwise why not. */
  C.skillLocked = function (id) {
    const k = D.skill(id);
    if (C.maxed(id)) return k.max > 1 ? 'Mastered' : 'Learned';
    if (k.req && !C.has(k.req)) return 'Needs ' + D.skill(k.req).name;
    return '';
  };
  /* Hours on a skill are planned under the key 'sk_<id>'. */
  C.skillKey = (id) => 'sk_' + id;
  C.skillOf = (key) => (key.indexOf('sk_') === 0 ? D.skill(key.slice(3)) : null);
  C.studyHours = () => Object.keys(G.state.alloc).reduce((a, k) => a + (C.skillOf(k) ? G.state.alloc[k] : 0), 0);
  /** Name of the skill a design concept needs, or '' if the team can build it. */
  C.conceptLocked = (conceptId) => { const req = D.CONCEPT_REQ[conceptId]; return req && !C.has(req) ? D.skill(req).name : ''; };

  /* ---------- Know-how leaving with graduating seniors ---------- */
  /** Per branch: the chance each learned skill there slips a level when this year's seniors graduate.
      It grows with the seniors' share of the team's skill in that branch; mentors in the branch
      and a well-kept engineering portfolio (the team's documentation) hold on to more of it. */
  C.knowhowRisk = function () {
    const st = G.state, seniors = st.students.filter((x) => x.grade >= 12), out = {};
    _.SKILLS.forEach((b) => {
      const total = st.students.reduce((a, x) => a + x[b], 0), gone = seniors.reduce((a, x) => a + x[b], 0);
      const share = total ? gone / total : 0;
      const mentor = Math.min(0.5, st.mentors.filter((m) => m.area === b).reduce((a, m) => a + 0.1 * m.skill, 0));
      const docs = 1 - Math.min(100, st.awards.portfolio) / 200;
      out[b] = Math.round(U.clamp(share * 1.1 * (1 - mentor) * docs, 0, 0.75) * 100) / 100;
    });
    return out;
  };
  function loseKnowhow(risk) {
    const t = C.tree(), lost = [];
    D.SKILLS.forEach((k) => {
      const lv = C.lvl(k.id);
      if (!lv || G.rand() >= (risk[D.BRANCH_SKILL[k.branch]] || 0)) return;
      // A skill another learned skill builds on keeps its first level.
      if (lv === 1 && D.SKILLS.some((c) => c.req === k.id && C.has(c.id))) return;
      t.done[k.id] = lv - 1;
      // Some of it sticks: relearning the lost level starts half done.
      t.progress[k.id] = Math.round(k.hours * D.SKILL_LEVEL_COST[lv - 1] * 0.5);
      lost.push(lv === 1 ? k.name + ' (forgotten)' : k.name + ' (level ' + lv + ' → ' + (lv - 1) + ')');
    });
    return lost;
  }

  /* Shared with the other career files. */
  Object.assign(_, { loseKnowhow });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
