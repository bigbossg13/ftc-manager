/* FTC Manager — career: the robot: stats, parts, upgrades, wear and the other robots */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- Robot stats ---------- */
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
    return s.level === 0 ? 12 : Math.min(100, c.base + c.per * s.level + C.perk(subId, 'stat') + C.skillStat(subId) + (s.polish || 0));
  };
  C.setConcept = function (subId, conceptId) {
    const s = G.state.robot.subs[subId];
    if (s.concept === conceptId || C.conceptLocked(conceptId)) return;
    s.concept = conceptId; s.active = false; s.progress = 0;
    s.level = Math.min(Math.floor(s.level / 2), C.concept(subId).max);
    C.sanitizeAlloc();
  };
  C.playerPerf = function () {
    const st = G.state;
    // Offseason events are played with the offseason robot and this year's drive team.
    const pit = st.event ? C.pitBonus() + C.prepFx('rel') : 0;
    const hotel = st.event && st.event.type === 'worlds' ? C.hotelFx().driver : 0;
    if (st.event && st.event.type === 'offseason') { const b = C.offRobotPerf();
        return Object.assign({}, b, { rel: Math.min(99, b.rel + pit), auto: Math.min(100, b.auto + C.prepFx('auto')), driver: Math.min(100, C.driverSkill() + C.prepFx('driver')), fouls: C.foulRate() }); }
    const w = (id) => Math.max(12, C.stat(id) - C.wearStatLoss(id));
    return { speed: w('drive'), intake: w('intake'), scorer: w('scorer'), endgame: w('endgame'),
      auto: Math.min(100, w('software') + C.prepFx('auto')), wear: C.avgWear(), rel: U.clamp(Math.round(G.state.robot.rel + pit +
          (st.event ? 3 * C.power('wiring') : 0) - C.wearRelLoss()), 20, 99), driver: U.clamp(C.driverSkill() + hotel + C.prepFx('driver'), 5, 100), fouls: C.foulRate() };
  };

  /* ---------- Parts and the shop ---------- */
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
    D.SUBS.forEach((s) => { const r = st.robot.subs[s.id];
        if (!r.active && r.level < C.concept(s.id).max) { const need = C.recipe(s.id); Object.keys(need).forEach((id) => { out[id] = (out[id] || 0) + need[id]; }); } });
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
    if (gone.length) C.news('Sold out at the shop this week: ' + gone.map((id) => D.part(id).name).join(', ') + '. Shelves refill next week; ' +
        D.ALT_VENDOR.name + ' has stock at +' + Math.round(D.ALT_VENDOR.markup * 100) + '%.');
  }
  C.buyPart = function (id, qty) {
    const st = G.state, cost = C.partCost(id, qty);
    if (qty <= 0 || st.team.money < cost) return false;
    C.pay(cost); st.inventory[id] = (st.inventory[id] || 0) + qty; st.stock[id] = Math.max(0, C.stock(id) - qty);
    return true;
  };

  /* ---------- Upgrade projects ---------- */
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
    return Math.max(1, Math.round(C.baseHours(subId) * effort * (1 - 0.04 * know) * (1 - C.perk(subId, 'work')) * (1 - skill) * (1 - ((G.state.summerWork ||
                {})[subId] || 0)) * (G.state.openAlliance ? 1 - D.OPEN_ALLIANCE.work : 1)) + (s.slip || 0));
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
    return D.SLIP.chance * (D.EFFORT[s.effort] || D.EFFORT.std).slip * (1 - exp) * Math.max(0.5, 1 - C.traitTotal('slip'));
  };
  function maybeSlip(subId) {
    const st = G.state, s = st.robot.subs[subId];
    if (G.rand() >= C.slipChance(subId)) return;
    const add = Math.max(2, Math.round(C.baseHours(subId) * (D.SLIP.min + G.rand() * (D.SLIP.max - D.SLIP.min))));
    s.slip = (s.slip || 0) + add; st.flags.slipped = true;
    const why = U.pick(D.SLIP_TEXT[subId] || ['The build ran into trouble']);
    C.news('Setback on the ' + D.sub(subId).name.toLowerCase() + ': ' + why.charAt(0).toLowerCase() + why.slice(1) + '. +' + add + ' h of rework.');
  }

  /* ---------- Starter bot ---------- */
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

  /* ---------- Practice robot ---------- */
  C.pbot = () => { const st = G.state; if (!st.pbot ||
        st.pbot.season !== st.season) st.pbot = { season: st.season, active: false, built: false, progress: 0 }; return st.pbot; };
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

  /* Shared with the other career files. */
  Object.assign(_, { builtSubs, maintain, maybeSlip, restock });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
