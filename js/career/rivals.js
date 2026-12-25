/* FTC Manager — career: rival teams, partners you know, and the season's scouting log */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;
  // Two real programs live in this region; they are never cast as a rival.
  const NEUTRAL = [23511, 23383];

  /* ---------- Who the rivals are ---------- */
  const teamOf = (id) => G.state.world.teams.find((t) => t.id === id);
  C.rivals = () => (G.state.rivals || []).map((r) => Object.assign({ team: teamOf(r.id) }, { r })).filter((x) => x.team);
  C.rivalOf = (id) => (G.state.rivals || []).find((r) => r.id === id) || null;
  /** One rival already at the top of the region and one near where the team starts. */
  function pickRivals() {
    const st = G.state, kinds = U.shuffle(Object.keys(D.RIVAL_KINDS)), used = [];
    if (st.rivals) return;
    const near = (target) => {
      const t = st.world.teams.filter((x) => !used.includes(x.id) && !NEUTRAL.includes(x.num) && !x.coach && !x.backed)
        .sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target)).slice(0, 5);
      const x = U.pick(t); used.push(x.id); return x;
    };
    st.rivals = [near(74), near(48)].map((t, i) => { t.rival = true; return { id: t.id, kind: kinds[i], coach: _.personName(), heat: D.RIVALRY.start, w: 0, l: 0, t: 0, log: [] }; });
  }
  /** Rivals are always in the field at local events: put them in place of the last few teams. */
  function withRivals(teams) {
    const missing = C.rivals().map((x) => x.team).filter((t) => !teams.includes(t));
    return missing.length ? teams.slice(0, teams.length - missing.length).concat(missing) : teams;
  }
  const label = (t) => t.num + ' ' + t.name;
  /** Words for inbox messages about a rival. */
  C.rivalVars = function () {
    const x = U.pick(C.rivals());
    return x ? { rival: label(x.team), coach: x.r.coach, rivalId: x.r.id } : {};
  };
  C.addHeat = function (id, n) { const r = C.rivalOf(id); if (r) r.heat = Math.round(U.clamp(r.heat + n, 0, 100)); };

  /* ---------- Playing them ---------- */
  /** After any of the player's matches: rival results, and familiarity with partners. */
  C.matchPlayed = function (ev, m, res) {
    const st = G.state, side = m.red.includes('P') ? 0 : 1, us = side ? m.blue : m.red, them = side ? m.red : m.blue;
    if (m.kind === 'qual' && ev.type !== 'offseason') us.filter((id) => id !== 'P' && teamOf(id)).forEach((id) => { const b = bondOf(id); b.q++; });
    them.map(C.rivalOf).filter(Boolean).forEach((r) => {
      const X = D.RIVALRY, t = teamOf(r.id), grudge = r.heat >= X.grudge, final = m.kind === 'playoff' && m.bi < 0;
      if (res.winner === side) {
        r.w++;
        const gain = grudge ? X.grudgeWin : X.win;
        st.morale = U.clamp(st.morale + gain.morale, 5, 100); C.rep(gain.rep);
        ev.feed.push((grudge ? '🔥 ' : '') + 'You beat your rivals ' + label(t) + '. All time: ' + r.w + '-' + r.l + '.');
        if (final) st.flags.rivalFinal = true;
      } else if (res.winner === 1 - side) {
        r.l++;
        C.moraleHit(grudge ? X.grudgeLoss : X.loss);
        ev.feed.push((grudge ? '🔥 ' : '') + 'Your rivals ' + label(t) + ' beat you. All time: ' + r.w + '-' + r.l + '.');
      } else r.t++;
      C.addHeat(r.id, final ? X.final : m.kind === 'playoff' ? X.playoff : X.qual);
    });
  };
  function greetRivals(ev) {
    C.rivals().filter((x) => ev.teams.some((t) => t.id === x.r.id)).forEach((x) => ev.feed.push('Your rivals ' + label(x.team) + ' are here. ' +
      { poacher: x.r.coach + ' is already talking to your mentors.', showman: 'They brought a speaker. And a fog machine.', classy: 'They held the door for your cart.' }[x.r.kind]));
  }
  /** How the event went next to theirs, once it is over. */
  function eventRivals(ev, s) {
    if (ev.type === 'meet') return;
    const mates = s.seed > 0 && ev.alliances ? ev.alliances[s.seed - 1].filter((id) => id !== 'P') : [];
    mates.filter(teamOf).forEach((id) => {
      const b = bondOf(id); b.p++;
      if (s.result === 'Winning Alliance') b.w++;
      if (C.rivalOf(id)) { C.addHeat(id, D.RIVALRY.together); C.news('Playing alongside your rivals ' + label(teamOf(id)) + ' has taken some of the edge off.'); }
    });
    const order = G.Event.rankings(ev);
    C.rivals().forEach((x) => {
      const i = order.indexOf(x.r.id);
      if (i < 0) return;
      const ai = (ev.alliances || []).findIndex((a) => a.includes(x.r.id)), won = ai >= 0 && G.Event.place(ev, ai) === 'Winning Alliance';
      x.r.log.push({ season: G.state.season, event: ev.name, us: s.rank, them: i + 1, won });
      if (x.r.log.length > 12) x.r.log.shift();
      if (won && !mates.includes(x.r.id)) { C.addHeat(x.r.id, 8); C.news('Your rivals ' + label(x.team) + ' won the ' + ev.name + '. They made sure you saw the banner.'); }
    });
  }

  /* ---------- Between events ---------- */
  /** Each new season one sponsor prospect is also talking to a rival. */
  function contestOffer(st) {
    const x = U.pick(C.rivals()), o = x && U.pick(st.offers.filter((y) => !y.alum));
    if (o) o.rival = x.r.id;
  }
  /** Every turn a rival may beat you to a sponsor or a mentor. */
  function rivalTurn() {
    const st = G.state;
    C.rivals().forEach(({ r, team }) => {
      const K = D.RIVAL_KINDS[r.kind], k = 0.6 + r.heat / 100;
      const o = st.offers.find((x) => x.rival === r.id);
      if (o && G.rand() < K.sponsor * k) {
        st.offers.splice(st.offers.indexOf(o), 1);
        C.addHeat(r.id, 5);
        C.news('Too late: ' + o.name + ' has signed with your rivals ' + label(team) + '.');
      }
      if (st.mentorPool.length > 2 && G.rand() < K.mentor * k) {
        const m = st.mentorPool.filter((x) => !x.alum && x.minRep <= team.rating).sort((a, b) => b.skill - a.skill)[0];
        if (!m) return;
        st.mentorPool.splice(st.mentorPool.indexOf(m), 1);
        C.news(m.name + ', a ' + D.MENTOR_AREAS[m.area] + ' mentor in the market, has joined your rivals ' + label(team) + '.');
      }
    });
  }
  /** Over the summer the rivals work to keep up with you, and tempers cool. */
  function rivalSeason(st) {
    const last = st.history[st.history.length - 1], target = U.clamp((last && last.power ? last.power : 50) + 4, 40, 92);
    C.rivals().forEach(({ r, team }) => {
      team.rating = Math.round(U.clamp(Math.max(team.rating, (team.rating + target) / 2) + r.heat / 25, 12, 94));
      r.heat = Math.round(r.heat * D.RIVALRY.cool);
    });
  }

  /* ---------- Partners you know ---------- */
  function bondOf(id) { const b = (G.state.bonds = G.state.bonds || {}); return (b[id] = b[id] || { q: 0, p: 0, w: 0 }); }
  /** How well you know a local team, 0 to 3: playoffs together count most, and a team you backed is a friend. */
  C.bond = function (id) {
    const b = (G.state.bonds || {})[id], t = teamOf(id);
    return Math.min(3, (b ? b.p + Math.floor(b.q / 3) : 0) + (t && t.backed ? 1 : 0));
  };
  C.bondText = (id) => ['', 'Know each other', 'Good partners', 'Old friends'][C.bond(id)];

  /* ---------- The scouting log: what everyone actually did this season ---------- */
  C.logMatch = function (m, res) {
    const log = (G.state.scoutLog = G.state.scoutLog || {});
    [m.red, m.blue].forEach((al, side) => al.forEach((id) => {
      if (id !== 'P' && !teamOf(id)) return; // visitors from other regions are not worth keeping
      const x = (log[id] = log[id] || { n: 0, w: 0, l: 0, pts: 0, auto: 0, end: 0, down: 0, best: 0 }), p = res.parts[id];
      x.n++; x.pts += res.contrib[id]; x.auto += p.auto; x.end += p.end; x.down += p.down ? 1 : 0;
      x.best = Math.max(x.best, res.contrib[id]);
      if (res.winner === side) x.w++; else if (res.winner === 1 - side) x.l++;
    }));
  };
  C.logOf = (id) => (G.state.scoutLog || {})[id] || null;

  /* Shared with the other career files. */
  Object.assign(_, { contestOffer, eventRivals, greetRivals, pickRivals, rivalSeason, rivalTurn, withRivals });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
