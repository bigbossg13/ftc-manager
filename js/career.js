/* FTC Manager — career: team state, weekly work, finances, season flow */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data;
  const C = (G.Career = {});
  const SKILLS = ['mech', 'soft', 'drive', 'biz'];
  let uid = 0;

  const personName = () => U.pick(D.FIRST) + ' ' + U.pick(D.LAST);
  function student(grade, lo, hi) {
    const s = { id: 's' + Date.now().toString(36) + uid++, name: personName(), grade };
    SKILLS.forEach((k) => { s[k] = U.rint(lo, hi); });
    return s;
  }
  function freshRobot() {
    const subs = {};
    D.SUBS.forEach((s) => { subs[s.id] = { concept: s.concepts[1].id, level: 0, progress: 0, active: false }; });
    return { subs, rel: 70, used: {}, wear: {} };
  }
  /** The team's home region. Saves from before regions existed get a neutral one. */
  C.region = function () {
    const st = G.state;
    return D.homeRegion(st.region) || { id: 'home', name: 'Home', format: st.format || 'qual', strength: 0, worlds: 5, travel: 1, sponsors: 1, desc: '' };
  };
  function calendar(format) {
    const w = D.WEEKS, R = C.region(), fee = (n) => Math.round(n * R.travel / 10) * 10;
    const first = format === 'league' ? [
      { week: w.meets[0], type: 'meet', name: 'League Meet 1', fee: fee(40) },
      { week: w.meets[1], type: 'meet', name: 'League Meet 2', fee: fee(40) },
      { week: w.meets[2], type: 'meet', name: 'League Meet 3', fee: fee(40) },
      { week: w.league, type: 'league', name: 'League Tournament', fee: fee(150) },
    ] : [
      { week: w.q1, type: 'qual', name: 'Autumn Qualifier', fee: fee(150) },
      { week: w.q2, type: 'qual', name: 'Winter Qualifier', fee: fee(150) },
    ];
    return first.concat([
      { week: w.regional, type: 'regional', name: R.id === 'home' ? 'Regional Championship' : R.name + ' Championship', fee: fee(400), need: 'qualRegional' },
      { week: w.worlds, type: 'worlds', name: 'World Championship', fee: fee(3500), need: 'qualWorlds' },
    ]);
  }
  function makeOffers(st) {
    const names = U.shuffle(D.SPONSORS).slice(0, 5);
    return names.map((name, i) => {
      const minRep = Math.round(U.clamp(st.team.rep - 8 + i * 11 + U.bell() * 5, 0, 95));
      return { name, minRep, amount: Math.round((250 + Math.pow(minRep, 1.15) * 20) * C.region().sponsors / 50) * 50 };
    });
  }
  function makeMentors() {
    return Object.keys(D.MENTOR_AREAS).map((area) => {
      const skill = U.rint(1, 5);
      return { id: 'm' + Date.now().toString(36) + uid++, name: personName(), bg: U.pick(D.MENTOR_BG), area, skill, minRep: Math.max(0, skill * 13 - 14 + U.rint(-4, 4)), cost: 100 + skill * 110 + U.rint(-3, 3) * 10 };
    });
  }
  /** The mentor market opens twice a year, in May and at kickoff in September:
      everyone the team did not bring on moves on and a new group volunteers. */
  function openMentorMarket(st, announce) {
    st.mentorPool = makeMentors();
    alumMentor(st, announce);
    if (announce) C.news('Mentor market: ' + st.mentorPool.length + ' new volunteers are available under Team → Mentors until ' + (st.kickoff ? 'May' : 'kickoff') + '.');
  }
  C.nextMentorMarket = () => (G.state.kickoff ? 'May, at the start of next season' : 'Kickoff in September');
  function pickGame(st) {
    if (st.order[st.season - 1]) return st.order[st.season - 1];
    return U.pick(D.GAMES.filter((g) => g.id !== st.game)).id;
  }
  /** Everything that is rebuilt at the start of each season. */
  function setupSeason(st) {
    st.game = pickGame(st);
    st.calendar = calendar(st.format);
    st.goal = goalIndex(st.team.rep);
    st.offers = alumOffer(st, makeOffers(st));
    openMentorMarket(st, st.season > 1);
    st.vendor = U.shuffle(D.VENDOR).slice(0, 3).map((x) => x.id);
    st.perks = {};
    st.league = st.format === 'league' ? { ids: U.shuffle(st.world.teams).slice(0, 15).map((t) => t.id), stats: null } : null;
    st.period = 'pre'; st.month = 0; st.week = 0; st.hoursMod = 0;
    st.stock = Object.assign({}, D.STOCK_MAX);
    st.fieldKit = null;
    st.offseason = C.offList().map((o) => ({ id: o.id, entered: false, done: false, summary: null }));
    st.offBot = { stage: 0, progress: 0, active: false };
    st.summer = {}; st.summerWork = {}; st.scoutBook = {};
    // A team with no robot of its own practises on an older game.
    if (!st.lastRobot) st.offGame = st.offGame || U.pick(D.SIM).id;
    C.autoDriveTeam();
    const goal = D.GOALS[st.goal];
    C.mail('School board', 'Season goal', 'This year the board expects the team to: ' + goal.text.charAt(0).toLowerCase() + goal.text.slice(1) + '. Meeting it earns a ' + U.money(goal.grant) + ' grant.');
  }
  C.inPre = () => G.state.period === 'pre';
  C.dateLabel = () => (C.inPre() ? D.MONTHS[G.state.month] : 'Week ' + G.state.week);
  C.turn = () => (C.inPre() ? 'month' : 'week');
  C.yearLabel = (y) => y + '-' + String((y + 1) % 100).padStart(2, '0');
  const perk = (C.perk = (subId, kind) => D.VENDOR.reduce((a, x) => a + (G.state.perks[x.id] && x.sub === subId && x.kind === kind ? x.value : 0), 0));
  const goalIndex = (rep) => (rep < 28 ? 0 : rep < 50 ? 1 : rep < 72 ? 2 : rep < 88 ? 3 : 4);

  C.news = function (text) {
    const st = G.state;
    st.news.unshift({ s: st.season, d: C.dateLabel(), text });
    if (st.news.length > 40) st.news.length = 40;
  };
  C.pay = function (amount) { G.state.team.money -= amount; G.state.ledger.spent += amount; };
  C.earn = function (amount) { G.state.team.money += amount; G.state.ledger.income += amount; };
  /** Change reputation. Gains shrink as reputation climbs: the top is hard to reach and hard to hold. */
  C.rep = function (d) {
    const t = G.state.team;
    if (d > 0) d *= 1 - D.REP.soft * Math.pow(t.rep / 100, 2);
    t.rep = U.clamp(t.rep + d, 0, 100);
  };
  /** Reputation lost at the start of the next season if nothing is done to keep it. */
  C.repFade = () => Math.round(D.REP.fade * Math.max(0, G.state.team.rep - D.REP.floor));

  C.newGame = function (opts) {
    // A real team's profile (js/realteam.js) overrides the starting situation it is based on.
    const diff = Object.assign({}, D.DIFFICULTY[opts.difficulty] || D.DIFFICULTY.normal, opts.profile || null);
    const region = D.homeRegion(opts.region) || null;
    const st = (G.state = {
      region: region ? region.id : null,
      v: 4, seed: (opts.seed || Date.now()) >>> 0, difficulty: opts.difficulty,
      mode: opts.mode === 'single' ? 'single' : 'career', format: (region ? region.format : opts.format) === 'league' ? 'league' : 'qual', order: [],
      banners: [], compass: null, vendor: [], perks: {}, league: null,
      team: { name: opts.name || 'Robo Rookies', number: opts.number || 31415, rep: diff.rep, money: diff.money },
      season: 1, year: 2022, week: 0, month: 0, period: 'pre', hoursMod: 0, phase: 'play', game: null, kickoff: false,
      inventory: {}, stock: {}, inbox: [], recent: [],
      students: [], mentors: [], mentorPool: [], facilities: {}, sponsors: [], offers: [],
      robot: freshRobot(), knowledge: {}, practice: 0, morale: 75, overtime: false, alloc: {},
      awards: { portfolio: 0, outreach: 0 }, driveTeam: {}, plan: { auto: 'std', focus: 'high', end: 'normal' },
      world: null, calendar: [], event: null, flags: {}, news: [], history: [],
      ledger: { income: 0, spent: 0 }, pitched: false, review: null, goal: 0, modal: null,
      program: { tier: diff.veteran ? 2 : 0 }, bteam: null, alumni: [],
    });
    [9, 9, 10, 10, 10, 11, 11, 12, 9, 10, 11, 12].slice(0, diff.roster).forEach((g) => st.students.push(student(g, 14 + (g - 9) * 5 + diff.skill, 34 + (g - 9) * 7 + diff.skill)));
    (diff.facilities || []).forEach((f) => { st.facilities[f] = true; });
    st.research = { current: null, progress: {}, done: {} };
    // An established program has last year's robot to take to offseason events.
    st.lastRobot = diff.veteran ? { game: U.pick(D.SIM).id, perf: { speed: 72, intake: 70, scorer: 70, endgame: 66, auto: 64, rel: 86 } } : null;
    (diff.skills || []).forEach((id) => { st.research.done[id] = 1; });
    D.PARTS.forEach((p) => { st.inventory[p.id] = (D.STARTER_PARTS[p.id] || 0) * (diff.parts || 1); });
    st.world = G.World.create(st.team.number, region ? region.strength : 0);
    if (st.mode === 'single') {
      const g = D.game(opts.game) || D.GAMES[0];
      st.order = [g.id];
      st.year = g.year || 2026;
    } else st.order = D.REAL.map((g) => g.id);
    setupSeason(st);
    if (opts.profile) {
      st.real = { desc: opts.profile.desc, level: opts.profile.level };
      C.news('Team ' + st.team.number + ' ' + st.team.name + ' starts its career from its real history. ' + opts.profile.desc + ' Kickoff is in September.');
    } else C.news('Team ' + st.team.number + ' ' + st.team.name + ' is founded. Kickoff is in September.');
    return st;
  };

  /* ---------- Robot ---------- */
  C.concept = (subId) => D.concept(subId, G.state.robot.subs[subId].concept);
  C.conceptName = function (subId, c) {
    c = c || C.concept(subId);
    if (subId !== 'scorer') return c.name;
    const g = D.game(G.state.game);
    return G.state.kickoff ? g.scorer[D.sub('scorer').concepts.indexOf(c)] : ['Basic', 'Standard', 'Advanced'][D.sub('scorer').concepts.indexOf(c)] + ' mechanism';
  };
  /** True when this season's scorer is a flywheel, launcher or shooter. */
  C.launcherGame = () => { const g = D.game(G.state.game); return !!g && /Flywheel|Launcher|Shooter/.test(g.scorer.join(' ')); };
  /** Stat points that skills add to a subsystem. */
  C.skillStat = function (subId) {
    const P = C.power, L = C.launcherGame();
    const add = {
      software: 5 * P('paths') + 3 * P('sensors') + (L ? 3 * P('ballistics') : 0),
      scorer: (L ? 4 : 1) * P('flywheel') + (L ? 2 * P('ballistics') + 5 * P('autoaim') : 0),
      drive: 3 * P('motorctl'),
      endgame: 2 * P('motorctl'),
    }[subId] || 0;
    return Math.round(add);
  };
  C.stat = function (subId) {
    const s = G.state.robot.subs[subId], c = C.concept(subId);
    return s.level === 0 ? 12 : Math.min(100, c.base + c.per * s.level + perk(subId, 'stat') + C.skillStat(subId) + (s.polish || 0));
  };
  /* ---------- Parts ---------- */
  /** Parts the next level of a subsystem needs. */
  C.recipe = function (subId) {
    const s = G.state.robot.subs[subId], base = D.RECIPES[subId][s.concept], mult = 1 + Math.floor(s.level / 3), out = {};
    Object.keys(base).forEach((id) => { out[id] = base[id] * mult; });
    return out;
  };
  /** Shop price: list price in the offseason, a rush-shipping markup once the season starts. */
  C.partPrice = function (id) {
    const discount = D.VENDOR.reduce((a, x) => a + (G.state.perks[x.id] && x.kind === 'discount' ? x.value : 0), 0);
    return Math.round(D.part(id).price * (C.inPre() ? 1 : 1 + D.IN_SEASON_MARKUP) * (1 - discount));
  };
  C.missing = function (subId) {
    const need = C.recipe(subId), inv = G.state.inventory, out = {};
    Object.keys(need).forEach((id) => { const short = need[id] - (inv[id] || 0); if (short > 0) out[id] = short; });
    return out;
  };
  /** Cash needed to start the next level: only the parts not already in inventory. */
  C.levelCost = function (subId) { const m = C.missing(subId); return Object.keys(m).reduce((a, id) => a + C.partCost(id, m[id]), 0); };
  /** How many of a part the shop has on the shelf right now. */
  C.stock = (id) => { const st = G.state; if (!st.stock) st.stock = Object.assign({}, D.STOCK_MAX); return st.stock[id] || 0; };
  /** Price of one part from the second vendor, used for whatever the shop cannot supply. */
  C.altPrice = (id) => Math.round(C.partPrice(id) * (1 + D.ALT_VENDOR.markup));
  /** Cost of buying qty of a part: the shop's shelf first, the rest from the second vendor. */
  C.partCost = function (id, qty) { const shelf = Math.min(qty, C.stock(id)); return shelf * C.partPrice(id) + (qty - shelf) * C.altPrice(id); };
  /** Parts an upgrade is short of that the shop cannot supply this turn (they come from the second vendor). */
  C.soldOut = function (subId) { const m = C.missing(subId); return Object.keys(m).filter((id) => m[id] > C.stock(id)); };
  /** Parts the next level of every subsystem not yet started would use. */
  C.plannedParts = function () {
    const st = G.state, out = {};
    D.SUBS.forEach((s) => { const r = st.robot.subs[s.id]; if (!r.active && r.level < C.concept(s.id).max) { const need = C.recipe(s.id); Object.keys(need).forEach((id) => { out[id] = (out[id] || 0) + need[id]; }); } });
    return out;
  };
  /** What the team is short of for those upgrades. */
  C.shortfall = function () {
    const plan = C.plannedParts(), inv = G.state.inventory, out = {};
    Object.keys(plan).forEach((id) => { const n = plan[id] - (inv[id] || 0); if (n > 0) out[id] = n; });
    return out;
  };
  C.shortfallCost = function () { const m = C.shortfall(); return Object.keys(m).reduce((a, id) => a + C.partCost(id, m[id]), 0); };
  C.buyShortfall = function () {
    const m = C.shortfall();
    if (!Object.keys(m).length || G.state.team.money < C.shortfallCost()) return false;
    Object.keys(m).forEach((id) => C.buyPart(id, m[id]));
    return true;
  };
  /** Weekly shelf changes: everything is partly restocked, then a part or two may sell out for the week. */
  function restock() {
    const st = G.state, gone = [];
    if (C.inPre()) { st.stock = Object.assign({}, D.STOCK_MAX); return; }
    D.PARTS.forEach((part) => { const max = D.STOCK_MAX[part.id]; st.stock[part.id] = Math.min(max, C.stock(part.id) + Math.ceil(max * D.RESTOCK)); });
    const W = D.SELLOUT.weight;
    (st.week <= D.SELLOUT.rushWeeks ? D.SELLOUT.rush : D.SELLOUT.normal).forEach((p) => {
      if (G.rand() >= p) return;
      const left = D.PARTS.filter((x) => !gone.includes(x.id));
      let r = G.rand() * left.reduce((a, x) => a + W[x.id], 0);
      const hit = left.find((x) => (r -= W[x.id]) < 0) || left[left.length - 1];
      st.stock[hit.id] = 0; gone.push(hit.id);
    });
    if (gone.length) C.news('Sold out at the shop this week: ' + gone.map((id) => D.part(id).name).join(', ') + '. Shelves refill next week; ' + D.ALT_VENDOR.name + ' has stock at +' + Math.round(D.ALT_VENDOR.markup * 100) + '%.');
  }
  C.buyPart = function (id, qty) {
    const st = G.state, cost = C.partCost(id, qty);
    if (qty <= 0 || st.team.money < cost) return false;
    C.pay(cost); st.inventory[id] = (st.inventory[id] || 0) + qty; st.stock[id] = Math.max(0, C.stock(id) - qty);
    return true;
  };
  /** Standard hours for the next level of a concept: the same for every team, in steps of 5. */
  C.baseHours = function (subId) {
    const s = G.state.robot.subs[subId];
    return Math.max(5, Math.round(10 * C.concept(subId).work * (1 + 0.45 * s.level) / 5) * 5);
  };
  /** Hours this team needs: the standard figure less experience with the concept and vendor kits. */
  C.levelWork = function (subId) {
    const s = G.state.robot.subs[subId];
    const know = Math.min(7, G.state.knowledge[subId + ':' + s.concept] || 0);
    const skill = subId === 'software' ? 0.15 * C.power('vcs') : 0.1 * C.power('cad') + (subId === 'scorer' && C.launcherGame() ? 0.15 * C.power('feeder') : 0);
    const effort = (D.EFFORT[s.effort] || D.EFFORT.std).hours;
    return Math.max(1, Math.round(C.baseHours(subId) * effort * (1 - 0.04 * know) * (1 - perk(subId, 'work')) * (1 - skill) * (1 - ((G.state.summerWork || {})[subId] || 0)) * (G.state.openAlliance ? 1 - D.OPEN_ALLIANCE.work : 1)) + (s.slip || 0));
  };
  C.canUpgrade = function (subId) {
    const st = G.state, s = st.robot.subs[subId];
    if (!st.kickoff && subId !== 'drive') return 'Wait for kickoff';
    if (s.active) return 'In progress';
    if (s.level >= C.concept(subId).max) return 'Maxed out';
    if (st.team.money < C.levelCost(subId)) return 'Not enough money';
    return '';
  };
  C.startUpgrade = function (subId) {
    if (C.canUpgrade(subId)) return false;
    const st = G.state, s = st.robot.subs[subId], need = C.recipe(subId), short = C.missing(subId);
    Object.keys(short).forEach((id) => C.buyPart(id, short[id]));
    Object.keys(need).forEach((id) => { st.inventory[id] -= need[id]; st.robot.used[id] = (st.robot.used[id] || 0) + need[id]; });
    s.active = true; s.progress = 0; s.slip = 0; s.effort = st.buildStyle || 'std';
    return true;
  };
  /** Change how carefully a project is being built. Progress so far counts toward the new total. */
  C.setEffort = function (subId, effort) { const s = G.state.robot.subs[subId]; if (s && D.EFFORT[effort]) s.effort = effort; };
  /** Chance a project in progress hits a setback this turn: experience with the concept,
      mechanical skill and mentors make it rarer; rushing makes it likelier. */
  C.slipChance = function (subId) {
    const st = G.state, s = st.robot.subs[subId], k = D.sub(subId).skill;
    const know = Math.min(7, st.knowledge[subId + ':' + s.concept] || 0);
    const exp = U.clamp(0.06 * know + C.mentorBonus(k) + C.skillAvg(k) / 250 + 0.1 * C.power('cad'), 0, 0.8);
    return D.SLIP.chance * (D.EFFORT[s.effort] || D.EFFORT.std).slip * (1 - exp);
  };
  function maybeSlip(subId) {
    const st = G.state, s = st.robot.subs[subId];
    if (G.rand() >= C.slipChance(subId)) return;
    const add = Math.max(2, Math.round(C.baseHours(subId) * (D.SLIP.min + G.rand() * (D.SLIP.max - D.SLIP.min))));
    s.slip = (s.slip || 0) + add;
    const why = U.pick(D.SLIP_TEXT[subId] || ['The build ran into trouble']);
    C.news('Setback on the ' + D.sub(subId).name.toLowerCase() + ': ' + why.charAt(0).toLowerCase() + why.slice(1) + '. +' + add + ' h of rework.');
  }

  /* ---------- Practice robot ---------- */
  C.pbot = () => { const st = G.state; if (!st.pbot || st.pbot.season !== st.season) st.pbot = { season: st.season, active: false, built: false, progress: 0 }; return st.pbot; };
  C.pbotBuilt = () => !!(G.state.pbot && G.state.pbot.season === G.state.season && G.state.pbot.built);
  C.pbotCost = () => Math.round(D.PBOT.partShare * Object.keys(G.state.robot.used || {}).reduce((a, id) => a + G.state.robot.used[id] * D.part(id).price, 0) / 10) * 10;
  C.pbotWork = () => D.PBOT.hoursBase + D.PBOT.hoursPerLevel * D.SUBS.reduce((a, x) => a + G.state.robot.subs[x.id].level, 0);
  C.pbotLocked = function () {
    const st = G.state, b = C.pbot();
    if (b.built) return 'Built';
    if (b.active) return 'In progress';
    if (!st.kickoff) return 'After kickoff';
    if (D.SUBS.filter((x) => st.robot.subs[x.id].level > 0).length < D.PBOT.minBuilt) return 'Build ' + D.PBOT.minBuilt + ' subsystems first';
    if (st.team.money < C.pbotCost()) return 'Not enough money';
    return '';
  };
  C.startPbot = function () {
    if (C.pbotLocked()) return false;
    C.pay(C.pbotCost());
    const b = C.pbot(); b.active = true; b.progress = 0;
    C.setAlloc('pbot', Math.min(Math.ceil(C.pbotWork() / C.eff('pbot')), C.hours() - C.used()));
    return true;
  };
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

  C.setConcept = function (subId, conceptId) {
    const s = G.state.robot.subs[subId];
    if (s.concept === conceptId || C.conceptLocked(conceptId)) return;
    s.concept = conceptId; s.active = false; s.progress = 0;
    s.level = Math.min(Math.floor(s.level / 2), C.concept(subId).max);
    C.sanitizeAlloc();
  };
  C.driverSkill = function () {
    const st = G.state, dt = st.driveTeam;
    const val = (role) => {
      const m = C.coachMentor();
      if (role === 'coach' && m) return C.mentorCoachSkill(m);
      const s = st.students.find((x) => x.id === dt[role]); return s ? s.drive : 10;
    };
    const skill = val('driver') * 0.5 + val('operator') * 0.25 + val('coach') * 0.15 + val('human') * 0.1;
    return Math.round(U.clamp(0.45 * skill + 0.45 * st.practice + 40 * C.mentorBonus('drive') + 5 + 6 * C.power('assist') + 5 * C.power('strategy'), 5, 100));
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
  C.scoutAccuracy = (scouts) => U.clamp(25 + 7 * (scouts == null ? C.eventScouts() : scouts) + 25 * C.power('scouting') + C.pitFx().scout, 0, 100);
  /** Reliability gained at an event from students keeping the robot running. */
  C.pitBonus = () => Math.round((C.crewPool() - C.eventScouts()) * 1.5) + (G.state.facilities.batteries ? 2 : 0) + C.pitFx().rel;
  /* ---------- Pit spot ---------- */
  /** Teams that volunteer and do outreach get to pick their pit; others are assigned one. */
  C.canPickPit = () => G.state.awards.outreach >= D.PIT_PICK.outreach || C.tier() >= D.PIT_PICK.tier;
  C.pitFx = () => { const ev = G.state.event; return (ev && D.PITS[ev.pit]) || { rel: 0, scout: 0 }; };
  C.setPit = function (id) {
    const ev = G.state.event;
    if (!ev || ev.crewLocked || !D.PITS[id] || !C.canPickPit()) return false;
    const was = D.PITS[ev.pit];
    if (was && was.morale) G.state.morale = U.clamp(G.state.morale - was.morale, 5, 100);
    ev.pit = id;
    if (D.PITS[id].morale) G.state.morale = U.clamp(G.state.morale + D.PITS[id].morale, 5, 100);
    return true;
  };
  function assignPit(ev) {
    ev.pitPicked = C.canPickPit();
    ev.pit = ev.pitPicked ? 'queue' : U.pick(Object.keys(D.PITS));
    if (D.PITS[ev.pit].morale) G.state.morale = U.clamp(G.state.morale + D.PITS[ev.pit].morale, 5, 100);
  }

  /* ---------- Worlds hotel ---------- */
  C.hotelOpen = () => { const h = G.state.hotel; return !!(h && h.season === G.state.season && !h.booked); };
  C.hotelPrice = function (tier) {
    const st = G.state, h = st.hotel, weeks = Math.max(0, st.week - (h ? h.week : st.week));
    return Math.round(D.HOTELS[tier].price * C.region().travel * (1 + D.HOTEL_RISE * weeks) / 10) * 10;
  };
  C.hotelLocked = function (tier) {
    const st = G.state, h = st.hotel, x = D.HOTELS[tier];
    if (!C.hotelOpen()) return 'Not open';
    if (x.sellsOut && st.week - h.week >= x.sellsOut) return 'Sold out';
    if (st.team.money < C.hotelPrice(tier)) return 'Not enough money';
    return '';
  };
  C.bookHotel = function (tier) {
    if (C.hotelLocked(tier)) return false;
    const st = G.state, cost = C.hotelPrice(tier);
    C.pay(cost); st.hotel.booked = tier; st.hotel.cost = cost;
    C.news('Booked the Worlds hotel: ' + D.HOTELS[tier].name.toLowerCase() + ', ' + U.money(cost) + '.');
    return true;
  };
  C.hotelFx = () => { const h = G.state.hotel; return (h && h.season === G.state.season && D.HOTELS[h.booked]) || { driver: 0, morale: 0 }; };
  function checkInHotel() {
    const st = G.state, h = st.hotel;
    if (!h || h.season !== st.season) return;
    if (!h.booked) {
      // Nothing booked: whatever is left, at last-minute prices.
      const cost = Math.round(C.hotelPrice('far') * (1 + D.HOTEL_LATE) / 10) * 10;
      C.pay(cost); h.booked = 'far'; h.cost = cost;
      C.news('Nobody booked a hotel for Worlds. The only rooms left are out by the airport, at ' + U.money(cost) + '.');
    }
    const fx = D.HOTELS[h.booked];
    if (fx.morale) st.morale = U.clamp(st.morale + fx.morale, 5, 100);
    st.event.feed.push('Checked in: ' + fx.name.toLowerCase() + (fx.driver ? ' (drive team ' + (fx.driver > 0 ? '+' : '') + fx.driver + ')' : '') + '.');
  }
  /** What an event costs this team: the van takes a quarter off entry and travel. */
  C.eventFee = (c) => (G.state.facilities.van ? Math.round(c.fee * 0.75 / 10) * 10 : c.fee);

  C.playerPerf = function () {
    const st = G.state;
    // Offseason events are played with the offseason robot and this year's drive team.
    const pit = st.event ? C.pitBonus() : 0;
    const hotel = st.event && st.event.type === 'worlds' ? C.hotelFx().driver : 0;
    if (st.event && st.event.type === 'offseason') { const b = C.offRobotPerf(); return Object.assign({}, b, { rel: Math.min(99, b.rel + pit), driver: C.driverSkill() }); }
    const w = (id) => Math.max(12, C.stat(id) - C.wearStatLoss(id));
    return { speed: w('drive'), intake: w('intake'), scorer: w('scorer'), endgame: w('endgame'),
      auto: w('software'), wear: C.avgWear(), rel: U.clamp(Math.round(G.state.robot.rel + pit + (st.event ? 3 * C.power('wiring') : 0) - C.wearRelLoss()), 20, 99), driver: U.clamp(C.driverSkill() + hotel, 5, 100) };
  };
  /* ---------- Wear and maintenance ---------- */
  C.wearMap = () => { const r = G.state.robot; if (!r.wear) r.wear = {}; return r.wear; };
  C.wear = (id) => Math.round(C.wearMap()[id] || 0);
  const builtSubs = () => D.SUBS.filter((s) => G.state.robot.subs[s.id].level > 0).map((s) => s.id);
  /** Average wear across the built subsystems, 0-100. */
  C.avgWear = () => { const ids = builtSubs(); return ids.length ? Math.round(ids.reduce((a, id) => a + (C.wearMap()[id] || 0), 0) / ids.length) : 0; };
  C.wearRelLoss = () => Math.round(C.avgWear() * D.WEAR.rel);
  C.wearStatLoss = (id) => Math.round(Math.max(0, (C.wearMap()[id] || 0) - D.WEAR.statFrom) * D.WEAR.stat);
  /** Add wear to every built subsystem; higher levels have more to wear out. */
  C.addWear = function (amount) {
    const map = C.wearMap();
    builtSubs().forEach((id) => { map[id] = Math.min(100, (map[id] || 0) + amount * (1 + G.state.robot.subs[id].level * D.WEAR.perLevel)); });
  };
  C.matchWear = () => C.addWear(D.WEAR.match);
  /** Spend maintenance work: fix the most worn subsystem first, using a part every partEvery points. */
  function maintain(points) {
    const st = G.state, map = C.wearMap(), fixed = [];
    st.robot.repaired = st.robot.repaired || {};
    while (points > 0.01) {
      const id = builtSubs().filter((x) => (map[x] || 0) > 0.5 && !fixed.includes(x + '!')).sort((a, b) => map[b] - map[a])[0];
      if (!id) break;
      const take = Math.min(points, map[id]);
      const before = st.robot.repaired[id] || 0, after = before + take;
      // Every partEvery points of repair on a subsystem uses one of its parts.
      if (Math.floor(after / D.WEAR.partEvery) > Math.floor(before / D.WEAR.partEvery)) {
        const recipe = C.recipe(id), part = ['motor', 'servo', 'sensor', 'wheels', 'structure', 'hardware'].find((p) => recipe[p]) || 'hardware';
        if (!(st.inventory[part] > 0) && !C.buyPart(part, 1)) { fixed.push(id + '!'); continue; }
        st.inventory[part]--; st.robot.used[part] = (st.robot.used[part] || 0) + 1;
        if (!fixed.includes(id)) fixed.push(id);
      }
      st.robot.repaired[id] = after;
      map[id] -= take; points -= take;
    }
    if (fixed.some((x) => x.endsWith('!'))) C.news('Maintenance stalled: the team could not afford a replacement part.');
  }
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
    const st = G.state, dt = st.driveTeam, by = st.students.slice().sort((a, b) => b.drive - a.drive);
    C.ROLES.forEach((role) => {
      if (st.students.some((s) => s.id === dt[role])) return;
      if (role === 'coach' && C.coachMentor()) return;
      const free = by.find((s) => !C.ROLES.some((r) => dt[r] === s.id));
      dt[role] = free ? free.id : null;
    });
  };

  /* ---------- Weekly work ---------- */
  /** Team hours available this week. */
  C.hours = function () {
    const st = G.state;
    const H = D.HOURS, n = st.students.length;
    const base = C.inPre() ? n * H.perStudentMonth + H.monthBase + (st.facilities.space ? 18 : 0) : n * H.perStudentWeek + H.weekBase + (st.facilities.space ? 6 : 0) + (st.overtime ? 18 : st.light ? -D.LIGHT_WEEK.hours : 0);
    return Math.max(0, base + (st.hoursMod || 0) - C.fllHours() - C.bteamHours() - C.oaHours());
  };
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

  /* ---------- Open Alliance and starter bots ---------- */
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
  /** '' if the team can buy this season's starter bot kit, otherwise why not. */
  C.starterLocked = function () {
    const st = G.state;
    if (!st.kickoff) return 'Released at kickoff';
    if (st.starterBot === st.season) return 'Already built';
    if (!C.starterSubs().length) return 'Every subsystem is already built or under way';
    if (st.team.money < D.STARTER.cost) return 'Not enough money';
    if (C.hours() - C.used() < D.STARTER.hours) return 'Needs ' + D.STARTER.hours + ' free hours this week';
    return '';
  };
  /** Subsystems the starter bot would fill in: nothing built yet and no upgrade under way. */
  C.starterSubs = () => D.SUBS.filter((x) => { const s = G.state.robot.subs[x.id]; return s.level === 0 && !s.active; }).map((x) => x.id);
  C.buyStarter = function () {
    if (C.starterLocked()) return false;
    const st = G.state, subs = C.starterSubs();
    C.pay(D.STARTER.cost);
    st.hoursMod = (st.hoursMod || 0) - D.STARTER.hours;
    st.starterBot = st.season;
    subs.forEach((id) => {
      const s = st.robot.subs[id], want = D.STARTER.concepts[id];
      if (!C.conceptLocked(want)) s.concept = want;
      s.level = 1; s.progress = 0;
      st.knowledge[id + ':' + s.concept] = Math.max(st.knowledge[id + ':' + s.concept] || 0, 1);
    });
    st.robot.lastUpgrade = st.week;
    C.sanitizeAlloc();
    C.news('Starter bot assembled: ' + subs.map((id) => D.sub(id).name).join(', ') + ' at level 1 (' + U.money(D.STARTER.cost) + ', ' + D.STARTER.hours + ' h).');
    return true;
  };
  C.used = () => Object.values(G.state.alloc).reduce((a, b) => a + b, 0);
  C.locked = function (id) {
    const st = G.state, sub = st.robot.subs[id];
    if (sub) return !st.kickoff && id !== 'drive' ? 'Opens at kickoff' : !sub.active ? 'Start an upgrade first' : '';
    if (id === 'test') return Object.values(st.robot.subs).some((s) => s.level > 0) ? '' : 'Nothing to test yet';
    if (id === 'practice') return st.robot.subs.drive.level > 0 ? '' : 'Needs a drivetrain';
    if (C.skillOf(id)) return C.skillLocked(C.skillOf(id).id);
    if (C.summerOf(id)) return !C.inPre() ? 'Offseason only' : !(G.state.summer[C.summerOf(id).id] || {}).active ? 'Start the project first' : '';
    if (id === 'maintain') return !builtSubs().length ? 'Nothing built yet' : !C.avgWear() && !Object.values(C.wearMap()).some((v) => v > 0.5) ? 'No wear to fix' : '';
    if (id === 'offbot') return !C.inPre() ? 'Offseason only' : !C.offBot().active ? 'Start a stage first' : '';
    if (id === 'pbot') return !C.pbot().active ? 'Start it first' : '';
    return '';
  };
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
    const st = G.state, fx = C.summerFx(P);
    applyFx(fx, {});
    C.news('Summer project finished: ' + P.name + ' (' + C.fxText(fx) + ').');
  }

  /* ---------- Program growth ---------- */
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
      C.mail('School principal', 'The program moves up: ' + D.PROGRAM[next].name, D.PROGRAM[next].desc + ' The school will put ' + U.money(D.PROGRAM[next].funding) + ' toward each season, and the team can carry up to ' + D.PROGRAM[next].roster + ' students.');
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
    C.news('Team ' + num + ' ' + st.bteam.name + ' is registered: a second FTC team for newer students (' + U.money(D.BTEAM.start) + '). Your team coaches it every ' + C.turn() + '.');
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
    const roll = G.rand(), result = rank <= 2 ? (roll < 0.45 ? 'Winning Alliance' : roll < 0.8 ? 'Finalist' : '3rd place') : rank <= 6 ? (roll < 0.15 ? 'Winning Alliance' : roll < 0.4 ? 'Finalist' : '3rd place') : rank <= 10 && roll < 0.4 ? 'Semifinalist' : 'Not selected';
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
      const best = SKILLS.slice().sort((a, b) => s[b] - s[a])[0];
      C.alumni().push({ name: s.name, year: st.year + 1, best, level: s[best], drove: C.ROLES.some((r) => st.driveTeam[r] === s.id) });
    });
  }
  /** Each season some alumni come back into the program's story. */
  function alumniSeason(st) {
    const ready = C.alumni().filter((a) => yearsOut(a) >= 3 && !a.coaching);
    // An alum takes over a rival team: they learned from the best.
    if (ready.length && G.rand() < 0.3) {
      const a = U.pick(ready), t = U.pick(st.world.teams.filter((x) => !x.coach && x.num !== 23511 && x.num !== 23383));
      if (t) { t.coach = a.name; t.rating = Math.min(94, t.rating + 4); a.coaching = t.num; C.news('Alum ' + a.name + ' (class of ' + a.year + ') is now head coach of rival team ' + t.num + ' ' + t.name + '.'); }
    }
  }
  /** An alum who has been out a few years may turn up in the mentor market, at a discount. */
  function alumMentor(st, announce) {
    const cand = alumList(st).filter((a) => st.year + 1 - a.year >= 4 && !a.coaching && !st.mentors.some((m) => m.alum === a.name));
    if (!cand.length || G.rand() > 0.5) return;
    const a = U.pick(cand), area = { mech: 'mech', soft: 'soft', drive: 'drive', biz: 'biz' }[a.best], skill = U.clamp(Math.round(a.level / 18), 2, 5);
    const i = st.mentorPool.findIndex((m) => m.area === area);
    const m = { id: 'm' + Date.now().toString(36) + uid++, name: a.name, alum: a.name, bg: 'Alum, class of ' + a.year, area, skill, minRep: 0, cost: Math.round((100 + skill * 110) * 0.4 / 10) * 10 };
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
    ev.teams.forEach((t) => { const w = G.state.world.teams.find((x) => x.id === t.id); if (w && w.coach) ev.feed.push('Your alum ' + w.coach + ' is here coaching team ' + w.num + ' ' + w.name + '.'); });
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
    C.news('The program starts a FIRST LEGO League team, ' + name + ': ' + U.money(D.FLL.start) + ' for kits and registration. Students will coach it every ' + C.turn() + '.');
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

  /* ---------- Offseason robot ---------- */
  C.offBot = () => { const st = G.state; if (!st.offBot) st.offBot = { stage: 0, progress: 0, active: false }; return st.offBot; };
  /** The game offseason events are played in: last season's, or a practice game for a team with no robot yet. */
  C.offGame = () => { const st = G.state; return st.lastRobot ? st.lastRobot.game : st.offGame || (st.offGame = U.pick(D.SIM).id); };
  const offPlan = () => (G.state.lastRobot ? D.OFFBOT.rebuild : D.OFFBOT.fresh);
  /** Standard hours and cash for the next stage, or null once every stage is built. */
  C.offBotNext = function () {
    const b = C.offBot(), P = offPlan();
    return b.stage >= D.OFFBOT.stages ? null : { stage: b.stage + 1, hours: P.hours[b.stage], cost: P.cost[b.stage] };
  };
  C.offBotWork = () => { const n = C.offBotNext(); return n ? n.hours : 0; };
  /** The robot the team takes to offseason events, or null if it has none. */
  C.offRobotPerf = function () {
    const st = G.state, b = C.offBot(), P = offPlan(), out = {};
    if (!st.lastRobot && !b.stage) return null;
    const base = st.lastRobot ? st.lastRobot.perf : P.base, n = st.lastRobot ? b.stage : b.stage - 1;
    ['speed', 'intake', 'scorer', 'endgame', 'auto'].forEach((k) => { out[k] = Math.min(95, Math.round(base[k] + P.per * n)); });
    out.rel = Math.min(97, Math.round(base.rel + 3 * n));
    return out;
  };
  /** '' if the next stage can be started now, otherwise why not. */
  C.offBotLocked = function () {
    const b = C.offBot(), n = C.offBotNext();
    if (!C.inPre()) return 'Offseason only';
    if (!n) return 'Fully built';
    if (b.active) return 'In progress';
    if (G.state.team.money < n.cost) return 'Not enough money';
    return '';
  };
  C.startOffBot = function () {
    if (C.offBotLocked()) return false;
    const n = C.offBotNext();
    C.pay(n.cost);
    Object.assign(C.offBot(), { active: true, progress: 0 });
    // Enough hours to finish the stage this month, as far as free hours allow.
    C.setAlloc('offbot', Math.min(Math.ceil(n.hours / C.eff('offbot')), C.hours() - C.used()));
    return true;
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
    const finish = (id, left) => { if (free() > 0 && !C.locked(id) && left > 0) { const want = Math.ceil(left / C.eff(id)) - (st.alloc[id] || 0); if (want > 0) C.setAlloc(id, Math.min(want, free())); } };
    D.SUBS.forEach((x) => { const r = st.robot.subs[x.id]; if (r.active) finish(x.id, C.levelWork(x.id) - r.progress); });
    if (st.pbot && st.pbot.active && st.pbot.season === st.season) finish('pbot', C.pbotWork() - C.pbot().progress);
    if (C.inPre() && C.offBot().active) finish('offbot', C.offBotWork() - C.offBot().progress);
    D.SUMMER.forEach((P) => { const x = (st.summer || {})[P.id]; if (x && x.active && !x.done) finish('sp_' + P.id, P.hours - x.progress); });
    Object.keys(st.alloc).forEach((k) => { const sk = C.skillOf(k); if (sk && st.alloc[k] > 0 && !C.maxed(sk.id)) finish(k, C.skillHours(sk.id) - (C.tree().progress[sk.id] || 0)); });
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
  C.skillAvg = function (k) {
    const top = G.state.students.map((s) => s[k]).sort((a, b) => b - a).slice(0, 6);
    return U.avg(top);
  };
  C.mentorBonus = (k) => G.state.mentors.filter((m) => m.area === k).reduce((a, m) => a + 0.06 * m.skill, 0);
  C.mentorSlots = () => 3 + (G.state.facilities.space ? 1 : 0);
  const FAC = {
    offbot: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, pbot: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, drive: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, intake: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, scorer: { printer: 0.1, cnc: 0.15, lathe: 0.1 }, endgame: { printer: 0.1, cnc: 0.15, lathe: 0.1 },
    software: { sensors: 0.2, laptops: 0.1 }, maintain: { bench: 0.15, lathe: 0.1 }, test: { field: 0.3, bench: 0.2 }, practice: { field: 0.3, practicebot: 0.2 }, portfolio: { laptops: 0.1, camera: 0.1 },
    outreach: { pit: 0.15, camera: 0.1 }, fundraise: { pit: 0.15 }, training: {},
  };
  /** Equipment bonus for a job, as a fraction (0.25 = +25%). */
  C.facBonus = (id) => Object.keys(FAC[id] || {}).reduce((a, f) => a + (G.state.facilities[f] ? FAC[id][f] : 0), 0) + (C.kitActive() ? D.FIELD_KITS[G.state.fieldKit.type].bonus[id] || 0 : 0) + (C.pbotBuilt() ? D.PBOT[id] || 0 : 0);

  /* ---------- Season field kit ---------- */
  /** True once this season's game elements are in the workshop. */
  C.kitActive = () => { const st = G.state, k = st.fieldKit; return !!(k && st.kickoff && st.week >= k.arrives); };
  /** Price now: list price as a preorder, marked up after kickoff. Upgrading half to full pays the difference. */
  C.kitPrice = function (type) {
    const st = G.state, rate = C.inPre() ? 1 : 1 + D.FIELD_MARKUP;
    const credit = st.fieldKit && st.fieldKit.type === 'half' && type === 'full' ? D.FIELD_KITS.half.price : 0;
    return Math.round((D.FIELD_KITS[type].price - credit) * rate);
  };
  C.canBuyKit = function (type) {
    const st = G.state, k = st.fieldKit;
    if (k && (k.type === type || k.type === 'full')) return 'Already ordered';
    if (st.team.money < C.kitPrice(type)) return 'Not enough money';
    return '';
  };
  C.buyKit = function (type) {
    const st = G.state;
    if (C.canBuyKit(type)) return false;
    C.pay(C.kitPrice(type));
    const pre = C.inPre();
    st.fieldKit = { type, arrives: pre ? 1 : st.week + D.FIELD_DELAY, preordered: pre };
    C.news(pre ? D.FIELD_KITS[type].name + ' preordered. It ships at kickoff.' : D.FIELD_KITS[type].name + ' ordered. It arrives in week ' + st.fieldKit.arrives + '.');
    return true;
  };
  C.actSkill = (id) => (id === 'offbot' || id === 'pbot' ? 'mech' : C.summerOf(id) ? C.summerOf(id).skill : C.skillOf(id) ? D.BRANCH_SKILL[C.skillOf(id).branch] : D.sub(id) ? D.sub(id).skill : D.ACTS.find((a) => a.id === id).skill);
  /** Efficiency: how much progress one assigned hour makes (1.0 = one standard hour). */
  C.eff = function (id) {
    const st = G.state, k = C.actSkill(id);
    const fac = C.facBonus(id);
    const skill = k ? C.skillAvg(k) : 50;
    const boost = D.SKILL_EFF[id] ? D.SKILL_EFF[id][1] * C.power(D.SKILL_EFF[id][0]) : 0;
    return (0.5 + skill / 100) * (1 + (k ? C.mentorBonus(k) : 0)) * (1 + fac) * (1 + boost) * C.moraleEff();
  };
  /** What one hour of each side activity produces. */
  C.RATE = { test: 0.53, practice: 0.59, portfolio: 0.35, outreach: 0.35, maintain: 8 };
  C.fundPerHour = () => C.eff('fundraise') * (9.3 + G.state.team.rep * 0.16);
  /** Fundraising runs out of easy money: hours beyond the cap bring in half as much. */
  C.fundCap = () => (C.inPre() ? D.HOURS.fundCapMonth : D.HOURS.fundCapWeek);
  C.fundYield = (hours) => Math.round(C.fundPerHour() * (Math.min(hours, C.fundCap()) + 0.5 * Math.max(0, hours - C.fundCap())));

  function grow(k, amount) {
    const s = U.pick(G.state.students);
    const key = k || U.pick(SKILLS);
    s[key] = Math.min(100, s[key] + amount);
  }

  function applyWork() {
    const st = G.state;
    C.sanitizeAlloc();
    fllTurn();
    Object.keys(st.alloc).forEach((id) => {
      const n = st.alloc[id];
      if (!n) return;
      const p = n * C.eff(id), sub = st.robot.subs[id];
      if (id === 'training') for (let i = 0; i < Math.round(n / 3); i++) grow(null, 1);
      else for (let i = 0; i < Math.round(n / 6); i++) grow(C.actSkill(id), 0.25);
      if (sub) {
        sub.progress += p;
        if (sub.progress < C.levelWork(id)) maybeSlip(id);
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
            C.mail('Team captain', 'New skill: ' + k.name, k.desc + (next.length ? ' This opens up ' + next.join(' and ') + '.' : '') + (k.max > 1 ? ' Keep studying it to reach level 2.' : ''));
          } else C.news(k.name + ' reaches level ' + C.lvl(k.id) + ': its effect is now ×' + C.power(k.id) + '.');
        }
      } else if (C.summerOf(id)) {
        const P = C.summerOf(id), s = st.summer[P.id];
        s.progress += p;
        if (s.progress >= P.hours) { s.active = false; s.done = true; s.progress = P.hours; st.alloc[id] = 0; finishSummer(P); }
      } else if (id === 'pbot') {
        const b = C.pbot();
        b.progress += p;
        if (b.progress >= C.pbotWork()) { b.built = true; b.active = false; st.alloc[id] = 0; C.news('The practice robot is finished: drivers practise on it and testing runs on it, so the competition robot stays fresh.'); }
      } else if (id === 'offbot') {
        const b = C.offBot();
        b.progress += p;
        if (b.progress >= C.offBotWork()) {
          b.stage++; b.progress = 0; b.active = false; st.alloc[id] = 0;
          C.news('Offseason robot stage ' + b.stage + ' is finished: it\'s ready for ' + D.game(C.offGame()).name + ' events.');
        }
      } else if (id === 'test') st.robot.rel = Math.min(C.has('checklists') ? 99 : 96, st.robot.rel + p * C.RATE.test);
      else if (id === 'practice') { st.practice = Math.min(100, st.practice + p * C.RATE.practice); if (!C.pbotBuilt()) C.addWear(p * D.WEAR.practice); }
      else if (id === 'maintain') maintain(p * C.RATE.maintain);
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

  /* ---------- Calendar ---------- */
  C.nextEvent = function () {
    const st = G.state;
    return st.calendar.find((c) => !c.done && (!c.need || st.flags[c.need])) || null;
  };

  /* ---------- Robot inspection ---------- */
  /** Chance the robot fails inspection at an event in the given week, with the reasons. */
  C.inspectionRisk = function (week) {
    const st = G.state, reasons = [];
    let p = 0.04;
    if (st.robot.lastUpgrade != null && st.robot.lastUpgrade >= week - 1) { p += 0.2; reasons.push('an upgrade finished the week before'); }
    if (D.SUBS.some((s) => st.robot.subs[s.id].active && st.robot.subs[s.id].progress > 0)) { p += 0.08; reasons.push('a project is half-built'); }
    if (st.robot.rel < 55) { p += 0.15; reasons.push('reliability is low'); }
    if (C.avgWear() >= 60) { p += 0.1; reasons.push('the robot is badly worn'); }
    if (C.has('checklists')) p -= 0.08 * C.power('checklists');
    return { p: U.clamp(p, 0.01, 0.6), reasons };
  };
  C.riskWord = (p) => (p >= 0.25 ? 'High' : p >= 0.12 ? 'Medium' : 'Low');
  /** Inspection on arrival. A robot that fails sits out its first qualification match (two if it is in a bad way). */
  function inspect(ev, week) {
    const r = C.inspectionRisk(week);
    ev.noShow = 0;
    if (G.rand() >= r.p) { ev.feed.push('Your robot passed inspection.'); return; }
    ev.noShow = r.reasons.length >= 2 ? 2 : 1;
    const why = r.reasons.length ? ' (' + r.reasons.join(', ') + ')' : '';
    ev.feed.push('Your robot failed inspection' + why + '. It will miss ' + (ev.noShow === 1 ? 'its first match' : 'its first two matches') + ' while the team fixes it.');
    C.news('Failed inspection at the ' + ev.name + why + ': the robot misses ' + (ev.noShow === 1 ? 'its first qualification match.' : 'its first two qualification matches.'));
  }
  function startEvent(cal) {
    const st = G.state, W = G.World;
    C.pay(C.eventFee(cal));
    let entries, others = null, division = null;
    let carried = null;
    if (cal.type === 'qual') entries = U.shuffle(st.world.teams).slice(0, 23).map((t) => W.entry(t, st.week));
    else if (cal.type === 'meet' || cal.type === 'league') {
      entries = st.league.ids.map((id) => W.entry(st.world.teams.find((t) => t.id === id), st.week));
      carried = st.league.stats;
    }
    else if (cal.type === 'regional') {
      const sorted = st.world.teams.slice().sort((a, b) => (b.qr ? 1000 : 0) + b.rating - (a.qr ? 1000 : 0) - a.rating);
      entries = sorted.slice(0, 31).map((t) => W.entry(t, st.week));
    } else {
      // The World Championship runs as divisions; the team plays in one, the others are simulated.
      const used = {}, mine = U.pick(D.WORLDS_DIVISIONS);
      entries = W.elite(D.WORLDS_DIVISION_SIZE - 1, C.region().name, 'w', used).map((t) => W.entry(t, st.week));
      others = D.WORLDS_DIVISIONS.filter((d) => d !== mine).map((d, k) => Object.assign(
        G.Event.create('worlds', cal.name, U.shuffle(W.elite(D.WORLDS_DIVISION_SIZE, C.region().name, 'v' + k + '_', used).map((t) => W.entry(t, st.week)))),
        { division: d, noAwards: true }));
      division = mine;
    }
    entries.push({ id: 'P', num: st.team.number, name: st.team.name, isPlayer: true });
    st.event = G.Event.create(cal.type, cal.name, U.shuffle(entries), carried);
    if (others) Object.assign(st.event, { division, others });
    st.event.scouts = C.scouts();
    st.event.calWeek = cal.week;
    if (cal.type === 'regional') { st.event.slots = C.region().worlds; st.event.premierSlots = C.premierSlots(); }
    inspect(st.event, cal.week);
    assignPit(st.event);
    if (cal.type === 'worlds') checkInHotel();
    alumJudge(st, st.event);
    alumRivals(st.event);
    if (cal.type === 'regional' || cal.type === 'worlds') st.event.coachCompass = coachNominated();
    C.news('Arrived at the ' + cal.name + '. Entry and travel: ' + U.money(C.eventFee(cal)) + (G.state.facilities.van ? ' (the van saved ' + U.money(cal.fee - C.eventFee(cal)) + ')' : '') + '.');
  }

  /** The students quietly enter the team for the town's Community Spirit Award,
      writing up their outreach without telling you. Shows up out of nowhere. */
  function communityAward(st) {
    if (st.flags.community || st.awards.outreach < 55 || st.week < 4 || G.rand() > 0.03 + (st.awards.outreach - 55) / 900) return;
    st.flags.community = true;
    const purse = 750;
    C.earn(purse); C.rep(3); st.morale = U.clamp(st.morale + 5, 5, 100);
    st.banners.push({ season: st.season, text: 'Community Spirit Award', sub: 'Town council', community: true });
    C.news('🏘️ The town council gives the team its Community Spirit Award. The students had entered the team in secret.');
    congrats({ kind: 'community', title: 'Community Spirit Award', hello: 'A letter from the town council', event: 'Town council', lines: [
      'The council writes to say the team has won this year\'s Community Spirit Award.',
      'You never entered. The students did: they wrote up every demo, workshop and FLL session themselves and sent it in without a word.',
      'The award comes with ' + U.money(purse) + ' for the program. Reputation +3, morale +5.',
      'A green banner goes up on the Season screen.'] });
  }

  /** How good the season has been, as the students see it: 0 to 5. */
  C.seasonHighs = function () {
    const st = G.state;
    const banners = st.banners.filter((b) => b.season === st.season && b.text !== 'Offseason Champion').length;
    return (banners ? 1 : 0) + (banners > 1 ? 1 : 0) + (st.flags.qualWorlds ? 1 : 0) + (st.morale >= 80 ? 1 : 0) + (st.awards.outreach >= 60 ? 1 : 0);
  };
  /** Before a championship, after a really good season, the students may quietly
      send in a Compass Award video for you, the head coach. You are not told. */
  function coachNominated() {
    const st = G.state;
    if (st.flags.coachCompass || st.morale < 65) return false;
    const highs = C.seasonHighs();
    return highs >= 3 && G.rand() < 0.15 + 0.1 * (highs - 3);
  }

  /** Advance one turn: a month in the offseason, a week in season.
      Returns 'inbox' (decisions waiting) | 'month' | 'kickoff' | 'week' | 'event' | 'review'. */
  C.advanceWeek = function () {
    const st = G.state;
    if (st.event || st.phase === 'review') return 'blocked';
    if (C.pending()) return 'inbox';
    applyWork();
    // Multi-turn projects keep their hours; one-off jobs are planned afresh each turn.
    const carried = {};
    Object.keys(st.alloc).forEach((id) => {
      const sub = st.robot.subs[id], skill = C.skillOf(id);
      if (st.alloc[id] > 0 && ((sub && sub.active) || (skill && !C.maxed(skill.id)) || (id === 'offbot' && C.offBot().active) || (id === 'pbot' && C.pbot().active) || (C.summerOf(id) && (st.summer[C.summerOf(id).id] || {}).active))) carried[id] = st.alloc[id];
    });
    st.alloc = carried;
    const hoursBefore = C.hours();
    st.hoursMod = 0;
    if (st.openAlliance) { C.rep(D.OPEN_ALLIANCE.rep * (C.inPre() ? 2 : 1)); st.awards.outreach = Math.min(100, st.awards.outreach + D.OPEN_ALLIANCE.outreach * (C.inPre() ? 2 : 1)); }
    const light = st.light && !C.inPre() ? D.LIGHT_WEEK.morale : 0;
    st.morale = U.clamp(st.morale + (st.overtime && !C.inPre() ? -5 : light + (st.morale < 75 ? 2 : 0)), 5, 100);
    st.pitched = false;
    st.turnNo = (st.turnNo || 0) + 1;
    let out;
    if (C.inPre()) {
      st.month++;
      out = 'month';
      if (st.month === D.VENDOR_MONTH) C.mail('Vendors', 'Summer product launches', 'This year\'s new products are on the Parts & Shop page: ' + st.vendor.map((id) => D.VENDOR.find((x) => x.id === id).name).join(', ') + '. Parts are also at list price until kickoff.');
      if (st.month === D.MONTHS.length - 1 && !st.fieldKit) C.mail('Field supplier', 'Field preorders close at kickoff', 'Game sets for the new season can be preordered on the Parts & Shop page until kickoff: ' + U.money(D.FIELD_KITS.half.price) + ' for a half field, ' + U.money(D.FIELD_KITS.full.price) + ' for a full one. After the reveal they cost ' + Math.round(D.FIELD_MARKUP * 100) + '% more and take ' + D.FIELD_DELAY + ' weeks to arrive.');
      const camp = (st.offseason || []).find((o) => o.entered && !o.done && C.offInfo(o.id).month === st.month);
      if (camp && startOffseason(camp) !== false) out = 'event';
      if (st.month >= D.MONTHS.length) {
        st.period = 'season'; st.week = 1; st.kickoff = true;
        // Summer builds stop at kickoff; a half-built stage is left on the shelf.
        if (st.offBot && st.offBot.active) { st.offBot.active = false; st.offBot.progress = 0; delete st.alloc.offbot; }
        Object.keys(st.summer || {}).forEach((pid) => { const s = st.summer[pid]; if (s.active) { s.active = false; delete st.alloc['sp_' + pid]; C.news('The ' + D.summer(pid).name.toLowerCase() + ' was not finished before kickoff and is shelved.'); } });
        // Kickoff rush: every team orders at once.
        D.PARTS.forEach((part) => { st.stock[part.id] = Math.floor(D.STOCK_MAX[part.id] / 2); });
        C.pay(300);
        C.news('KICKOFF! This season\'s game is ' + D.game(st.game).name + '. Season registration: $300.');
        st.modal = 'kickoff';
        out = 'kickoff';
        if (st.fieldKit) C.news('Your ' + D.FIELD_KITS[st.fieldKit.type].name + ' arrived with the game reveal.');
        openMentorMarket(st, true);
        C.ask('ri30h');
        C.mail('Vendors', 'Starter bot released', 'The vendors have published this season\'s starter bot: a reference robot for ' + D.game(st.game).name + ' with a build guide and every part in one box. ' + U.money(D.STARTER.cost) + ' and ' + D.STARTER.hours + ' hours of assembly give every subsystem you have not started a working level 1. It is on the Build page.' + (st.openAlliance ? '' : ' Teams in the Open Alliance are posting their first build threads too: you can join from the Season page.'));
      }
    } else {
      const next = C.nextEvent();
      if (!next) { C.makeReview(); return 'review'; }
      st.week++;
      out = 'week';
      restock();
      if (st.fieldKit && !st.fieldKit.preordered && st.fieldKit.arrives === st.week) C.news('Your ' + D.FIELD_KITS[st.fieldKit.type].name + ' has arrived.');
      if (st.bteam && st.week === D.WEEKS.q1 && !st.bteam.history.some((h) => h.season === st.season)) bteamEvent(st);
      if (st.week === next.week) { startEvent(next); out = 'event'; }
      else communityAward(st);
    }
    if (out === 'month') restock();
    rollInbox(out === 'event');
    trend();
    C.checkAchievements();
    // A month's plan shrinks to a week's at kickoff; never carry more than a project still needs.
    const scale = Math.min(1, C.hours() / (hoursBefore || 1));
    Object.keys(st.alloc).forEach((id) => {
      const sub = st.robot.subs[id], skill = C.skillOf(id);
      const left = sub ? C.levelWork(id) - sub.progress : id === 'offbot' ? C.offBotWork() - C.offBot().progress : id === 'pbot' ? C.pbotWork() - C.pbot().progress : C.summerOf(id) ? C.summerOf(id).hours - ((st.summer[C.summerOf(id).id] || {}).progress || 0) : C.skillHours(skill.id) - (C.tree().progress[skill.id] || 0);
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
      if (typeof localStorage !== 'undefined') { const all = C.achievementsEver(); if (!all[id]) { all[id] = { team: st.team.number, season: st.season }; localStorage.setItem(ACH_KEY, JSON.stringify(all)); } }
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

  /* ---------- Inbox ---------- */
  C.mail = function (from, title, body) {
    const st = G.state;
    st.inbox.unshift({ id: 'm' + st.inbox.length + '_' + Math.floor(G.rand() * 1e6), info: true, done: true, from, title, body, date: C.dateLabel(), season: st.season });
    if (st.inbox.length > 40) st.inbox.length = 40;
  };
  /** Put a fixed decision (one never rolled at random) on the desk now. */
  C.ask = function (tid) {
    const st = G.state;
    st.inbox.unshift({ id: 'd' + st.season + '_' + tid + '_' + Math.floor(G.rand() * 1e6), t: tid, vars: pickVars(), scale: 1, done: false, date: C.dateLabel(), season: st.season });
  };
  C.pending = () => G.state.inbox.filter((m) => !m.done).length;
  const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k]) || '');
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
    return { sponsor: st.sponsors.length ? U.pick(st.sponsors).name : '', mentor: st.mentors.length ? U.pick(st.mentors).name : '',
      student: (offDrive.length ? U.pick(offDrive) : U.pick(st.students) || {}).name || '', senior: seniors.length ? U.pick(seniors).name : '',
      skill: U.pick(SKILLS) };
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
      st.inbox.unshift({ id: 'd' + st.season + '_' + Math.floor(G.rand() * 1e9), t: t.id, vars: pickVars(), scale: Math.round((0.7 + G.rand() * 0.65) * 100) / 100, done: false, date: C.dateLabel(), season: st.season });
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
    if (fx.work) out.push((Object.keys(fx.work).length === D.SUBS.length ? 'all robot' : Object.keys(fx.work).map((id) => D.sub(id).name).join(', ')) + ' work −' + Math.round(Object.values(fx.work)[0] * 100) + '% this season');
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
    for (let i = 0; i < (fx.train || 0); i++) grow(null, 1);
    if (fx.parts) Object.keys(fx.parts).forEach((id) => { st.inventory[id] = Math.max(0, (st.inventory[id] || 0) + fx.parts[id]); });
    if (fx.skillUp) { const s = st.students.find((x) => x.name === vars.student) || U.pick(st.students), k = vars.skill || U.pick(SKILLS); if (s) s[k] = Math.min(100, s[k] + fx.skillUp); }
    for (let i = 0; i < (fx.recruit || 0) && st.students.length < C.rosterCap(); i++) st.students.push(student(U.pick([10, 11]), 35, 62));
    if (fx.loseStudent) {
      const i = st.students.findIndex((x) => x.name === vars.student);
      if (i >= 0) { const id = st.students[i].id; st.students.splice(i, 1); C.ROLES.forEach((r) => { if (st.driveTeam[r] === id) st.driveTeam[r] = null; }); C.autoDriveTeam(); }
    }
    if (fx.addMentor && st.mentors.length < C.mentorSlots()) {
      const skill = U.rint(2, 4), area = U.pick(Object.keys(D.MENTOR_AREAS)), name = personName();
      st.mentors.push({ id: 'm' + Date.now().toString(36) + uid++, name, bg: U.pick(D.MENTOR_BG), area, skill, minRep: 0, cost: 0 });
      C.news(name + ' joins as a volunteer ' + D.MENTOR_AREAS[area] + ' mentor, at no cost.');
    }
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

  /* ---------- Offseason events ---------- */
  C.offInfo = (id) => D.OFFSEASON.find((x) => x.id === id) || D.PREMIER.find((x) => x.id === id);
  /** Premier Event spots a Regional Championship hands out after its Worlds spots. */
  C.premierSlots = () => Math.max(3, Math.round(C.region().worlds * 1.5));
  /** Whether this summer the team holds a Premier Event invitation from last season's Regional. */
  C.premierInvited = () => { const p = G.state.premierInvite; return !!(p && p.season === G.state.season); };
  /** Offseason events open to the team this summer: the regular ones, plus the Premier Events if invited. */
  C.offList = () => D.OFFSEASON.concat(C.premierInvited() ? D.PREMIER : []);
  C.isPremier = (id) => D.PREMIER.some((x) => x.id === id);
  /** '' if the team can sign up for an offseason event, otherwise why not. */
  C.offLocked = function (id) {
    const st = G.state, o = (st.offseason || []).find((x) => x.id === id), info = C.offInfo(id);
    if (!o) return 'Not this season';
    if (o.withdrew) return 'Withdrew: robot not ready';
    if (o.done) return 'Played';
    if (o.entered) return 'Registered';
    if (!C.inPre() || st.month >= info.month) return 'Registration closed';
    const taken = st.offseason.find((x) => x.entered && x.id !== id && (C.offInfo(x.id).month === info.month || (C.isPremier(id) && C.isPremier(x.id))));
    if (taken) return C.isPremier(id) && C.isPremier(taken.id) ? 'One Premier Event only' : 'Clashes with ' + C.offInfo(taken.id).name;
    if (!C.offRobotPerf() && !C.offBot().active) return 'Needs an offseason robot';
    if (st.team.rep < info.minRep) return 'Needs reputation ' + info.minRep;
    if (st.team.money < info.fee) return 'Not enough money';
    return '';
  };
  C.enterOffseason = function (id) {
    if (C.offLocked(id)) return false;
    const st = G.state, info = C.offInfo(id);
    C.pay(info.fee);
    st.offseason.find((x) => x.id === id).entered = true;
    C.news('Registered for the ' + info.name + ' in ' + D.MONTHS[info.month] + ': ' + U.money(info.fee) + '.');
    return true;
  };
  function startOffseason(o) {
    const st = G.state, W = G.World, info = C.offInfo(o.id);
    if (!C.offRobotPerf()) {
      o.done = true; o.withdrew = true;
      C.news('The offseason robot was not finished in time, so the team withdrew from the ' + info.name + '. The entry fee is not refunded.');
      return false;
    }
    if (C.isPremier(o.id)) {
      const entries = W.field(info.size - 1, info.level, C.region().name).map((t) => W.entry(t, 20));
      entries.push({ id: 'P', num: st.team.number, name: st.team.name, isPlayer: true });
      st.event = G.Event.create('offseason', info.name, U.shuffle(entries));
      Object.assign(st.event, { scouts: C.scouts(), game: C.offGame(), offId: o.id, premier: true });
      st.hoursMod = -st.students.length * 6; // the trip takes most of a week
      C.sanitizeAlloc();
      C.news('Arrived in ' + info.place + ' for the ' + info.name + ', with last season\'s robot (' + D.game(C.offGame()).name + ') and ' + info.size + ' teams from all over.');
      return;
    }
    const byRating = st.world.teams.slice().sort((a, b) => b.rating - a.rating);
    const pool = info.tier === 'elite' ? byRating.slice(0, 15) : info.tier === 'local' ? U.shuffle(byRating.slice(20)).slice(0, 15) : U.shuffle(byRating).slice(0, 15);
    const entries = pool.map((t) => W.entry(t, 20));
    entries.push({ id: 'P', num: st.team.number, name: st.team.name, isPlayer: true });
    st.event = G.Event.create('offseason', info.name, U.shuffle(entries));
    st.event.scouts = C.scouts();
    st.event.game = C.offGame();
    st.event.offId = o.id;
    st.hoursMod = -st.students.length * 4; // a weekend away
    C.sanitizeAlloc();
    C.news('Arrived at the ' + info.name + ' with the offseason robot (' + D.game(C.offGame()).name + ').');
  }

  const COACH_QUOTES = [
    '"You never once told us what to build. You just kept asking the right questions." (from the video)',
    '"Coach was there at 6 a.m. every Saturday, even the week the drivetrain caught fire." (from the video)',
    '"When we lost in the semis last year, Coach made us write down three things we were proud of. We kept the list." (from the video)',
    '"Our coach taught us the robot is the least important thing we build." (from the video)',
    '"Every one of us has a story about a time Coach stayed late to help. That\'s why this video is twelve minutes long." (from the video)',
  ];
  /** Queue the congratulations screen shown after a big win. */
  function congrats(c) {
    const st = G.state;
    if (st.modal === 'congrats' && st.congrats) { (st.congratsNext = st.congratsNext || []).push(c); return; }
    st.congrats = c; st.modal = 'congrats';
  }
  /** Close the congratulations screen, or move on to the next one queued. */
  C.closeCongrats = function () {
    const st = G.state, next = (st.congratsNext || []).shift();
    if (next) { st.congrats = next; return; }
    st.modal = null; st.congrats = null;
  };
  C.finishEvent = function () {
    const st = G.state, ev = st.event, s = ev.summary;
    // Scouting notes on this season's rivals carry to later events (offseason robots are a different game).
    if (ev.type !== 'offseason') {
      st.scoutBook = st.scoutBook || {};
      ev.teams.forEach((t) => { if (!t.isPlayer && ev.stats[t.id].n) st.scoutBook[t.id] = Math.min(15, (st.scoutBook[t.id] || 0) + ev.stats[t.id].n); });
    }
    if (ev.type === 'offseason') {
      const o = st.offseason.find((x) => x.id === ev.offId);
      const rep = (ev.premier ? { 'Winning Alliance': 7, Finalist: 5, '3rd place': 4, '4th place': 3.5, 'Tied 5th': 2.5, 'Tied 7th': 2 }[s.result] || 1.5 : { 'Winning Alliance': 2, Finalist: 1.5, '3rd place': 1.2, '4th place': 1, 'Tied 5th': 0.6, 'Tied 7th': 0.4 }[s.result] || 0);
      C.rep(rep);
      st.morale = U.clamp(st.morale + 3 + rep * 2, 5, 100);
      st.practice = Math.min(100, st.practice + 8);
      C.ROLES.forEach((r) => { const d = st.students.find((x) => x.id === st.driveTeam[r]); if (d) d.drive = Math.min(100, d.drive + 3); });
      if (s.result === 'Winning Alliance') {
        st.banners.push({ season: st.season, text: ev.premier ? 'Premier Event Champion' : 'Offseason Champion', sub: ev.name, epic: !!ev.premier });
        congrats({ kind: 'win', title: ev.premier ? 'Premier Event Champions!' : 'Offseason Champions!', event: ev.name, lines: ['Your alliance won the ' + ev.name + '.'].concat(ev.premier ? ['Reputation +' + rep + '. Teams from all over will remember that number.'] : [], ['A new banner hangs on the Season screen and the drive team comes home sharper.']) });
      }
      o.done = true; o.summary = s;
      C.checkAchievements(ev, s);
      C.news(ev.name + ': ranked ' + s.rank + ' of ' + s.of + ' (' + s.record + '), ' + s.result + '. The drive team comes home sharper.');
      st.event = null;
      return;
    }
    const cal = st.calendar.find((c) => c.week === ev.calWeek);
    if (ev.type === 'meet') {
      st.league.stats = ev.stats;
      C.rep(s.wins * 0.3);
      st.morale = U.clamp(st.morale + (s.wins - s.losses) * 2, 5, 100);
      cal.done = true; cal.summary = s;
      C.news(ev.name + ': ' + s.record + ', now ranked ' + s.rank + ' of ' + s.of + ' in the league.');
      C.checkAchievements(ev, s);
      st.event = null;
      return;
    }
    const first = ev.type === 'qual' || ev.type === 'league';
    const mult = { qual: 1, league: 1, regional: 1.8, worlds: 3 }[ev.type];
    if (s.result === 'Winning Alliance') st.banners.push({ season: st.season, text: 'Winning Alliance', sub: ev.name });
    const worldInspire = ev.type === 'worlds' && s.awards.includes('Inspire Award');
    s.awards.forEach((a) => {
      if (a === 'Compass Award' && s.coachCompass) st.banners.push({ season: st.season, text: 'Compass Award', sub: ev.name, who: 'Head Coach', compass: true });
      else if (a === 'Compass Award' && s.compassMentor) st.banners.push({ season: st.season, text: 'Compass Award', sub: ev.name, who: s.compassMentor, compass: true });
      else if (a === 'Inspire Award' || a === 'Compass Award') st.banners.push({ season: st.season, text: worldInspire && a === 'Inspire Award' ? 'World Inspire Award' : a, sub: ev.name, epic: worldInspire && a === 'Inspire Award' });
    });
    const PLACE_REP = { 'Winning Alliance': 4, Finalist: 3, '3rd place': 2, '4th place': 1.5, 'Tied 5th': 1, 'Tied 7th': 0.7 };
    // A place inside one division at Worlds counts a little less than the same place overall.
    // A division title at Worlds is worth about as much as reaching the finals.
    let rep = PLACE_REP[s.result] || (s.result.indexOf('da Vinci ') === 0 ? 3 : s.result.indexOf('Division ') === 0 ? 0.8 * (PLACE_REP[s.result.slice(9)] || 0) : 0);
    if (s.divisionWin) {
      st.banners.push({ season: st.season, text: s.division + ' Division Winner', sub: ev.name });
      C.news('Your alliance won the ' + s.division + ' Division at the ' + ev.name + ' and played on the da Vinci field' + (s.result === 'Winning Alliance' ? ', winning the championship.' : s.result === 'Finalist' ? ', losing in the finals.' : ', finishing ' + s.result.slice(9) + ' in the round robin.'));
    }
    s.awards.forEach((a) => { rep += a === 'Inspire Award' ? 3 : 2; });
    if (s.rank <= s.of / 4) rep += 1;
    C.rep(rep * mult);
    st.morale = U.clamp(st.morale + (rep ? 4 + rep : -4), 5, 100);
    if (s.seed > 0) st.flags[{ qual: 'playoffsQ', league: 'playoffsQ', regional: 'playoffsR', worlds: 'playoffsW' }[ev.type]] = true;
    if (ev.type === 'worlds' && s.result === 'Winning Alliance') st.flags.wonWorlds = true;
    if (ev.type === 'worlds' && (s.divisionWin || s.result === 'Winning Alliance' || s.awards.length)) st.flags.honourW = true;
    if (worldInspire) {
      // The top honour in the sport: the whole program is transformed.
      st.flags.inspireWorlds = true;
      C.rep(25);
      st.morale = 100;
      const purse = 15000;
      C.earn(purse);
      st.students.forEach((x) => { SKILLS.forEach((k) => { if (typeof x[k] === 'number') x[k] = Math.min(100, x[k] + 8); }); });
      st.awards.outreach = Math.min(100, st.awards.outreach + 25);
      C.news('🌟 WORLD INSPIRE AWARD! The judges name ' + st.team.name + ' the best all-round team on the planet. Reputation soars, every student is walking on air, and new backers pledge ' + U.money(purse) + '.');
    }
    if (s.advanced) {
      const flag = first ? 'qualRegional' : 'qualWorlds';
      if (!st.flags[flag]) {
        st.flags[flag] = true;
        const gift = first ? 500 : 2500;
        C.earn(gift);
        C.news('Qualified for the ' + (first ? (st.calendar.find((c) => c.type === 'regional') || {}).name : 'World Championship') + '! Supporters chip in ' + U.money(gift) + '.');
        if (!first) {
          st.hotel = { season: st.season, week: st.week, booked: null };
          C.mail('Travel', 'Book the Worlds hotel', 'Hotel rooms near the World Championship go fast. Prices rise about ' + Math.round(D.HOTEL_RISE * 100) + '% a week from now, the walking-distance hotel sells out in ' + D.HOTELS.near.sellsOut + ' weeks, and if nothing is booked by Worlds the team gets whatever is left at last-minute prices. Book on the HQ page.');
        }
      }
    }
    const partners = s.seed > 0 ? (ev.alliances[s.seed - 1] || []).filter((id) => id !== 'P').map((id) => { const t = G.Event.team(ev, id); return t.num + ' ' + t.name; }) : [];
    if (worldInspire) {
      congrats({ kind: 'worldInspire', title: 'World Inspire Award', event: ev.name, lines: [
        'The judges name ' + st.team.name + ' the best all-round team in the world.',
        '+25 reputation and ' + U.money(15000) + ' from new backers.', 'Morale is at 100 and every student\'s skills go up by 8.',
        'Next season every sponsor renews, new ones come calling and extra recruits join.'].concat(s.result === 'Winning Alliance' ? ['And you won the whole thing: WORLD CHAMPIONS!'] : []) });
    } else if (s.result === 'Winning Alliance' || s.awards.includes('Inspire Award')) {
      const won = s.result === 'Winning Alliance', insp = s.awards.includes('Inspire Award');
      const lines = [];
      if (won) lines.push(ev.type === 'worlds' ? 'Your alliance won the World Championship!' : 'Your alliance won the ' + ev.name + (partners.length ? ' with ' + partners.join(' and ') : '') + '.');
      if (insp) lines.push('The judges gave you the Inspire Award, the top honour at the event.');
      if (s.awards.length > (insp ? 1 : 0)) lines.push('Awards: ' + s.awards.join(', ') + '.');
      lines.push('Reputation +' + Math.round(rep * mult) + '. A new banner hangs on the Season screen.');
      if (s.advanced && ev.type !== 'worlds') lines.push('You advance to the ' + (first ? (st.calendar.find((c) => c.type === 'regional') || {}).name : 'World Championship') + '!');
      congrats({ kind: ev.type === 'worlds' && won ? 'worldChamp' : insp ? 'inspire' : 'win',
        title: ev.type === 'worlds' && won ? 'World Champions!' : won && insp ? 'Event Champions and Inspire Award!' : won ? 'Event Champions!' : 'Inspire Award!', event: ev.name, lines });
    }
    if (s.divisionWin && s.result !== 'Winning Alliance' && !worldInspire) congrats({ kind: 'win', title: s.division + ' Division Winners!', event: ev.name, lines: ['Your alliance won the ' + s.division + ' Division' + (partners.length ? ' with ' + partners.join(' and ') : '') + ' and played on the da Vinci field against the other division winners' + (s.result === 'Finalist' ? ', all the way to the finals.' : '.'), 'Another division\'s alliance took the title this time, but a Division Winner banner hangs on the Season screen.'] });
    if (s.coachCompass) {
      // The secret is out: the students nominated you.
      st.flags.coachCompass = true;
      st.morale = U.clamp(st.morale + 8, 5, 100);
      C.rep(3);
      congrats({ kind: 'compass', title: 'Compass Award: Head Coach', hello: 'Surprise, Coach!', event: ev.name, lines: [
        'The judges call your team number for the Compass Award, and then they read out your name.',
        'Your students nominated you without telling you. They filmed the video in secret over the past few weeks.',
        U.pick(COACH_QUOTES),
        'Morale +8 and reputation +3. A Compass banner with your name on it hangs on the Season screen.'] });
      C.news('🧭 COMPASS AWARD for the head coach at the ' + ev.name + '. The students had nominated you in secret.');
    } else if (s.compassMentor && s.awards.includes('Compass Award')) {
      const m = st.mentors.find((x) => x.name === s.compassMentor);
      st.morale = U.clamp(st.morale + 4, 5, 100);
      if (m && !m.compassWon) {
        // Touched by the award, the mentor covers half of their own expenses from now on.
        m.compassWon = true;
        const was = m.cost || 0;
        m.cost = Math.round(was / 20) * 10;
        congrats({ kind: 'compass', title: 'Compass Award: ' + m.name, hello: 'Well deserved!', event: ev.name, lines: [
          'The judges give the Compass Award to ' + m.name + ', your ' + D.MENTOR_AREAS[m.area] + ' mentor.',
          'The students\' nomination video had the whole team in it, and half the audience in tears.',
          was ? m.name + ' is so touched that they will cover half of their own expenses from now on: ' + U.money(was) + ' a season becomes ' + U.money(m.cost) + '.' : m.name + ' says the award means more than anything they could be paid.',
          'Morale +4. A Compass banner with their name on it hangs on the Season screen.'] });
      } else C.news('🧭 ' + s.compassMentor + ' wins the Compass Award again at the ' + ev.name + '.');
    } else if (ev.coachCompass) {
      C.news('On the bus home someone lets slip that the students had secretly nominated you for the Compass Award at the ' + ev.name + '. It didn\'t win, but they wanted you to know.');
      st.morale = U.clamp(st.morale + 2, 5, 100);
    }
    if (s.premier) {
      st.premierInvite = { season: st.season + 1, from: ev.name };
      C.rep(1);
      C.news('Invited to a Premier Event! Pick one from Season → Offseason events next summer.');
      congrats({ kind: 'premier', title: 'Premier Event invitation', event: ev.name, lines: ['You did not take a Worlds spot, but your result earns an invitation to a Premier Event next summer.', 'Pick one of ' + D.PREMIER.length + ' events on the Season → Offseason events page once the offseason starts. You play it with this season\'s robot.'] });
      C.mail('FIRST Tech Challenge', 'Premier Event invitation', 'Your result at the ' + ev.name + ' earns an invitation to a Premier Event: a summer capstone event with teams from many regions, played with this season\'s robot. Next summer, sign up for one of them on the Season → Offseason events page before the month it is held. Fees run from ' + U.money(Math.min.apply(null, D.PREMIER.map((x) => x.fee))) + ' to ' + U.money(Math.max.apply(null, D.PREMIER.map((x) => x.fee))) + '.');
    }
    if (first) ev.advancing.forEach((id) => { const t = st.world.teams.find((x) => x.id === id); if (t) t.qr = true; });
    cal.done = true; cal.summary = s;
    C.news(ev.name + ': ranked ' + s.rank + ' of ' + s.of + ' (' + s.record + '), ' + s.result + (s.awards.length ? ', ' + s.awards.join(' + ') : '') + '.');
    C.checkAchievements(ev, s);
    st.event = null;
  };

  /* ---------- Finance & people ---------- */
  C.pitchChance = (o) => U.clamp(0.55 + (G.state.team.rep - o.minRep) / 35 + (C.skillAvg('biz') - 30) / 250 + 0.15 * C.power('deck') + (o.alum ? 0.3 : 0), 0.05, 0.95);
  C.pitch = function (i) {
    const st = G.state, o = st.offers[i];
    if (!o || st.pitched) return null;
    st.pitched = true;
    st.offers.splice(i, 1);
    if (G.rand() < C.pitchChance(o)) {
      st.sponsors.push({ name: o.name, amount: o.amount });
      C.earn(o.amount);
      C.news(o.name + ' signs on as a sponsor: ' + U.money(o.amount) + '.');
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
  C.vendorOpen = () => !C.inPre() || G.state.month >= D.VENDOR_MONTH;
  C.buyPerk = function (id) {
    const st = G.state, x = D.VENDOR.find((p) => p.id === id);
    if (!x || st.perks[id] || !st.vendor.includes(id) || !C.vendorOpen() || st.team.money < x.cost) return false;
    C.pay(x.cost); st.perks[id] = true;
    return true;
  };

  /* ---------- Know-how leaving with graduating seniors ---------- */
  /** Per branch: the chance each learned skill there slips a level when this year's seniors graduate.
      It grows with the seniors' share of the team's skill in that branch; mentors in the branch
      and a well-kept engineering portfolio (the team's documentation) hold on to more of it. */
  C.knowhowRisk = function () {
    const st = G.state, seniors = st.students.filter((x) => x.grade >= 12), out = {};
    SKILLS.forEach((b) => {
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

  /* ---------- Season review & rollover ---------- */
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
      graduating: st.students.filter((s) => s.grade >= 12).map((s) => s.name), knowhow: C.knowhowRisk(),
      events: st.calendar.filter((c) => c.done).map((c) => ({ name: c.name, s: c.summary })),
      income: st.ledger.income, spent: st.ledger.spent, champion: !!st.flags.wonWorlds, inspire: !!st.flags.inspireWorlds,
      grade: st.flags.wonWorlds && st.flags.inspireWorlds ? 'S+' : st.flags.wonWorlds || st.flags.inspireWorlds ? 'S' : st.flags.qualWorlds ? 'A' : st.flags.qualRegional ? 'B' : st.flags.playoffsQ ? 'C' : 'D' };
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
    const forgotten = r.graduating.length ? loseKnowhow(r.knowhow || C.knowhowRisk()) : [];
    graduate(st, st.students.filter((s) => s.grade >= 12));
    st.students = st.students.filter((s) => s.grade < 12);
    st.students.forEach((s) => { s.grade++; });
    const recruits = U.clamp(2 + Math.floor(st.team.rep / 25) + (st.awards.outreach > 50 ? 1 : 0) + (r.inspire ? 3 : 0), 2, Math.max(2, C.rosterCap() - st.students.length));
    for (let i = 0; i < recruits && st.students.length < C.rosterCap(); i++) st.students.push(student(U.pick([9, 9, 9, 10]), 10, 32 + Math.floor(st.team.rep / 5)));
    // FLL teams that have run a full season send kids up: freshmen who already know their way around a robot.
    const fllGrads = (st.fll || []).filter((t) => t.since < st.season && G.rand() < 0.6).length;
    for (let i = 0; i < fllGrads && st.students.length < C.rosterCap(); i++) st.students.push(student(9, 25, 45));
    if (fllGrads) C.news(fllGrads + ' FLL graduate' + (fllGrads === 1 ? ' joins' : 's join') + ' the team as freshm' + (fllGrads === 1 ? 'an' : 'en') + '.');
    if (st.bteam) {
      // The B team sends its best students up, already trained.
      let up = 0;
      for (let i = 0; i < D.BTEAM.promote && st.students.length < C.rosterCap(); i++) { st.students.push(student(10, 28 + 2 * C.tier(), 48 + 2 * C.tier())); up++; }
      if (up) C.news('The B team sends up ' + up + ' student' + (up === 1 ? '' : 's') + ' who already know their way around an FTC robot.');
      C.pay(D.BTEAM.renew); C.news('B team registration renewed: ' + U.money(D.BTEAM.renew) + '.');
    }
    if ((st.fll || []).length) { C.pay(D.FLL.renew * st.fll.length); C.news('FLL registration renewed for ' + st.fll.length + ' team' + (st.fll.length === 1 ? '' : 's') + ': ' + U.money(D.FLL.renew * st.fll.length) + '.'); }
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
    const salvaged = [];
    Object.keys(st.robot.used || {}).forEach((id) => { const n = Math.floor(st.robot.used[id] * D.SALVAGE); if (n) { st.inventory[id] = (st.inventory[id] || 0) + n; salvaged.push(n + ' ' + D.part(id).name); } });
    st.season++; st.year++; st.phase = 'play'; st.kickoff = false; st.review = null;
    st.flags = {}; st.alloc = {}; st.overtime = false; st.light = false; st.pitched = false;
    st.awards = { portfolio: 0, outreach: Math.round(st.awards.outreach * 0.3) };
    st.lastRobot = { game: st.game, perf: C.playerPerf() };
    st.practice = Math.round(st.practice * 0.35);
    st.robot = freshRobot();
    G.World.newSeason(st.world);
    if (!st.program) st.program = { tier: 0 };
    programSeason(st);
    alumniSeason(st);
    setupSeason(st);
    if (forgotten.length) {
      C.news('The seniors took some know-how with them: ' + forgotten.join(', ') + '.');
      C.mail('Team captain', 'Know-how lost at graduation', 'With last year\'s seniors gone, the team has slipped in: ' + forgotten.join(', ') + '. Relearning a lost level starts half done. Mentors and a strong engineering portfolio help keep know-how through graduation.');
    } else if (r.graduating.length && D.SKILLS.some((k) => C.has(k.id))) C.news('The seniors graduated, but the team held on to all of its know-how.');
    if (salvaged.length) C.news('Stripped last year\'s robot for parts: ' + salvaged.join(', ') + '.');
    if (mentorBill) C.news('Mentor expenses for the new season: ' + U.money(mentorBill) + '.');
    C.news('Season ' + st.season + ' begins. ' + recruits + ' new students join' + (r.graduating.length ? ', ' + r.graduating.length + ' graduated' : '') +
      '. ' + renewed + ' sponsor' + (renewed === 1 ? '' : 's') + ' renewed' + (lost ? ', ' + lost + ' left' : '') + '.');
  };
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
