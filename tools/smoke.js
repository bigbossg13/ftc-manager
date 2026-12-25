/* Headless autoplay: node tools/smoke.js [careers] [seasons] [qual|league] [difficulty] [region] [rivals]
   Loads the game scripts without a browser and plays whole careers with a
   simple bot, to catch crashes and to eyeball balance. */
const G = require('./load.js')(), C = G.Career, D = G.Data;
const careers = +process.argv[2] || 5, seasons = +process.argv[3] || 4, format = process.argv[4] || 'qual';
const tally = {}, scores = [];
const bump = (k) => { tally[k] = (tally[k] || 0) + 1; };

function botWeek() {
  const st = G.state;
  st.inbox.filter((m) => !m.done).forEach((m) => { const opts = C.msgOptions(m); let i = Math.floor(G.rand() * opts.length); if (!C.canChoose(opts[i])) i = opts.findIndex((o) => C.canChoose(o)); C.decide(m.id, i); bump('inbox: ' + m.t); });
  if (!st.pitched && st.offers.length) C.pitch(0);
  D.FACILITIES.forEach((f) => { if (st.team.money > f.cost + 1500) C.buy(f.id); });
  if (st.team.money > 6000 + (D.HOMES[(st.home || 0) + 1] || { cost: 1e9 }).cost && C.moveUp()) bump('building: ' + C.home().name);
  if (st.team.money > 9000 && C.hostEvent()) bump('hosted an invitational');
  if (st.team.money > 6000) { st.students.forEach((s) => { if (C.scholarship(s.id)) bump('scholarship'); }); if (C.rookieGrant()) bump('rookie grant'); }
  st.mentorPool.slice().forEach((m) => C.invite(st.mentorPool.indexOf(m)));
  if (st.mentors.length && !st.compass) C.nominate(0);
  st.vendor.forEach((id) => { if (st.team.money > 2500) C.buyPerk(id); });
  if (!st.fieldKit && st.team.money > 1800) C.buyKit(st.team.money > 4000 ? 'full' : 'half');
  st.alloc = {};
  // Premier Events first: they are the bigger prize, and a regular event the same month would clash.
  (st.offseason || []).slice().sort((a, b) => C.isPremier(b.id) - C.isPremier(a.id)).forEach((o) => { if (st.team.money > (C.isPremier(o.id) ? C.offInfo(o.id).fee + 300 : 1500)) C.enterOffseason(o.id); });
  if (!st.bteam && st.team.money > 3000 && C.startBTeam()) bump('b team');
  if ((st.fll || []).length < 2 && st.team.money > 2500 && C.startFll()) bump('fll team');
  if (C.inPre()) D.SUMMER.forEach((P) => { if (st.team.money > 1200 + P.cost && C.startSummer(P.id)) bump('summer: ' + P.id); });
  if (C.inPre()) { if (C.startOffBot()) bump('offbot stage'); if (C.offBot().active) C.setAlloc('offbot', 30); C.startUpgrade('drive'); C.setAlloc('drive', 30); }
  // Morale: buy boosts when it sags; in season, odd careers alternate light weeks and overtime.
  if (st.morale < 80) D.MORALE_ACTS.forEach((x) => { if (st.team.money > 800 && C.boostMorale(x.id)) bump('morale: ' + x.id); });
  if (st.kickoff && st.team.number % 2 === 1) C.setPace(st.morale < 70 ? 'light' : st.morale > 85 ? 'over' : 'normal');
  G.Advice.get(); // exercise the build lead's advice (offseason rules or in-season simulation)
  if (!st.kickoff) { C.setAlloc('fundraise', 18); D.SKILLS.filter((x) => !C.skillLocked(x.id)).slice(0, 2).forEach((x) => C.setAlloc(C.skillKey(x.id), 25)); C.setAlloc('training', 999); return; }
  // Odd-numbered careers build in public and lean on the starter bot.
  if (C.starterSubs && st.team.number % 2 === 1) { if (!st.openAlliance && C.joinOA()) bump('open alliance'); if (C.buyStarter()) bump('starter bot'); }
  // Lowest level first: early levels are the cheapest stats.
  D.SUBS.slice().sort((a, b) => st.robot.subs[a.id].level - st.robot.subs[b.id].level).forEach((s) => C.startUpgrade(s.id));
  if (st.team.money > 2500 && C.startPbot()) bump('practice robot');
  const active = D.SUBS.filter((s) => st.robot.subs[s.id].active).map((s) => s.id);
  C.setAlloc('test', st.robot.rel < 75 ? 12 : 6);
  if (C.avgWear() > 25) C.setAlloc('maintain', C.avgWear() > 50 ? 12 : 6);
  { const k = D.SKILLS.find((x) => !C.skillLocked(x.id)); if (k) C.setAlloc(C.skillKey(k.id), 4); }
  C.setAlloc('practice', 6);
  C.setAlloc('portfolio', 6);
  if (st.team.money < 600) C.setAlloc('fundraise', 12);
  let i = 0, guard = 0;
  while (active.length && C.used() < C.hours() && guard++ < 80) C.setAlloc(active[i++ % active.length], 6);
  C.setAlloc('outreach', 999);
}

