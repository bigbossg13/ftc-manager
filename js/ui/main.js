/* FTC Manager — UI: drawing the page and handling clicks */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, E = G.Event, M = G.Match, V = G.MatchView, UI = G.UI, shared = G.UI.shared;
  const { TIPS_KEY } = G.UI.kit;
  const app = document.getElementById('app');

  /* ---------- Drawing ---------- */
  /** What each page id draws. */
  const screens = {
    hq: shared.hq, inbox: shared.inbox,
    build: shared.build, skills: shared.skills, shop: shared.shop, workshop: shared.workshop,
    team: () => shared.team('students'), mentors: () => shared.team('mentors'),
    program: shared.program, growth: shared.growth, invest: shared.invest, alumni: shared.alumniPage,
    season: () => shared.season('season'), rivals: shared.rivalsPage, offseason: () => shared.season('offseason'), history: () => shared.season('history'),
    achievements: shared.achievementsPage,
    event: shared.eventScreen, help: shared.help,
  };
  UI.render = function () {
    if (!G.state) {
      app.innerHTML = shared.menu();
      app.querySelectorAll('canvas[data-game]').forEach((cv) => V.preview(cv, D.game(cv.dataset.game)));
      return;
    }
    UI.tab = shared.ALIAS[UI.tab] || UI.tab;
    if (!screens[UI.tab]) UI.tab = 'hq';
    if (UI.tab === 'event') { if (!G.state.event) UI.tab = 'hq'; else shared.ensureNeed(); }
    const sec = shared.sectionOf(UI.tab);
    if (sec) UI.last[sec.id] = UI.tab;
    document.body.classList.toggle('notips', !UI.tipsOn());
    document.body.classList.toggle('inmatch', !!UI.live);
    const toasts = (G.state.toasts || []).map((id) => D.ACHIEVEMENTS.find((x) => x.id === id)).filter(Boolean);
    G.state.toasts = [];
    app.innerHTML = (toasts.length ? '<div class="toasts">' +
        toasts.map((a) => '<div class="toast">🏅 <b>' + a.name + '</b><span>' + a.desc + '</span></div>').join('') + '</div>' : '') +
        shared.topBar() + '<main>' + screens[UI.tab]() + '</main><footer>FTC Manager v' + G.VERSION +
        ' · unofficial fan project, not affiliated with <i>FIRST</i></footer>' + (UI.recap ? shared.recapModal() : shared.modal());
    shared.drawRecap();
    if (UI.live) V.refresh();
  };

  /* ---------- Actions ---------- */
  /** Offer a file to the browser's downloads. */
  shared.download = function (blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  /** Leave the career (it stays saved in its slot) for the main menu. */
  function toMenu() {
    V.stop(); G.state = null;
    Object.assign(UI, { need: null, live: null, liveDone: false, result: null, note: null, recap: null, tab: 'hq', last: {} });
  }
  function finishMatch(match, m) {
    const res = M.result(m);
    E.complete(G.state.event, match, res);
    UI.result = { match, res, log: m.log };
    UI.need = null; UI.live = null; UI.liveDone = false;
  }
  const act = {
    diff(v) { UI.diff = v; },
    decide(v) { const [id, i] = v.split(':'); C.decide(id, +i); },
    part(v) { const [id, n] = v.split(':'); C.buyPart(id, +n); },
    kit(v) { C.buyKit(v); },
    fillIdle() { C.fillIdle(); },
    hotel(v) { C.bookHotel(v); },
    pit(v) { C.setPit(v); },
    scoutSort(v) { UI.scoutSort = v; },
    inboxFilter(v) { UI.inboxFilter = v; },
    crew(v) { C.setScouts(+v); },
    offseason(v) { C.enterOffseason(v); },
    mode(v) { UI.mode = v; },
    game(v) { UI.game = v; },
    region(v) { UI.region = v; },
    nominate(v) { C.nominate(+v); },
    perk(v) { C.buyPerk(v); },
    endSingle() { G.wipe(); toMenu(); },
    ai(v) { UI.ai = v; },
    toMenu() { toMenu(); },
    deleteSlot(v) {
      const x = G.careers().find((y) => y.slot === +v);
      if (!x || !x.st || !confirm('Delete the career of ' + x.st.team.number + ' ' + x.st.team.name + '? This cannot be undone.')) return false;
      G.wipe(+v);
    },
    recap(v) { UI.recap = v; },
    closeRecap() { UI.recap = null; },
    saveRecap() { shared.saveRecap(); return false; },
    shareRecap() { shared.shareRecap(); return false; },
    realTeam() {
      const num = (document.getElementById('realnum') || {}).value;
      UI.real = { status: 'loading', num: num };
      G.RealTeam.lookup(num).then((r) => {
        const loc = r.team.location || {};
        UI.real = { status: 'ok', num: num, team: r.team, region: r.region, profile: r.profile, place: [loc.city, loc.state, loc.country].filter(Boolean).join(', ') };
        UI.name = r.team.name.slice(0, 28); UI.num = r.team.number;
        if (r.region) UI.region = r.region;
        UI.diff = 'real';
        UI.render();
      }, (err) => { UI.real = { status: 'error', num: num, msg: err.message }; UI.render(); });
    },
    new() {
      if (!G.freeSlot()) return false;
      G.slot = G.freeSlot();
      const real = UI.diff === 'real' && UI.real && UI.real.profile;
      C.newGame({ name: UI.name.trim() || 'Robo Rookies', number: U.clamp(parseInt(UI.num, 10) ||
            12345, 1, 99999), difficulty: real ? 'normal' : UI.diff, profile: real ? UI.real.profile : null, mode: UI.mode, region: UI.region, game: UI.game, ai: UI.ai });
      UI.tab = 'hq';
    },
    continue(v) { if (G.load(+v)) C.upgradeSave();
      if (G.state) UI.tab = G.state.event ? 'event' : 'hq'; },
    exportSave() {
      const text = G.exportSave();
      if (!text) return false;
      const st = G.state;
      shared.download(new Blob([text], { type: 'application/json' }), 'ftc-manager-' + st.team.number + '-season' + st.season + '.json');
      return false;
    },
    importSave() {
      if (G.state && !confirm('Loading a file replaces the career you are playing now. Continue?')) return false;
      if (!G.state && !G.freeSlot()) { alert('All ' + G.SLOTS + ' career slots are in use. Delete one first.'); return false; }
      document.getElementById('savefile').click();
      return false;
    },
    wipe() { if (confirm('Delete this career? This cannot be undone.')) { G.wipe(); toMenu(); } },
    tab(v) { UI.tab = shared.ALIAS[v] || v; },
    /** A top-bar section opens the page last used in it. */
    section(v) { const sec = shared.SECTIONS.find((x) => x.id === v); UI.tab = UI.last[v] || sec.pages[0][0]; },
    tips() { try { localStorage.setItem(TIPS_KEY, UI.tipsOn() ? 'off' : 'on'); } catch (err) { /* private mode: no preference kept */ } },
    advance() {
      const st = G.state, free = C.hours() - C.used();
      if (st.phase !== 'review' && C.nextEvent() && free > 0 &&
          !confirm(free + ' team hour' + (free === 1 ? ' is' : 's are') + ' unassigned this ' + C.turn() + '. Advance anyway?')) { UI.tab = 'build'; return; }
      if (C.pending()) { UI.tab = 'hq'; return; }
      const out = C.advanceWeek();
      if (out === 'event') UI.tab = 'event';
      else if (C.pending()) UI.tab = 'hq';
      else if (out === 'kickoff') UI.tab = 'build';
    },
    alloc(v) { const [id, d] = v.split(':'); C.setAlloc(id, +d); },
    allocMany(v) { v.split(',').forEach((x) => { const [id, d] = x.split(':'); C.setAlloc(id, +d); }); },
    workPace(v) { C.setPace(v); },
    morale(v) { C.boostMorale(v); },
    offbot() { C.startOffBot(); },
    pbot() { C.startPbot(); },
    effort(v) { const [id, k] = v.split(':'); C.setEffort(id, k); },
    buildStyle(v) { G.state.buildStyle = v; },
    buyShort() { C.buyShortfall(); },
    bteam() { C.startBTeam(); },
    closeBteam() { if (confirm('Fold the B team into the main team? Its students stop competing separately.')) C.closeBTeam(); },
    summer(v) { C.startSummer(v); },
    fll() { C.startFll(); },
    moveUp() { const n = D.HOMES[(G.state.home || 0) + 1]; if (!confirm('Move into a ' + n.name.toLowerCase() + ' for ' + U.money(n.cost) + '? It also costs ' + U.money(n.running) + ' every season.')) return false; C.moveUp(); },
    moveDown() { if (!confirm('Give up this building? Nothing is refunded, and the team will be sad to go (−6 morale).')) return false; C.moveDown(); },
    scholarship(v) { C.scholarship(v); },
    rookieGrant() { C.rookieGrant(); },
    hostEvent() { C.hostEvent(); },
    closeFll(v) { if (confirm('Fold this FLL team? The families will be disappointed (−1 reputation).')) C.closeFll(+v); },
    upgrade(v) { if (C.startUpgrade(v)) C.setAlloc(v, 10); },
    hireMentor(v) { C.invite(+v); },
    dismiss(v) { C.dismiss(+v); },
    pitch(v) { C.pitch(+v); },
    buy(v) { C.buy(v); },
    closeCongrats() { C.closeCongrats(); },
    coachMentor(v) { C.setMentorCoach(+v); },
    clearCoach() { C.clearMentorCoach(); },
    closeKickoff() { G.state.modal = null; UI.tab = 'build'; },
    nextSeason() { C.nextSeason(); UI.tab = 'hq'; },
    plan(v) { const [k, x] = v.split(':'); G.state.plan[k] = x; },
    watch() {
      const match = UI.need.match;
      UI.live = { match, m: E.build(G.state.event, match, G.state.plan) };
      UI.need = null; UI.liveDone = false;
      UI.render();
      V.start(UI.live.m, () => { UI.liveDone = true; UI.render(); });
      return false;
    },
    practice(v) { C.practiceBlock(v); },
    presenter(v) { C.togglePresenter(v); },
    startInterview() { C.startInterview(); },
    answer(v) { C.answer(+v); },
    simQuals() {
      const ev = G.state.event;
      if (C.interviewOpen() && !confirm('Nobody has been to the judging interview yet, and you may not get another chance. Simulate anyway?')) return false;
      let need = UI.need, played = 0;
      while (need && need.need === 'match' && need.match.kind === 'qual') {
        const m = E.build(ev, need.match, G.state.plan);
        M.run(m);
        E.complete(ev, need.match, M.result(m));
        played++;
        need = E.advance(ev);
      }
      const s = ev.stats.P;
      UI.need = need; UI.result = null;
      UI.note = played + ' qualification match' + (played === 1 ? '' : 'es') + ' simulated. You are ' + s.w + '-' + s.l + '-' + s.t + ', ranked ' +
        (E.rankings(ev).indexOf('P') + 1) + ' of ' + ev.teams.length + '.';
    },
    quick() { const match = UI.need.match, m = E.build(G.state.event, match, G.state.plan); M.run(m); finishMatch(match, m); },
    speed(v) { V.speed = +v; },
    skip() { V.skip(); },
    pace(v) { const p = V.player(); if (p) p.plan.pace = v; },
    liveRole(v) { const p = V.player(); if (!p) return; p.plan.role = v; if (v !== 'defend' && p.state === 'defend') p.state = 'idle'; },
    partner(v) { G.state.partnerPlan = Object.assign({ role: 'auto', focus: 'high', end: 'normal' }, G.state.partnerPlan, { role: v }); },
    endnow() { const p = V.player(); if (p) p.endNow = true; },
    finishLive() { V.stop(); finishMatch(UI.live.match, UI.live.m); },
    next() { UI.result = null; },
    pick(v) { G.state.event.playerPick = v; UI.need = null; },
    invite(v) { G.state.event.inviteAnswer = v === '1'; UI.need = null; },
    starter() { C.buyStarter(); },
    joinOA() { C.joinOA(); },
    leaveOA() { if (!confirm('Leave the Open Alliance? It costs ' + D.OPEN_ALLIANCE.leaveRep + ' reputation.')) return false; C.leaveOA(); },
    leave() { C.finishEvent(); UI.need = null; UI.tab = 'hq'; },
  };

  /* ---------- Hover cards ---------- */
  /* Hover cards: one floating box that follows whatever [data-tip] element the pointer is on. */
  const tipBox = document.createElement('div');

  /* ---------- Events from the page ---------- */
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-a]');
    if (!el || el.disabled) return;
    const fn = act[el.dataset.a];
    if (!fn) return;
    if (['watch', 'quick', 'pick', 'invite', 'leave', 'next'].includes(el.dataset.a)) UI.note = null;
    if (!G.state && document.getElementById('tn')) { UI.name = document.getElementById('tn').value; UI.num = document.getElementById('tnum').value; }
    const was = UI.tab;
    if (fn(el.dataset.v) === false) return;
    G.save();
    UI.render();
    if (UI.tab !== was) window.scrollTo(0, 0);
  });
  tipBox.className = 'hovercard';
 tipBox.hidden = true;
 document.body.appendChild(tipBox);
  document.addEventListener('mouseover', (ev) => {
    const el = ev.target.closest && ev.target.closest('[data-tip]');
    if (!el) { tipBox.hidden = true; return; }
    tipBox.textContent = el.dataset.tip; tipBox.hidden = false;
    const r = el.getBoundingClientRect(), w = tipBox.offsetWidth, h = tipBox.offsetHeight;
    tipBox.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left)) + 'px';
    tipBox.style.top = (r.bottom + 6 + h > window.innerHeight ? r.top - h - 6 : r.bottom + 6) + 'px';
  });
  document.addEventListener('scroll', () => { tipBox.hidden = true; }, true);
  document.addEventListener('change', (ev) => {
    if (ev.target.id === 'savefile') {
      const f = ev.target.files[0];
      ev.target.value = '';
      if (!f) return;
      f.text().then((text) => {
        // From the menu a loaded file gets a slot of its own; in a career it takes that career's place.
        const back = G.slot;
        if (!G.state) G.slot = G.freeSlot() || back;
        const why = G.importSave(text);
        if (why) { G.slot = back; alert(why); return; }
        C.upgradeSave();
        V.stop(); Object.assign(UI, { need: null, live: null, result: null, note: null });
        UI.tab = G.state.event ? 'event' : 'hq';
        UI.render();
      });
      return;
    }
    const any = ev.target.closest('[data-c]');
    if (any && any.dataset.c === 'game') { UI.game = any.value; return; }
    if (any && any.dataset.c === 'hours') { C.setHours(any.dataset.v, any.value); G.save(); UI.render(); return; }
    if (any && any.dataset.c === 'role') { C.setRole(any.dataset.v, any.value); G.save(); UI.render(); return; }
    const el = ev.target.closest('[data-c="concept"]');
    if (!el) return;
    const sub = G.state.robot.subs[el.dataset.v];
    if (sub.level === 0 && !sub.active || confirm('Switch design concept? The subsystem drops to level ' + Math.floor(sub.level / 2) +
          ' and any project in progress is lost.')) C.setConcept(el.dataset.v, el.value);
    G.save();
    UI.render();
  });
  UI.render();
})(window.FTC);
