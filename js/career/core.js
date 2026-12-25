/* FTC Manager — career: team state, a new career and the start of each season */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data;
  const C = (G.Career = {});
  /* Helpers shared between the career files but not meant for the UI. */
  const _ = (C._ = {});

  /* ---------- People and the robot from scratch ---------- */
  const SKILLS = ['mech', 'soft', 'drive', 'biz'];
  let uid = 0;
  /** A unique id for a new student or mentor. */
  _.newId = (prefix) => prefix + Date.now().toString(36) + uid++;
  const personName = () => U.pick(D.FIRST) + ' ' + U.pick(D.LAST);
  function student(grade, lo, hi) {
    const s = { id: _.newId('s'), name: personName(), grade };
    SKILLS.forEach((k) => { s[k] = U.rint(lo, hi); });
    return s;
  }
  function freshRobot() {
    const subs = {};
    D.SUBS.forEach((s) => { subs[s.id] = { concept: s.concepts[1].id, level: 0, progress: 0, active: false }; });
    return { subs, rel: 70, used: {}, wear: {} };
  }

  /* ---------- Home region and the season's calendar ---------- */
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

  /* ---------- Sponsors and mentors on offer ---------- */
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
      return { id: _.newId('m'), name: personName(), bg: U.pick(D.MENTOR_BG), area, skill, minRep: Math.max(0, skill * 13 - 14 +
            U.rint(-4, 4)), cost: 100 + skill * 110 + U.rint(-3, 3) * 10 };
    });
  }
  /** The mentor market opens twice a year, in May and at kickoff in September:
      everyone the team did not bring on moves on and a new group volunteers. */
  function openMentorMarket(st, announce) {
    st.mentorPool = makeMentors();
    _.alumMentor(st, announce);
    if (announce) C.news('Mentor market: ' + st.mentorPool.length + ' new volunteers are available under Team → Mentors until ' + (st.kickoff ? 'May' : 'kickoff') + '.');
  }
  C.nextMentorMarket = () => (G.state.kickoff ? 'May, at the start of next season' : 'Kickoff in September');

  /* ---------- A new season ---------- */
  function pickGame(st) {
    if (st.order[st.season - 1]) return st.order[st.season - 1];
    return U.pick(D.GAMES.filter((g) => g.id !== st.game)).id;
  }
  /** Everything that is rebuilt at the start of each season. */
  function setupSeason(st) {
    st.game = pickGame(st);
    st.calendar = calendar(st.format);
    st.goal = goalIndex(st.team.rep);
    st.offers = _.alumOffer(st, makeOffers(st));
    _.contestOffer(st);
    openMentorMarket(st, st.season > 1);
    st.vendor = U.shuffle(D.VENDOR).slice(0, 3).map((x) => x.id);
    st.perks = {};
    st.league = st.format === 'league' ? { ids: _.withRivals(U.shuffle(st.world.teams).slice(0, 15)).map((t) => t.id), stats: null } : null;
    st.period = 'pre'; st.month = 0; st.week = 0; st.hoursMod = 0;
    st.stock = Object.assign({}, D.STOCK_MAX);
    st.fieldKit = null;
    st.offseason = C.offList().map((o) => ({ id: o.id, entered: false, done: false, summary: null }));
    st.offBot = { stage: 0, progress: 0, active: false };
    st.summer = {}; st.summerWork = {}; st.scoutBook = {}; st.scoutLog = {};
    // A team with no robot of its own practises on an older game.
    if (!st.lastRobot) st.offGame = st.offGame || U.pick(D.SIM).id;
    C.autoDriveTeam();
    const goal = D.GOALS[st.goal];
    C.mail('School board', 'Season goal', 'This year the board expects the team to: ' + goal.text.charAt(0).toLowerCase() + goal.text.slice(1) +
      '. Meeting it earns a ' + U.money(goal.grant) + ' grant.');
  }
  C.inPre = () => G.state.period === 'pre';
  /** The rival difficulty this career was started on. */
  C.ai = () => D.AI[G.state.ai] || D.AI.standard;
  C.dateLabel = () => (C.inPre() ? D.MONTHS[G.state.month] : 'Week ' + G.state.week);
  C.turn = () => (C.inPre() ? 'month' : 'week');
  C.yearLabel = (y) => y + '-' + String((y + 1) % 100).padStart(2, '0');
  C.perk = (subId, kind) => D.VENDOR.reduce((a, x) => a + (G.state.perks[x.id] && x.sub === subId && x.kind === kind ? x.value : 0), 0);
  const goalIndex = (rep) => (rep < 28 ? 0 : rep < 50 ? 1 : rep < 72 ? 2 : rep < 88 ? 3 : 4);

  /* ---------- News, money and reputation ---------- */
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

  /* ---------- A new career ---------- */
  C.newGame = function (opts) {
    // A real team's profile (js/realteam.js) overrides the starting situation it is based on.
    const diff = Object.assign({}, D.DIFFICULTY[opts.difficulty] || D.DIFFICULTY.normal, opts.profile || null);
    const region = D.homeRegion(opts.region) || null;
    const st = (G.state = {
      region: region ? region.id : null,
      v: 4, seed: (opts.seed || Date.now()) >>> 0, difficulty: opts.difficulty, ai: D.AI[opts.ai] ? opts.ai : 'standard',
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
    [9, 9, 10, 10, 10, 11, 11, 12, 9, 10, 11, 12].slice(0, diff.roster).forEach((g) => st.students.push(student(g, 14 + (g - 9) * 5 + diff.skill, 34 +
          (g - 9) * 7 + diff.skill)));
    (diff.facilities || []).forEach((f) => { st.facilities[f] = true; });
    st.research = { current: null, progress: {}, done: {} };
    // An established program has last year's robot to take to offseason events.
    st.lastRobot = diff.veteran ? { game: U.pick(D.SIM).id, perf: { speed: 72, intake: 70, scorer: 70, endgame: 66, auto: 64, rel: 86 } } : null;
    (diff.skills || []).forEach((id) => { st.research.done[id] = 1; });
    D.PARTS.forEach((p) => { st.inventory[p.id] = (D.STARTER_PARTS[p.id] || 0) * (diff.parts || 1); });
    st.world = G.World.create(st.team.number, (region ? region.strength : 0) + C.ai().strength);
    if (st.mode === 'single') {
      const g = D.game(opts.game) || D.GAMES[0];
      st.order = [g.id];
      st.year = g.year || 2026;
    } else st.order = D.REAL.map((g) => g.id);
    _.meet();
    _.pickRivals();
    setupSeason(st);
    if (opts.profile) {
      st.real = { desc: opts.profile.desc, level: opts.profile.level };
      C.news('Team ' + st.team.number + ' ' + st.team.name + ' starts its career from its real history. ' + opts.profile.desc + ' Kickoff is in September.');
    } else C.news('Team ' + st.team.number + ' ' + st.team.name + ' is founded. Kickoff is in September.');
    return st;
  };

  /** Bring a career saved by an earlier version up to date with what has been added since. */
  C.upgradeSave = function () { if (!G.state) return; _.meet(); _.pickRivals(); };

  /* Shared with the other career files. */
  Object.assign(_, { SKILLS, freshRobot, openMentorMarket, personName, setupSeason, student });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