function playEvent() {
  const ev = G.state.event;
  while (C.practiceOpen()) C.practiceBlock(D.PRACTICE[Math.floor(G.rand() * 4)].id);
  if (C.startInterview()) { while (ev.interview.score == null) C.answer(Math.floor(G.rand() * 3)); bump('interview ' + Math.floor(ev.interview.score / 10) * 10 + '+'); }
  for (;;) {
    const r = G.Event.advance(ev);
    if (r.need === 'done') break;
    if (r.need === 'pick') { ev.playerPick = G.Event.recommend(ev, r.options)[0].id; continue; }
    if (r.need === 'invite') { ev.inviteAnswer = G.rand() < 0.8; bump('invite ' + (ev.inviteAnswer ? 'accepted' : 'declined')); continue; }
    const res = G.Match.run(G.Event.build(ev, r.match, G.state.plan));
    scores.push(res.r, res.b);
    G.Event.complete(ev, r.match, res);
  }
  const s = ev.summary;
  if (ev.premier) bump('premier: ' + ev.name + ': rank ' + s.rank + '/' + s.of + ' ' + s.result);
  if (s.premier) bump('premier invitation');
  bump(ev.type + ': ' + s.result);
  if (s.advanced) bump(ev.type + ': ADVANCED');
  s.awards.forEach((a) => bump(ev.type + ': ' + a));
  C.finishEvent();
}

for (let c = 0; c < careers; c++) {
  C.newGame({ name: 'Bots', number: 4242 + (c % 2), difficulty: process.argv[5] || 'normal', format, region: process.argv[6], ai: process.argv[7], seed: 1000 + c * 77 });
  for (let s = 0; s < seasons; s++) {
    let guard = 0;
    while (G.state.phase !== 'review' && guard++ < 60) {
      botWeek();
      if (C.advanceWeek() === 'event') playEvent();
    }
    const st = G.state, p = C.playerPerf();
    console.log(`career ${c} season ${st.season} ${st.game.padEnd(11)} wk${String(st.week).padStart(2)} rep ${st.team.rep.toFixed(0).padStart(3)} $${Math.round(st.team.money)} perf ${Object.values(p).join('/')} goal ${st.review.met ? 'MET' : 'missed'} :: ` +
      st.review.events.map((e) => `${e.s.rank}/${e.s.of} ${e.s.record} ${e.s.result}`).join(' | '));
    C.nextSeason();
  }
}
scores.sort((a, b) => a - b);
console.log('alliance scores p10/p50/p90/max:', [0.1, 0.5, 0.9].map((q) => scores[Math.floor(scores.length * q)]).join(' / '), '/', scores[scores.length - 1]);
console.log(Object.keys(tally).filter((k) => !k.startsWith('inbox')).sort().map((k) => k + ' = ' + tally[k]).join('\n'));
console.log('inbox decisions:', Object.keys(tally).filter((k) => k.startsWith('inbox')).map((k) => k.slice(7) + ' ' + tally[k]).join(', '));
