/* FTC Manager — match engine.
   One engine drives live matches, quick sims and rival-only matches.
   2 v 2, 30 s autonomous + 2:00 driver-controlled, endgame in the last 30 s. */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data;
  const M = (G.Match = {});
  const DT = 0.5;
  const T = D.MATCH;
  M.DT = DT;

  /** Blue's copy of a red field position: rotated 180 degrees, or mirrored top-to-bottom ('y') or left-to-right ('x') on fields laid out that way. */
  const pos = (M.pos = (side, p, L) => (!side ? [p[0], p[1]] : L.mirror === 'y' ? [p[0], 1 - p[1]] : L.mirror === 'x' ? [1 - p[0], p[1]] : [1 - p[0], 1 - p[1]]));
  const dist = (r, x, y) => Math.hypot(r.x - x, r.y - y);

  function log(m, side, text) { m.log.push({ t: m.t, side, text }); }
  function add(m, r, cat, pts) { m.score[r.side][cat] += pts; r.pts += pts; r.by[cat] = (r.by[cat] || 0) + pts; }

  function bestTier(g, r) {
    let tier = 0;
    g.end.forEach((e, i) => { if (r.perf.endgame >= e.req) tier = i; });
    if (r.plan.end === 'park') tier = 0;
    return tier;
  }

  /** alliances: arrays of two entries { id, num, name, perf, plan?, isPlayer? } */
  M.create = function (game, red, blue, seed) {
    const rng = G.Rng(seed);
    const m = { game: game.id, t: 0, done: false, robots: [], count: [0, 0], log: [], rng, teleStarted: false,
      score: [{ auto: 0, tele: 0, end: 0, pen: 0 }, { auto: 0, tele: 0, end: 0, pen: 0 }] };
    [red, blue].forEach((al, side) => al.forEach((e, idx) => {
      const p = pos(side, game.layout.start[idx], game.layout);
      const plan = Object.assign({ auto: 'std', focus: 'high', end: 'normal', pace: 'normal', role: 'score' }, e.plan || {});
      const k = plan.auto === 'bold' ? 1.6 : plan.auto === 'safe' ? 0.5 : 1;
      const r = { side, idx, id: e.id, num: e.num, name: e.name, isPlayer: !!e.isPlayer, perf: e.perf, plan,
        x: p[0], y: p[1], px: p[0], py: p[1], tx: p[0], ty: p[1], state: 'idle', timer: 0, goal: null,
        carrying: true, disabled: 0, dead: !!e.noShow, noShow: !!e.noShow, pts: 0, by: {}, scored: 0, endTier: -1, endDone: false, moved: false, endNow: false,
        autoBroken: rng() < U.clamp((0.5 - e.perf.auto * 0.005) * k, 0.02, 0.8),
        autoLeft: Math.max(0, Math.floor(e.perf.auto / 28) + (plan.auto === 'bold' ? 1 : plan.auto === 'safe' ? -1 : 0)) };
      const tier = bestTier(game, r);
      const v = (0.1 + 0.26 * r.perf.speed / 100) * (0.8 + 0.4 * r.perf.driver / 100);
      r.endTime = tier > 0 ? 11 - 8 * r.perf.endgame / 100 : 1;
      const margin = plan.end === 'early' ? 9 : plan.end === 'late' ? 1 : 4;
      r.endAt = Math.max(T.endgame, T.total - (0.5 / v + r.endTime + margin));
      m.robots.push(r);
      if (r.noShow) log(m, side, r.num + ' did not get through inspection in time and sits this match out');
    }));
    return m;
  };

  function go(r, p, state) {
    const off = r.idx ? 0.035 : -0.035;
    r.tx = p[0]; r.ty = U.clamp(p[1] + off, 0.04, 0.96); r.state = state;
  }

  /** The opponent a defender shadows: the one it was told to, or the best scorer still moving. */
  function defTarget(m, r) {
    const opp = m.robots.filter((x) => x.side !== r.side && !x.dead && x.state !== 'done');
    // Stick with one target once picked, so the defender isn't zig-zagging between two robots.
    const t = opp.find((x) => x.id === r.plan.target) || opp.find((x) => x.id === r.defId) ||
      opp.sort((a, b) => (b.perf.scorer + b.perf.speed + b.perf.intake) - (a.perf.scorer + a.perf.speed + a.perf.intake))[0] || null;
    r.defId = t ? t.id : null;
    return t;
  }
  /** The alliance partner a feeder hands game pieces to. */
  const feedPartner = (m, r) => m.robots.find((x) => x.side === r.side && x !== r && !x.dead && x.state !== 'done' && x.plan.role !== 'feed' &&
      x.state !== 'toEnd' && x.state !== 'ending') || null;

  function decide(m, g, r, auto) {
    const rng = m.rng;
    if (!auto && !r.endDone && m.t >= T.endgame && (r.endNow || m.t >= r.endAt)) {
      r.tryTier = bestTier(g, r);
      return go(r, pos(r.side, g.layout.end, g.layout), 'toEnd');
    }
    // Defense: in teleop, shadow an opponent and get in its way instead of scoring.
    if (!auto && r.plan.role === 'defend' && defTarget(m, r)) {
      if (!r.defLogged) { r.defLogged = true; const t = defTarget(m, r); log(m, r.side, r.num + ' plays defense on ' + t.num); }
      r.state = 'defend'; return;
    }
    // Feeding: carry pieces to the partner, who then skips its own trip to collect.
    if (!auto && r.carrying && r.plan.role === 'feed') {
      const p = feedPartner(m, r);
      if (p && !p.carrying) { r.state = 'toPartner'; r.tx = p.x; r.ty = p.y; return; }
    }
    if (r.carrying) {
      const canHigh = r.perf.scorer >= g.high.req;
      const f = r.plan.focus;
      r.goal = canHigh && (f === 'high' || (f === 'mix' && rng() < 0.5)) ? 'high' : 'low';
      return go(r, pos(r.side, g.layout[r.goal], g.layout), 'toGoal');
    }
    if (auto) {
      if (r.autoLeft <= 0) { r.state = 'wait'; return; }
      r.autoLeft--;
    }
    const zones = g.layout.collect.map((z) => pos(r.side, z, g.layout)).sort((a, b) => dist(r, a[0], a[1]) - dist(r, b[0], b[1]));
    go(r, zones[rng() < 0.7 ? 0 : 1], 'toCollect');
  }

  function resolve(m, g, r, auto) {
    const rng = m.rng, pf = r.perf;
    if (r.state === 'collecting') {
      if (rng() < 0.72 + 0.27 * pf.intake / 100) {
        // A feeder in a game made for it gathers a second piece before the handoff.
        if (!auto && r.plan.role === 'feed' && (g.feed || 1) >= 1.2 && !r.load) { r.load = 1; r.timer = (3.6 - 2.8 * pf.intake / 100) * g.collectTime * 0.6; return; }
        r.carrying = true; r.state = 'idle';
      }
      else r.timer = 0.8; // fumbled, grab again
    } else if (r.state === 'scoring') {
      const high = r.goal === 'high', goal = g[r.goal];
      let p = high
        ? 0.55 + 0.4 * (pf.scorer - g.high.req) / (100 - g.high.req) + (pf.driver - 50) / 500
        : 0.82 + pf.scorer / 600 + (pf.driver - 50) / 500;
      if (auto) p *= 0.5 + 0.5 * pf.auto / 100;
      if (r.plan.pace === 'push') p -= 0.05;
      // A defender in the way knocks shots and placements off line.
      if (r.blocked) p *= 1 - 0.5 * r.blocked;
      r.carrying = false; r.state = 'idle';
      // Pieces handed over by a feeder are lined up: score the next one straight away.
      if (r.extra > 0) { r.extra--; r.carrying = true; }
      if (rng() < U.clamp(p, 0.25, 0.985)) {
        add(m, r, auto ? 'auto' : 'tele', auto ? M.autoPts(g, goal) : goal.pts);
        r.scored++;
        if (g.set && ++m.count[r.side] % g.set.size === 0) {
          add(m, r, auto ? 'auto' : 'tele', g.set.bonus);
          log(m, r.side, (r.side ? 'Blue' : 'Red') + ' completes a ' + g.set.name + ' (+' + g.set.bonus + ')');
        }
      }
    } else if (r.state === 'ending') {
      const tier = r.tryTier, e = g.end[tier];
      r.endDone = true; r.state = 'done';
      if (tier === 0 || rng() < U.clamp(0.6 + 0.38 * (pf.endgame - e.req) / 30, 0.5, 0.97)) {
        r.endTier = tier; add(m, r, 'end', e.pts);
        log(m, r.side, r.num + ': ' + e.name + ' (+' + e.pts + ')');
      } else {
        r.endTier = 0; add(m, r, 'end', g.end[0].pts);
        log(m, r.side, r.num + ' fails "' + e.name + '" and settles for a park');
      }
    }
  }

  function stepRobot(m, g, r, auto) {
    const rng = m.rng, pf = r.perf;
    r.px = r.x; r.py = r.y;
    const slow = r.blocked || 0; // how hard a defender is on this robot right now (0..~0.8)
    if (r.dead) return;
    if (r.disabled > 0) {
      r.disabled -= DT;
      if (r.disabled <= 0) log(m, r.side, r.num + ' is moving again');
      return;
    }
    const pace = r.plan.pace;
    const speedUp = pace === 'push' ? 1.12 : pace === 'safe' ? 0.93 : 1;
    const risk = pace === 'push' ? 1.9 : pace === 'safe' ? 0.5 : 1;
    if (r.state !== 'done' && rng() < (DT / T.total) * ((100 - pf.rel) / 100) * 1.4 * risk) {
      if (rng() < 0.12) { r.dead = true; log(m, r.side, r.num + ' has lost connection and is out for the match!'); }
      else { r.disabled = 4 + rng() * 14; log(m, r.side, r.num + U.pick([' has a jammed mechanism', ' browns out', ' throws a chain', ' loses a servo horn'], rng)); }
      return;
    }
    // Fouls: drivers who push or lack practice commit more, and a worn robot sheds parts on the field.
    // Defending means contact: pinning and protected-zone fouls come with it.
    const contact = r.state === 'defend' && r.blocking ? 0.45 * (1.3 - pf.driver / 100) : 0;
    if (!auto && r.state !== 'done' && rng() < (DT / T.total) * (0.32 - 0.27 * pf.driver / 100 + 0.1 * (pf.wear || 0) / 100 + contact) * risk * (pf.fouls || 1)) {
      const major = rng() < (pace === 'push' ? 0.25 : 0.1), pts = major ? T.major : T.penalty;
      m.score[1 - r.side].pen += pts;
      log(m, r.side, (major ? 'Major penalty on ' : 'Penalty on ') + r.num +
          (major ? U.pick([' for contact in the protected zone', ' for pinning', ' for a game element outside the field'], rng) : '') + ' (+' + pts +
          ' to ' + (r.side ? 'Red' : 'Blue') + ')');
    }
    if (r.state === 'done' || (auto && (r.autoBroken || r.state === 'wait'))) return;

    const af = auto ? 0.35 + 0.65 * pf.auto / 100 : 1;
    const v = (0.1 + 0.26 * pf.speed / 100) * (auto ? af : 0.8 + 0.4 * pf.driver / 100) * speedUp * (1 - 0.5 * slow);
    const tf = (auto ? 1 / af : 1) / speedUp;
    if (r.state === 'idle') { decide(m, g, r, auto); if (r.state === 'wait') return; }

    if (r.state === 'defend') {
      // Time to head for the endgame, or the plan changed: go back to normal play.
      if (r.plan.role !== 'defend' || (!r.endDone && m.t >= T.endgame && (r.endNow || m.t >= r.endAt))) { r.state = 'idle'; r.blocking = null; return; }
      const t = defTarget(m, r);
      if (!t) { r.state = 'idle'; return; }
      // Zone defense: wait where the target is headed (its goal or pickup), so every trip runs into you.
      const gx = t.state === 'toGoal' || t.state === 'scoring' || t.state === 'toCollect' || t.state === 'collecting' ? t.tx : t.x;
      const gy = t.state === 'toGoal' || t.state === 'scoring' || t.state === 'toCollect' || t.state === 'collecting' ? t.ty : t.y;
      const d = dist(r, gx, gy), stepLen = v * DT;
      r.blocking = dist(r, t.x, t.y) < 0.16 ? t.id : null;
      if (d > 0.05) { const k = Math.min(1, stepLen / d); r.x += (gx - r.x) * k; r.y += (gy - r.y) * k; }
      return;
    }
    if (r.state === 'toPartner') {
      const p = feedPartner(m, r);
      if (!p || p.carrying) { decideScore(m, g, r); return; }
      r.tx = p.x; r.ty = p.y;
      const d = dist(r, p.x, p.y), stepLen = v * DT;
      if (d <= Math.max(stepLen, 0.07)) {
        r.carrying = false; r.state = 'handing'; r.timer = 0.8 / (g.feed || 1);
        p.carrying = true; p.extra = (p.extra || 0) + (r.load || 0); r.load = 0;
        if (p.state === 'toCollect' || p.state === 'collecting') p.state = 'idle';
        r.fed = (r.fed || 0) + 1;
        if (r.fed === 1 || r.fed % 4 === 0) log(m, r.side, r.num + ' feeds ' + p.num + ' (' + r.fed + ' so far)');
      } else { r.x += (p.x - r.x) / d * stepLen; r.y += (p.y - r.y) / d * stepLen; }
      return;
    }

    if (r.state === 'toCollect' || r.state === 'toGoal' || r.state === 'toEnd') {
      const d = dist(r, r.tx, r.ty), stepLen = v * DT;
      if (auto) r.moved = true;
      if (d <= stepLen) {
        r.x = r.tx; r.y = r.ty;
        const jitter = 0.85 + 0.3 * rng();
        if (r.state === 'toCollect') { r.state = 'collecting'; r.timer = (3.6 - 2.8 * pf.intake / 100) * g.collectTime * jitter * tf; }
        else if (r.state === 'toGoal') { r.state = 'scoring';
            r.timer = (r.goal === 'high' ? 4.2 - 3 * pf.scorer / 100 : 2.2 - 1.2 * pf.scorer / 100) * g.scoreTime * jitter * tf; }
        else { r.state = 'ending'; r.timer = r.tryTier > 0 ? r.endTime * jitter / speedUp : 1; }
      } else { r.x += (r.tx - r.x) / d * stepLen; r.y += (r.ty - r.y) / d * stepLen; }
    } else if (r.state === 'handing') {
      r.timer -= DT;
      if (r.timer <= 0) r.state = 'idle';
    } else {
      r.timer -= DT * (1 - 0.7 * slow);
      if (r.timer <= 0) resolve(m, g, r, auto);
    }
  }
  /** A feeder whose partner is already loaded scores the piece itself. */
  function decideScore(m, g, r) {
    const canHigh = r.perf.scorer >= g.high.req;
    r.goal = canHigh && r.plan.focus === 'high' ? 'high' : 'low';
    go(r, pos(r.side, g.layout[r.goal], g.layout), 'toGoal');
  }
  /** How hard each robot is being defended this tick: a defender close by slows it down,
      more if the defender is quick and well driven, less if its own drivers are good. */
  function applyDefense(m, g) {
    m.robots.forEach((x) => { x.blocked = 0; });
    m.robots.forEach((d) => {
      if (d.state !== 'defend' || !d.blocking || d.dead || d.disabled > 0) return;
      const t = m.robots.find((x) => x.id === d.blocking);
      if (!t || t.dead) return;
      const k = g.defense || 1, s = k * k * (0.5 + 0.4 * (d.perf.speed + d.perf.driver) / 200) * (1 - 0.3 * t.perf.driver / 100);
      t.blocked = Math.min(0.95, t.blocked + s);
    });
  }

  M.step = function (m) {
    if (m.done) return;
    const g = D.game(m.game);
    m.t += DT;
    const auto = m.t <= T.auto;
    if (!auto && !m.teleStarted) {
      m.teleStarted = true;
      m.robots.forEach((r) => {
        if (r.moved && !r.dead) {
          add(m, r, 'auto', g.autoLeave);
          const ab = g.autoBonus;
          if (ab && r.perf.auto >= ab.req && m.rng() < 0.6 + 0.35 * (r.perf.auto - ab.req) / (100 - ab.req)) {
            add(m, r, 'auto', ab.pts);
            log(m, r.side, r.num + ': ' + ab.name + ' (+' + ab.pts + ')');
          }
        }
        if (r.state === 'wait') r.state = 'idle';
      });
      log(m, -1, 'Autonomous ends: Red ' + m.score[0].auto + ' - ' + m.score[1].auto + ' Blue');
    }
    if (m.t === T.endgame) log(m, -1, 'Endgame! 30 seconds left');
    if (!auto) applyDefense(m, g);
    m.robots.forEach((r) => stepRobot(m, g, r, auto));
    if (m.t >= T.total) {
      m.robots.forEach((r) => {
        if (r.state === 'ending' && !r.dead) { r.endTier = 0; add(m, r, 'end', g.end[0].pts); r.state = 'done'; }
      });
      m.done = true;
      const [a, b] = M.totals(m);
      log(m, -1, 'Final: Red ' + a + ' - ' + b + ' Blue');
    }
  };

  /** Points for a goal during autonomous: explicit value, or the game's multiplier. */
  M.autoPts = (g, goal) => (goal.auto != null ? goal.auto : Math.round(goal.pts * g.autoMult));
  M.total = (s) => s.auto + s.tele + s.end + s.pen;
  M.totals = (m) => [M.total(m.score[0]), M.total(m.score[1])];
  M.run = function (m) { while (!m.done) M.step(m); return M.result(m); };
  M.result = function (m) {
    const [r, b] = M.totals(m);
    const contrib = {}, roles = {}, parts = {};
    m.robots.forEach((x) => { contrib[x.id] = x.pts; roles[x.id] = x.plan.role || 'score';
      parts[x.id] = { auto: x.by.auto || 0, end: x.by.end || 0, down: x.dead }; });
    return { r, b, winner: r > b ? 0 : b > r ? 1 : -1, score: m.score, contrib, roles, parts };
  };
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
