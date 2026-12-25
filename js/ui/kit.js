/* FTC Manager — UI: small HTML builders every screen uses */
(function (G) {
  'use strict';
  const U = G.U, C = G.Career, D = G.Data, E = G.Event;
  const UI = (G.UI = { tab: 'hq', need: null, live: null, liveDone: false, result: null, diff: 'normal', mode: 'career', ai: 'standard', region: 'washington', game: 'powerplay', name: 'Robo Rookies', num: 10000 +
        Math.floor(Math.random() * 20000) });
  /* Pieces one screen file defines and another uses. */
  UI.shared = {};
  const e = U.esc;

  /* ---------- Builders ---------- */
  const bar = (v, cls) => '<div class="bar ' + (cls || '') + '"><i style="width:' + U.clamp(v, 0, 100) + '%"></i></div>';
  const stat = (label, v, cls) => '<div class="stat"><span>' + label + '</span>' + bar(v, cls) + '<b class="num right">' + Math.round(v) + '</b></div>';
  const pips = (n, max) => '<span class="pips">' + Array.from({ length: max }, (_, i) => '<i class="' + (i < n ? 'f' : '') + '"></i>').join('') + '</span>';
  const btn = (label, a, v, o) => '<button class="' + ((o && o.cls) || '') + '" data-a="' + a + '"' + (v !== undefined ? ' data-v="' + e(v) + '"' : '') +
    (o && o.off ? ' disabled' : '') + (o && o.title ? ' title="' + e(o.title) + '"' : '') + '>' + label + '</button>';
  const seg = (a, cur, opts) => '<span class="seg">' + opts.map((o) => btn(o[1], a, o[0], { cls: cur === o[0] ? 'on' : '' })).join('') + '</span>';
  const planSeg = (k, opts) => '<span class="seg">' +
    opts.map((o) => btn(o[1], 'plan', k + ':' + o[0], { cls: G.state.plan[k] === o[0] ? 'on' : '' })).join('') + '</span>';
  /** Rules text that experienced players can hide with the Tips switch. */
  const tip = (html) => '<p class="muted tip">' + html + '</p>';
  const TIPS_KEY = 'ftc-manager-tips';
  /** Tips are on in a career's first season unless the player has chosen. */
  UI.tipsOn = function () {
    let v = null;
    try { v = localStorage.getItem(TIPS_KEY); } catch (err) { v = null; }
    return v ? v === 'on' : !G.state || G.state.season <= 1;
  };
  const relCls = (v) => (v >= 75 ? 'g' : v >= 50 ? 'w' : 'r');
  const GRADE = (r) => (r >= 78 ? 'A+' : r >= 66 ? 'A' : r >= 54 ? 'B' : r >= 42 ? 'C' : r >= 30 ? 'D' : 'E');
  /** Hover card text for a team: its record and scouting at the current event, or its standing in the region. */
  function teamTip(t) {
    const st = G.state, ev = st && st.event, lines = [t.num + ' ' + t.name];
    if (t.isPlayer) return lines.concat(['Your team']).join('\n');
    if (ev && E.team(ev, t.id)) {
      const s = E.stats(ev, t.id), sc = E.scout(ev, t.id), rank = (ev.teams.some((x) => x.id === t.id) ? E.rankings(ev).indexOf(t.id) + 1 : 0);
      if (s.n) lines.push((rank ? 'Rank ' + rank + ' · ' : '') + s.w + '-' + s.l + '-' + s.t + ' · avg ' + E.avg(ev, t.id).toFixed(1) + ' pts');
      lines.push(sc ? 'Scouted: auto ' + sc.auto + ' · teleop ' + sc.tele + ' · endgame ' + sc.end + ' · reliability ' + sc.rel : 'Not scouted yet');
      const al = (ev.alliances || []).findIndex((a) => a.includes(t.id));
      if (al >= 0) lines.push('Alliance ' + (al + 1) + (E.place(ev, al) ? ' · ' + E.place(ev, al) : ''));
    }
    const w = st && st.world && st.world.teams.find((x) => x.id === t.id);
    if (w && C.rivalOf(t.id)) lines.push('Your rivals · ' + D.heatWord(C.rivalOf(t.id).heat).toLowerCase() + ' · ' + C.rivalOf(t.id).w + '-' + C.rivalOf(t.id).l + ' all time');
    if (w && C.bond(t.id)) lines.push('Partners: ' + C.bondText(t.id).toLowerCase());
    if (w && C.logOf(t.id)) lines.push('This season: ' + C.logOf(t.id).w + '-' + C.logOf(t.id).l + ', ' + (C.logOf(t.id).pts / C.logOf(t.id).n).toFixed(1) + ' pts a match');
    if (w) lines.push('Program strength ' + GRADE(w.rating) + (w.qr ? ' · qualified for the regional' : ''));
    if (st && st.scoutBook && st.scoutBook[t.id]) lines.push('Your scouts have watched ' + st.scoutBook[t.id] + ' of its matches this season');
    return lines.join('\n');
  }
  const tname = (t) => '<span class="tt" data-tip="' + e(teamTip(t)) + '"><b class="num">' + t.num + '</b> ' + e(t.name) + '</span>';

  UI.kit = { TIPS_KEY, bar, btn, e, grade: GRADE, pips, planSeg, relCls, seg, stat, tip, tname };
})(window.FTC);
