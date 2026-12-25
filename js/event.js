/* FTC Manager — events: schedule, rankings, alliance selection, playoffs, awards */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data;
  const E = (G.Event = {});
  const SLOTS = { qual: 6, league: 5, regional: 5, worlds: 0, offseason: 0 };
  const ROUNDS = { qual: 5, meet: 5, league: 5, regional: 6, worlds: 6, offseason: 4 };
  /** Playoff alliances by playoff-eligible teams (game manual, Table 13-2). */
  E.allianceCount = (n) => (n <= 10 ? 2 : n <= 20 ? 4 : n <= 40 ? 6 : 8);
  /* Double-elimination brackets from the game manual (Tables 13-4 to 13-6).
     Each match: [red, blue, round, upper/lower, place of the loser if it is knocked out].
     'A3' is alliance 3, 'W2' the winner of match 2, 'L2' its loser. The two alliances
     left afterwards meet in the finals, played until one of them has lost twice
     (with 2 alliances the whole playoff is that final: best of three). */
  const BRACKETS = {
    2: [],
    4: [['A1', 'A4', 1, 'U'], ['A2', 'A3', 1, 'U'], ['L1', 'L2', 2, 'L', '4th place'], ['W1', 'W2', 2, 'U'], ['L4', 'W3', 3, 'L', '3rd place']],
    6: [['A4', 'A5', 1, 'U'], ['A3', 'A6', 1, 'U'], ['A1', 'W1', 2, 'U'], ['A2', 'W2', 2, 'U'], ['L3', 'L2', 3, 'L', 'Tied 5th'], ['L4', 'L1', 3, 'L', 'Tied 5th'],
      ['W3', 'W4', 4, 'U'], ['W6', 'W5', 4, 'L', '4th place'], ['L7', 'W8', 5, 'L', '3rd place']],
    8: [['A1', 'A8', 1, 'U'], ['A4', 'A5', 1, 'U'], ['A2', 'A7', 1, 'U'], ['A3', 'A6', 1, 'U'], ['L1', 'L2', 2, 'L', 'Tied 7th'], ['L3', 'L4', 2, 'L', 'Tied 7th'],
      ['W1', 'W2', 2, 'U'], ['W3', 'W4', 2, 'U'], ['L7', 'W6', 3, 'L', 'Tied 5th'], ['L8', 'W5', 3, 'L', 'Tied 5th'], ['W7', 'W8', 4, 'U'], ['W10', 'W9', 4, 'L', '4th place'],
      ['L11', 'W12', 5, 'L', '3rd place']],
  };

  /** entries: [{ id, num, name, perf?, port, out, isPlayer? }], count divisible by 4 */
  E.create = function (type, name, entries, carried) {
    const ev = { type, name, teams: entries, stage: 'quals', mi: 0, schedule: [], stats: {}, feed: [],
      sel: null, alliances: null, bracket: null, awards: null, advancing: [], summary: null, playerPick: null,
      scoutSeed: Math.floor(G.rand() * 1e9), scouts: null, crewLocked: false };
    // League play: standings carry over from earlier meets.
    entries.forEach((t) => { ev.stats[t.id] = Object.assign({ w: 0, l: 0, t: 0, rp: 0, pf: 0, n: 0, contrib: 0 }, carried && carried[t.id]); });
    ev.before = Object.assign({}, ev.stats.P);
    const ids = entries.map((t) => t.id);
    let n = 1;
    // Premier Events are offseason events with full-size fields, so they play a full schedule.
    const rounds = type === 'offseason' && entries.length > 16 ? ROUNDS.regional : ROUNDS[type];
    for (let r = 0; r < rounds; r++) {
      const s = U.shuffle(ids);
      for (let i = 0; i < s.length; i += 4) ev.schedule.push({ kind: 'qual', label: 'Qualification ' +
            n++, red: [s[i], s[i + 1]], blue: [s[i + 2], s[i + 3]], res: null });
    }
    return ev;
  };

  /** The other divisions of a multi-division event (Worlds); [] elsewhere. Older saves kept a single one in ev.other. */
  E.others = (ev) => ev.others || (ev.other ? [ev.other] : []);
  /** A team at this event; at Worlds, possibly one from another division. */
  E.team = function (ev, id) {
    const t = ev.teams.find((x) => x.id === id);
    if (t) return t;
    for (const o of E.others(ev)) { const u = o.teams.find((x) => x.id === id); if (u) return u; }
    return undefined;
  };
  E.hasPlayer = (m) => m.red.concat(m.blue).includes('P');
  /** A team's record at this event (for another division's teams at Worlds, their division's record). */
  E.stats = (ev, id) => ev.stats[id] || (E.others(ev).find((o) => o.stats[id]) || { stats: {} }).stats[id] || { w: 0, l: 0, t: 0, rp: 0, pf: 0, n: 0, contrib: 0 };
  E.avg = (ev, id) => { const s = E.stats(ev, id); return s.n ? s.contrib / s.n : 0; };

  /** A robot's numbers for one match. Alliance partners who know each other drive better together. */
  function teamPerf(t, m) {
    const p = t.isPlayer ? G.Career.playerPerf() : t.perf;
    if (!m || !E.hasPlayer(m)) return p;
    const mates = (m.red.includes('P') ? m.red : m.blue).filter((id) => id !== 'P');
    const bond = t.isPlayer ? Math.max.apply(null, mates.map(G.Career.bond)) : mates.includes(t.id) ? G.Career.bond(t.id) : 0;
    return bond ? Object.assign({}, p, { driver: Math.min(100, p.driver + bond * (t.isPlayer ? D.BOND.player : D.BOND.partner)) }) : p;
  }
  function entry(ev, id, plan, m) {
    const t = E.team(ev, id);
    // A robot that failed inspection sits out its first qualification matches.
    const noShow = t.isPlayer && m && m.kind === 'qual' && ev.noShow > 0;
    return { id, num: t.num, name: t.name, isPlayer: !!t.isPlayer, perf: teamPerf(t, m), plan: t.isPlayer ? plan : null, noShow };
  }

  /** How far into the season the field has worked out this game's best strategy (0 to 1).
      Offseason events replay an older game, and by Worlds everyone knows. */
  E.metaRead = function (ev) {
    if (!ev || ev.type === 'offseason' || ev.type === 'worlds') return 1;
    return U.clamp(((G.state && G.state.week) || 0) / 14 * G.Career.ai().read, 0, 1);
  };
  const power = (p) => (p.speed + p.intake + p.scorer) / 3;
  /** The captain of an alliance is the first team in it. */
  E.playerCaptain = (m) => m.kind === 'playoff' && (m.red[0] === 'P' || m.blue[0] === 'P');
  /** Plans for one alliance's robots. AI teams pick up the game's winning strategy as the
      season goes on: the weaker robot of an alliance switches to it, in playoffs first.
      In the playoffs a player who captains an alliance gives its partner orders. */
  function alliancePlans(ev, m, al, game) {
    const read = E.metaRead(ev), playoff = m.kind === 'playoff', st = G.state;
    const weak = al.length === 2 && power(al[0].perf) !== power(al[1].perf) ? (power(al[0].perf) < power(al[1].perf) ? al[0] : al[1]) : null;
    const gap = al.length === 2 ? Math.abs(power(al[0].perf) - power(al[1].perf)) : 0;
    al.forEach((x) => {
      if (x.isPlayer) return;
      const partnerOfPlayer = al.some((y) => y.isPlayer);
      if (partnerOfPlayer && E.playerCaptain(m) && st.partnerPlan && st.partnerPlan.role && st.partnerPlan.role !== 'auto') {
        x.plan = Object.assign({}, st.partnerPlan); x.ordered = true; return;
      }
      const plan = { role: 'score', focus: 'high', end: 'normal' };
      if (x === weak && gap >= 8 && game.meta !== 'score' && G.rand() < read * (playoff ? 1 : 0.4)) plan.role = game.meta;
      if (x.perf.endgame >= 40 && G.rand() < read * 0.5) plan.end = 'early';
      x.plan = plan;
    });
  }

  /** Build a live match object for a schedule/playoff entry. */
  E.build = function (ev, m, plan) {
    const game = D.game(ev.game || G.state.game);
    const red = m.red.map((id) => entry(ev, id, plan, m)), blue = m.blue.map((id) => entry(ev, id, plan, m));
    alliancePlans(ev, m, red, game); alliancePlans(ev, m, blue, game);
    return G.Match.create(game, red, blue, Math.floor(G.rand() * 4294967296));
  };

  /** Record a finished match and move the event forward. */
  E.complete = function (ev, m, res) {
    m.res = { r: res.r, b: res.b };
    if (ev.type !== 'offseason') G.Career.logMatch(m, res);
    if (E.hasPlayer(m) && m.kind === 'qual' && ev.noShow > 0) ev.noShow--;
    if (E.hasPlayer(m) && m.kind === 'playoff' && res.roles && res.roles.P === 'defend' && res.winner === (m.red.includes('P') ? 0 : 1)) G.state.flags.defWin = true;
    if (E.hasPlayer(m)) { ev.crewLocked = true; if (ev.type !== 'offseason') G.Career.matchWear(); G.Career.matchPlayed(ev, m, res); } // the event crew is set once you have played
    if (m.kind === 'qual') {
      [m.red, m.blue].forEach((al, side) => al.forEach((id) => {
        const s = ev.stats[id], mine = side ? res.b : res.r, theirs = side ? res.r : res.b;
        s.n++; s.pf += mine; s.contrib += res.contrib[id];
        if (mine > theirs) { s.w++; s.rp += 2; } else if (mine < theirs) s.l++; else { s.t++; s.rp += 1; }
      }));
      ev.mi++;
    } else if (m.grand) {
      // The da Vinci field: division winners only.
      const g = ev.grand, a = m.ga, c = m.gb, tie = res.winner !== 0 && res.winner !== 1;
      g.played.push({ label: m.label, a, c, r: res.r, b: res.b, fin: !m.rr });
      const win = res.winner === 0 ? a : c, lose = res.winner === 0 ? c : a, score = Math.max(res.r, res.b) + '-' + Math.min(res.r, res.b);
      if (m.rr) {
        // Round robin: 2 ranking points for a win, 1 for a tie; every alliance plays every other once.
        [[a, res.r, res.b], [c, res.b, res.r]].forEach(([i, mine, theirs]) => {
          const t = g.table[i];
          t.pf += mine;
          if (mine > theirs) { t.w++; t.rp += 2; } else if (mine < theirs) t.l++; else { t.t++; t.rp += 1; }
        });
        ev.feed.push(m.label + ': ' + (tie ? g.div[a] + ' and ' + g.div[c] + ' tie, ' + res.r + '-' + res.b : 'the ' + g.div[win] +
            ' winners beat the ' + g.div[lose] + ' winners, ' + score));
        g.ri++;
        return;
      }
      if (tie) { ev.feed.push(m.label + ': tie, ' + res.r + '-' + res.b + '. The match is replayed.'); return; }
      const f = g.final, k = f.a.indexOf(lose);
      f.losses[k]++;
      ev.feed.push(m.label + ': the ' + g.div[win] + ' winners beat the ' + g.div[lose] + ' winners, ' + score);
      if (f.losses[k] >= 2) { g.champ = win; g.runnerUp = lose; ev.feed.push('The ' + g.div[win] + ' Division alliance wins the ' + ev.name + '!'); }
    } else {
      const b = ev.bracket, red = m.ra, blue = m.ba;
      b.played.push({ label: m.label, red, blue, r: res.r, b: res.b, fin: m.bi < 0 });
      // A tie is replayed until there is a winner.
      if (res.winner !== 0 && res.winner !== 1) { ev.feed.push(m.label + ': tie, ' + res.r + '-' + res.b + '. The match is replayed.'); return; }
      const win = res.winner === 0 ? red : blue, lose = res.winner === 0 ? blue : red;
      if (m.bi >= 0) { b.w[m.bi] = win; b.l[m.bi] = lose; }
      b.losses[lose]++;
      ev.feed.push(m.label + ': Alliance ' + (win + 1) + ' beats Alliance ' + (lose + 1) + ', ' + Math.max(res.r, res.b) + '-' + Math.min(res.r, res.b));
      if (b.losses[lose] >= 2) b.place[lose] = m.bi >= 0 ? BRACKETS[b.size][m.bi][4] : 'Finalist';
      if (m.bi < 0 && b.losses[lose] >= 2) { b.place[win] = 'Winning Alliance'; b.champ = win; b.runnerUp = lose; }
      b.next = m.bi >= 0 ? m.bi + 1 : b.next;
    }
  };

  /* ---------- Scouting ---------- */
  /** What your scouts believe about a team: the truth blurred by how good the
      scouting is and how few matches they have watched. null if unseen. */
  E.scout = function (ev, id) {
    const t = E.team(ev, id), here = E.stats(ev, id).n, before = E.scoutedBefore(id), n = here + before * 0.5;
    if (!n) return null;
    const p = t.isPlayer ? G.Career.playerPerf() : t.perf;
    const acc = G.Career.scoutAccuracy(ev.scouts);
    const rng = G.Rng((ev.scoutSeed || 1) + ev.teams.indexOf(t) * 7919);
    const amp = t.isPlayer ? 0 : (100 - acc) / 100 * 34 / Math.sqrt(n);
    const see = (v) => Math.round(G.U.clamp(v + (rng() * 2 - 1) * amp, 0, 100));
    const r = { auto: see(p.auto), tele: see((p.speed + p.intake + p.scorer) / 3), end: see(p.endgame), rel: see(p.rel), seen: here, before };
    r.power = Math.round(0.2 * r.auto + 0.5 * r.tele + 0.2 * r.end + 0.1 * r.rel);
    return r;
  };
  /** Matches your scouts watched this team play at earlier events this season (their notes count half). */
  E.scoutedBefore = (id) => ((G.state && G.state.scoutBook) || {})[id] || 0;
  /** Rank pick options for the player's alliance, best fit first, each with a reason. */
  E.recommend = function (ev, options) {
    const me = G.Career.playerPerf();
    const maxAvg = Math.max.apply(null, options.map((id) => E.avg(ev, id)).concat([1]));
    // What stands out about a team is measured against the rest of the teams on offer.
    const seen = options.map((id) => E.scout(ev, id)).filter(Boolean), mean = {};
    ['auto', 'tele', 'end', 'rel'].forEach((k) => { mean[k] = seen.reduce((a, x) => a + x[k], 0) / (seen.length || 1); });
    return options.map((id) => {
      const s = E.scout(ev, id);
      // With nothing scouted, fall back on the public numbers everyone can see.
      if (!s) return { id, score: E.avg(ev, id) / maxAvg * 50, reason: 'Not scouted: going on match results alone', scout: null };
      if (!ev.stats[id].n) return { id, score: s.power, reason: 'From notes at earlier events', scout: s };
      // A partner who covers what your robot lacks is worth more than raw strength.
      const fit = 0.1 * Math.max(0, s.end - me.endgame) + 0.1 * Math.max(0, s.auto - me.auto);
      const best = [['auto', 'Strong autonomous'], ['tele', 'Fast teleop cycles'], ['end', 'Strong endgame'], ['rel', 'Rarely breaks down']].sort((a, b) => (s[b[0]] - mean[b[0]]) - (s[a[0]] - mean[a[0]]))[0];
      const covers = s.end - me.endgame > 15 ? 'Covers your endgame' : s.auto - me.auto > 15 ? 'Covers your autonomous' : best[1];
      const bond = G.Career.bond(id);
      return { id, score: s.power + fit + bond * D.BOND.score, reason: covers + (bond ? ' · ' + G.Career.bondText(id).toLowerCase() : ''), scout: s };
    }).sort((a, b) => b.score - a.score);
  };

  /* ---------- The scouts' forecast ---------- */
  /** What a team is expected to score per match: this event's average, this season's log, and failing both its reputation. */
  function expected(ev) {
    const log = (id) => (ev.type === 'offseason' ? null : G.Career.logOf(id)), known = [];
    ev.teams.forEach((t) => { const x = log(t.id); if (t.pub && x && x.n) known.push(x.pts / x.n / t.pub); else if (t.pub && ev.stats[t.id].n) known.push(E.avg(ev, t.id) / t.pub); });
    const k = known.length ? U.avg(known) : 0.5, me = G.Career.playerPerf();
    const out = {};
    ev.teams.forEach((t) => {
      const here = ev.stats[t.id], x = log(t.id), base = k * (t.isPlayer ? (power(me) * 3 + me.endgame + me.auto) / 5 : t.pub || 55);
      const n = here.n + (x && !here.n ? x.n * 0.5 : 0), avg = here.n ? E.avg(ev, t.id) : x && x.n ? x.pts / x.n : 0;
      out[t.id] = (base * 2 + avg * n) / (2 + n);
    });
    return out;
  }
  const chance = (a, b) => 1 / (1 + Math.exp(-5 * (a - b) / Math.max(1, (a + b) / 2)));
  /** The player's chance of winning a match, 0 to 1, as the scouts see it. */
  E.winChance = function (ev, m) {
    const v = expected(ev);
    // A robot that failed inspection scores nothing in the matches it misses.
    if (m.kind === 'qual' && ev.noShow > 0 && ev.schedule.slice(ev.mi).filter(E.hasPlayer).indexOf(m) < ev.noShow) v.P = 0;
    const sum = (al) => al.reduce((a, id) => a + (v[id] || U.avg(Object.values(v))), 0), p = chance(sum(m.red), sum(m.blue));
    return m.red.includes('P') ? p : 1 - p;
  };
  /** Where everyone should finish qualification: the points they have plus what their remaining matches should bring. */
  E.forecast = function (ev) {
    const v = expected(ev), rp = {}, wins = {};
    ev.teams.forEach((t) => { rp[t.id] = ev.stats[t.id].rp; wins[t.id] = ev.stats[t.id].w; });
    ev.schedule.slice(ev.mi).forEach((m) => {
      const p = chance(v[m.red[0]] + v[m.red[1]], v[m.blue[0]] + v[m.blue[1]]);
      m.red.forEach((id) => { rp[id] += 2 * p; wins[id] += p; });
      m.blue.forEach((id) => { rp[id] += 2 * (1 - p); wins[id] += 1 - p; });
    });
    return ev.teams.map((t) => ({ id: t.id, rp: rp[t.id], wins: wins[t.id], pts: v[t.id] })).sort((a, b) => b.rp - a.rp || b.pts - a.pts);
  };

  E.rankings = function (ev) {
    return ev.teams.map((t) => t.id).sort((a, b) => {
      const x = ev.stats[a], y = ev.stats[b];
      return y.rp - x.rp || y.pf / (y.n || 1) - x.pf / (x.n || 1) || y.contrib - x.contrib;
    });
  };

  const taken = (ev) => [].concat.apply([], ev.sel.alliances);

  function selectStep(ev) {
    const sel = ev.sel;
    if (!ev.nAlliances) ev.nAlliances = 4; // saved mid-selection before alliance counts scaled with the field
    while (sel.alliances.length < ev.nAlliances) {
      const used = taken(ev);
      const cap = sel.order.find((id) => !used.includes(id));
      // A team that declined an invitation cannot be picked again, though it can still captain.
      const avail = sel.order.filter((id) => id !== cap && !used.includes(id) && !(ev.declined || []).includes(id));
      let pick;
      if (cap === 'P') {
        if (!ev.playerPick) return { need: 'pick', options: avail, seed: sel.alliances.length + 1 };
        pick = ev.playerPick; ev.playerPick = null;
      } else {
        if (!ev.aiPick) {
          // Captains scout by average contribution, imperfectly.
          let best = -1;
          avail.forEach((id) => { const v = (E.avg(ev, id) + 3) * (0.8 + 0.4 * G.rand()) * (id === 'P' ? 1 + D.BOND.invite * G.Career.bond(cap) : 1); if (v > best) { best = v; ev.aiPick = id; } });
        }
        // A team that would captain an alliance of its own may turn the invitation down (it then cannot be picked).
        if (ev.aiPick !== 'P') {
          const used2 = taken(ev), left = ev.nAlliances - sel.alliances.length;
          const ahead = sel.order.filter((id) => id !== cap && !used2.includes(id)).indexOf(ev.aiPick);
          if (ahead >= 0 && ahead < left - 1 && G.rand() < 0.3) {
            (ev.declined = ev.declined || []).push(ev.aiPick);
            ev.feed.push(E.team(ev, ev.aiPick).num + ' declines ' + E.team(ev, cap).num + ' to lead an alliance of its own.');
            ev.aiPick = null;
            continue;
          }
        }
        if (ev.aiPick === 'P') {
          if (ev.inviteAnswer == null) return { need: 'invite', from: cap, seed: sel.alliances.length + 1 };
          const yes = ev.inviteAnswer;
          ev.inviteAnswer = null; ev.aiPick = null;
          if (!yes) {
            (ev.declined = ev.declined || []).push('P');
            ev.feed.push('Team ' + G.state.team.number + ' declines the invitation from ' + E.team(ev, cap).num + '.');
            continue;
          }
          pick = 'P';
        } else { pick = ev.aiPick; ev.aiPick = null; }
      }
      sel.alliances.push([cap, pick]);
      ev.feed.push('Alliance ' + sel.alliances.length + ': ' + E.team(ev, cap).num + ' selects ' + E.team(ev, pick).num + ' ' + E.team(ev, pick).name);
    }
    return null;
  }

  /** The next playoff match to play, or null once there is a winner. */
  function nextPlayoff(ev) {
    const b = ev.bracket, defs = BRACKETS[b.size];
    if (b.champ != null) return null;
    const who = (src) => (src[0] === 'A' ? +src.slice(1) - 1 : src[0] === 'W' ? b.w[+src.slice(1) - 1] : b.l[+src.slice(1) - 1]);
    if (b.next < defs.length) {
      const d = defs[b.next];
      return { bi: b.next, ra: who(d[0]), ba: who(d[1]), label: (d[3] === 'U' ? 'Upper' : 'Lower') + ' bracket · Match ' + (b.next + 1) };
    }
    // Finals: the upper-bracket winner (no losses) on red against the lower-bracket winner, until one has lost twice.
    const alive = b.alliances.map((_, i) => i).filter((i) => b.losses[i] < 2).sort((x, y) => b.losses[x] - b.losses[y] || x - y);
    const n = b.played.filter((p) => p.fin).length + 1;
    return { bi: -1, ra: alive[0], ba: alive[1], label: (ev.division ? ev.division + ' Division finals ' : 'Finals ') + n };
  }
  /** Round-robin pairings for n alliances (circle method), round by round, so no one plays twice in a row more than needed. */
  function roundRobin(n) {
    const ids = Array.from({ length: n + (n % 2) }, (_, i) => i), out = [];
    for (let r = 0; r < ids.length - 1; r++) {
      for (let i = 0; i < ids.length / 2; i++) {
        const a = ids[i], b = ids[ids.length - 1 - i];
        if (a < n && b < n) out.push(r % 2 ? [b, a] : [a, b]);
      }
      ids.splice(1, 0, ids.pop());
    }
    return out;
  }
  /** da Vinci round-robin standings: ranking points, then points scored. */
  E.grandOrder = (g) => g.teams.map((_, i) => i).sort((x, y) => g.table[y].rp - g.table[x].rp || g.table[y].pf - g.table[x].pf || x - y);

  /** Where an alliance finished in the playoffs. */
  E.place = (ev, i) => (ev.bracket && ev.bracket.place[i]) || '';

  function awards(ev) {
    const order = E.rankings(ev), n = order.length, done = [];
    const P = G.state.awards;
    // An alum on the panel sits out your interview, but the judges know your story.
    const val = (id, k) => { const t = E.team(ev, id); return t.isPlayer ? Math.min(100, P[k === 'port' ? 'portfolio' : 'outreach'] + (ev.alumJudge ? 4 : 0)) : t[k]; };
    const talk = G.Career.judgeBonus(ev), room = (id) => (E.team(ev, id).isPlayer ? talk : 0); // how the interview went
    const robot = (id) => { const p = E.team(ev, id).isPlayer ? G.Career.playerPerf() : E.team(ev, id).perf;
        return (p.speed + p.intake + p.scorer + p.endgame + p.auto + p.rel) / 6; };
    // Awards are judged across the whole event: at Worlds, every division (manual T702).
    const pool = order.map((id, i) => [id, i / n]).concat(...E.others(ev).map((o) => E.rankings(o).map((id, i, a) => [id, i / a.length])));
    const give = (name, fn) => {
      let best = null, bv = -1;
      pool.forEach(([id, f]) => { if (done.includes(id)) return; const v = fn(id, f) + G.rand() * 6; if (v > bv) { bv = v; best = id; } });
      done.push(best);
      ev.awards.push({ name, id: best });
      ev.feed.push(name + ': ' + E.team(ev, best).num + ' ' + E.team(ev, best).name);
    };
    ev.awards = [];
    const judged = ev.type !== 'offseason'; // offseason events are robot-only
    if (judged) give('Inspire Award', (id, f) => 0.36 * val(id, 'port') + 0.34 * val(id, 'out') + 30 * (1 - f) + room(id));
    if (judged) give('Think Award', (id) => val(id, 'port') + room(id));
    if (judged) give('Connect Award', (id) => val(id, 'out') + room(id));
    if (judged) give('Design Award', (id) => robot(id) + room(id));
    // Compass Award: recognises an adult mentor, so it does not use up a team award.
    // If the students secretly nominated the head coach (you), their video goes in instead.
    const nominee = G.state.mentors.find((x) => x.name === G.state.compass);
    const coach = ev.coachCompass ? 22 + G.state.morale * 0.25 + val('P', 'out') * 0.25 + G.Career.seasonHighs() * 3 : -99;
    const mine = Math.max(coach, nominee ? nominee.skill * 11 + val('P', 'out') * 0.45 : -99);
    done.length = 0;
    if (judged) give('Compass Award', (id) => (E.team(ev, id).isPlayer ? mine : val(id, 'out') * 0.5 + val(id, 'port') * 0.3 + (ev.type === 'worlds' ? 9 : 0)));
    const forCoach = ev.coachCompass && coach >= mine;

    const win = ev.bracket.champ, lose = ev.bracket.runnerUp;
    const adv = judged ? [ev.awards[0].id].concat(ev.alliances[win], ev.alliances[lose], [ev.awards[1].id], order) : [];
    adv.forEach((id) => { if (ev.advancing.length < (ev.slots || SLOTS[ev.type]) && !ev.advancing.includes(id)) ev.advancing.push(id); });
    // The next teams in line after the Worlds spots are invited to a Premier Event.
    ev.premierInv = [];
    if (ev.premierSlots) adv.forEach((id) => { if (ev.premierInv.length < ev.premierSlots && !ev.advancing.includes(id) &&
            !ev.premierInv.includes(id)) ev.premierInv.push(id); });

    const ai = ev.alliances.findIndex((a) => a.includes('P'));
    const s = ev.stats.P;
    ev.summary = {
      rank: order.indexOf('P') + 1, of: n, record: s.w + '-' + s.l + '-' + s.t, seed: ai + 1,
      result: ai < 0 ? 'Not selected' : !ev.grand ? E.place(ev, ai) : ai !== ev.bracket.champ ? 'Division ' +
      E.place(ev, ai) : ev.grand.champ === 0 ? 'Winning Alliance' : ev.grand.runnerUp === 0 ? 'Finalist' : 'da Vinci ' + U.ordinal(E.grandOrder(ev.grand).indexOf(0) + 1),
      division: ev.division || null, divisionWin: !!ev.grand && ai >= 0 && ai === ev.bracket.champ,
      awards: ev.awards.filter((a) => a.id === 'P').map((a) => a.name),
      advanced: ev.advancing.includes('P'),
      premier: (ev.premierInv || []).includes('P'),
      coachCompass: forCoach && ev.awards.some((a) => a.id === 'P' && a.name === 'Compass Award'),
      compassMentor: !forCoach && nominee ? nominee.name : null,
    };
  }

  /** Play a whole event with no player in it (the other division at Worlds). */
  E.simulate = function (ev) {
    for (let guard = 0; guard < 2000; guard++) if (E.advance(ev).need === 'done') return;
  };

  /** Simulate until the player has something to do.
      Returns { need: 'match', match } | { need: 'pick', options } | { need: 'invite', from, seed } | { need: 'done' }. */
  E.advance = function (ev) {
    for (;;) {
      if (ev.stage === 'quals') {
        if (ev.mi >= ev.schedule.length && ev.type === 'meet') {
          const s = ev.stats.P, b = ev.before;
          ev.summary = { rank: E.rankings(ev).indexOf('P') + 1, of: ev.teams.length, record: (s.w - b.w) + '-' + (s.l - b.l) + '-' + (s.t - b.t),
            wins: s.w - b.w, losses: s.l - b.l, seed: 0, result: 'League meet', awards: [], advanced: false };
          ev.feed.push('Meet complete. Standings carry forward to the League Tournament.');
          ev.stage = 'done';
          continue;
        }
        if (ev.mi >= ev.schedule.length) {
          ev.stage = 'selection';
          ev.sel = { order: E.rankings(ev), alliances: [] };
          ev.nAlliances = E.allianceCount(ev.teams.length);
          ev.feed.push('Qualification matches complete. Alliance selection begins: ' + ev.teams.length + ' teams form ' + ev.nAlliances + ' alliances.');
          continue;
        }
        const m = ev.schedule[ev.mi];
        if (E.hasPlayer(m)) return { need: 'match', match: m };
        E.complete(ev, m, G.Match.run(E.build(ev, m)));
      } else if (ev.stage === 'selection') {
        const r = selectStep(ev);
        if (r) return r;
        ev.alliances = ev.sel.alliances;
        const k = ev.alliances.length;
        ev.bracket = { size: k, alliances: ev.alliances, next: 0, w: [], l: [], losses: ev.alliances.map(() => 0), place: {}, played: [], champ: null, runnerUp: null };
        ev.stage = 'playoffs';
      } else if (ev.stage === 'playoffs') {
        // Saved mid-playoffs under the old best-of-three format: restart the playoffs as a bracket.
        if (!ev.bracket) { ev.bracket = { size: ev.alliances.length, alliances: ev.alliances, next: 0, w: [], l: [], losses: ev.alliances.map(() => 0), place: {}, played: [], champ: null, runnerUp: null }; delete ev.series; }
        const p = nextPlayoff(ev);
        if (!p) { ev.stage = E.others(ev).length ? 'grand' : 'awards'; continue; }
        const m = { kind: 'playoff', bi: p.bi, ra: p.ra, ba: p.ba, label: p.label, red: ev.alliances[p.ra], blue: ev.alliances[p.ba], res: null };
        if (E.hasPlayer(m)) return { need: 'match', match: m };
        E.complete(ev, m, G.Match.run(E.build(ev, m)));
      } else if (ev.stage === 'grand') {
        // The other divisions play out, then the division winners meet on the da Vinci field, records reset:
        // a round robin, then the top two play the finals, first to two wins. (A save from before the
        // round robin restarts the da Vinci field.)
        if (!ev.grand || !ev.grand.table) {
          const divs = E.others(ev), won = (o) => o.division + ' Division won by Alliance ' + (o.bracket.champ + 1) + ': ' +
            o.alliances[o.bracket.champ].map((id) => E.team(ev, id).num).join(' · ');
          divs.forEach((o) => { E.simulate(o); ev.feed.push(won(o) + '.'); });
          ev.feed.push(won(ev) + '. On to the da Vinci field.');
          const teams = [ev.alliances[ev.bracket.champ]].concat(divs.map((o) => o.alliances[o.bracket.champ]));
          ev.grand = { teams, div: [ev.division].concat(divs.map((o) => o.division)), rr: teams.length > 2 ? roundRobin(teams.length) : [], ri: 0,
            table: teams.map(() => ({ w: 0, l: 0, t: 0, rp: 0, pf: 0 })), final: null, played: [], champ: null, runnerUp: null };
          if (teams.length > 2) ev.feed.push('The da Vinci round robin: ' + teams.length +
              ' division winners each play every other once. The top two meet in the finals.');
        }
        const g = ev.grand;
        if (g.champ != null) { ev.stage = 'awards'; continue; }
        let m;
        if (g.ri < g.rr.length) {
          const [a, c] = g.rr[g.ri];
          m = { kind: 'playoff', grand: true, rr: true, ga: a, gb: c, label: 'da Vinci round robin ' + (g.ri + 1) + ' of ' +
              g.rr.length, red: g.teams[a], blue: g.teams[c], res: null };
        } else {
          if (!g.final) {
            const top = g.rr.length ? E.grandOrder(g).slice(0, 2) : [0, 1];
            g.final = { a: top, losses: [0, 0] };
            if (g.rr.length) ev.feed.push('Round robin complete. The ' + g.div[top[0]] + ' and ' + g.div[top[1]] + ' Division alliances meet in the finals.');
          }
          const [a, c] = g.final.a;
          m = { kind: 'playoff', grand: true, ga: a, gb: c, label: 'da Vinci finals ' +
              (g.played.filter((p) => p.fin).length + 1), red: g.teams[a], blue: g.teams[c], res: null };
        }
        if (E.hasPlayer(m)) return { need: 'match', match: m };
        E.complete(ev, m, G.Match.run(E.build(ev, m)));
      } else if (ev.stage === 'awards') {
        if (ev.noAwards) { ev.stage = 'done'; continue; }
        awards(ev);
        ev.stage = 'done';
      } else return { need: 'done' };
    }
  };
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
