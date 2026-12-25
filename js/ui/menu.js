/* FTC Manager — UI: the main menu */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, UI = G.UI, shared = G.UI.shared;
  const { btn, e, seg } = G.UI.kit;

  /* ---------- Main menu ---------- */
  const gameCard = (g) => '<button class="gamecard ' + (UI.game === g.id ? 'on' : '') + '" data-a="game" data-v="' + g.id + '"><canvas data-game="' +
    g.id + '"></canvas><b>' + g.name + '</b><span class="muted">' + (g.year ? C.yearLabel(g.year) : 'Simulated') + '</span></button>';
  function regionCard(r) {
    const field = r.strength >= 6 ? 'Brutal' : r.strength >= 3 ? 'Strong' : r.strength >= -1 ? 'Average' : 'Gentle';
    const lvl = (x) => (x >= 1.25 ? 'High' : x >= 1.05 ? 'Above avg' : x > 0.95 ? 'Average' : 'Low');
    return '<button class="opt region ' + (UI.region === r.id ? 'on' : '') + '" data-a="region" data-v="' + r.id + '"><b>' + r.name + '</b> · ' +
      (r.format === 'league' ? 'League' : 'Qualifiers') +
      '<div class="muted">' + r.desc + '</div><div class="rstats"><span>Field <b>' + field + '</b></span><span>Worlds spots <b>' + r.worlds +
      '</b></span><span>Travel <b>' + lvl(r.travel) + '</b></span><span>Sponsors <b>' + lvl(r.sponsors) + '</b></span></div></button>';
  }
  /** "Play as your real team": look a team up on FTCScout and start from its history. */
  function realTeamField() {
    const r = UI.real || {};
    const msg = r.status === 'loading' ? 'Looking up team ' + e(r.num) + ' on FTCScout…'
      : r.status === 'error' ? '<span class="bad">' + e(r.msg) + '</span>'
      : r.status === 'ok' ? 'Found <b>' + e(r.team.number + ' ' + r.team.name) + '</b>' + (r.place ? ' from ' + e(r.place) : '') + '. ' +
        (r.region ? 'Home region set to ' + e(D.homeRegion(r.region).name) +
          '. ' : 'Its home region isn\'t one of the ten in the game, so pick the closest one below. ') +
          'Starting situation set from its record; you can still change anything.'
      : 'Enter your FTC team number to start with its real name, region and a starting situation built from its record on FTCScout.';
    return '<div class="field"><label for="realnum">Play as your real team</label><div class="row"><input id="realnum" type="number" min="1" max="99999" inputmode="numeric" placeholder="Team number" value="' +
      e(r.num || '') + '" style="max-width:160px">' +
      btn(r.status === 'loading' ? 'Looking up…' : 'Look up', 'realTeam', undefined, { cls: 'small', off: r.status === 'loading' }) +
        '</div><div class="muted" style="margin-top:6px" role="status">' + msg + '</div></div>';
  }
  /** The save slots: pick up a career, or delete one to make room. */
  function careersCard(careers) {
    const used = careers.filter((x) => x.st), row = ({ slot, st }) => '<tr><td><b class="num">' + st.team.number + '</b> <b>' + e(st.team.name) + '</b><div class="muted">' +
      (st.mode === 'single' ? 'Single season' : 'Season ' + st.season) + ' · ' + (st.kickoff ? D.game(st.game).name + ' · ' : '') + C.yearLabel(st.year) + ' · ' + (st.period === 'pre' ? D.MONTHS[Math.min(st.month, D.MONTHS.length - 1)] : 'Week ' + st.week) +
      '</div></td><td class="num">' + U.money(st.team.money) + '<div class="muted">rep ' + Math.round(st.team.rep) + '</div></td><td class="right"><span class="row" style="justify-content:flex-end">' +
      btn('Continue', 'continue', slot, { cls: 'primary small' }) + btn('Delete', 'deleteSlot', slot, { cls: 'small' }) + '</span></td></tr>';
    return '<div class="card" style="margin:14px 0"><div class="row spread"><h3>Your careers (' + used.length + ' of ' + G.SLOTS + ')</h3>' +
      btn('Load from file', 'importSave', undefined, { cls: 'small' }) + '</div>' + (used.length ? '<table>' + used.map(row).join('') + '</table>' : '<p class="muted" style="margin:0">None yet. Start one below, or load a save file.</p>') + '</div>';
  }
  function menu() {
    const careers = G.careers(), full = careers.every((x) => x.st);
    return '<div class="menu"><div class="logo">FTC <span>MANAGER</span></div>' +
      '<p class="muted">Run a robotics team from the garage to the World Championship. You don\'t drive the robot. You build the program behind it.</p>' +
      careersCard(careers) +
      '<div class="card"><h2>New career</h2>' + realTeamField() +
      '<div class="field"><label for="tn">Team name</label><input id="tn" type="text" maxlength="28" value="' + e(UI.name) + '"></div>' +
      '<div class="field"><label for="tnum">Team number</label><input id="tnum" type="number" min="1" max="99999" value="' + e(UI.num) + '"></div>' +
      '<div class="field"><label>Mode</label>' + seg('mode', UI.mode, [['career', 'Career'], ['single', 'Single season']]) +
      '<div class="muted" style="margin-top:6px">' + (UI.mode === 'career' ? D.CAREER_SEASONS + ' seasons: ' + D.REAL.map((g) => g.name).join(', ') + '.'
        : 'One season of the game you pick, graded S to D.') + '</div>' +
      (UI.mode === 'single' ? '<h3 style="margin-top:12px">FTC seasons</h3><div class="games">' + D.REAL.map(gameCard).join('') +
        '</div><h3 style="margin-top:12px">Simulated games</h3><div class="games">' + D.SIM.map(gameCard).join('') + '</div>' : '') + '</div>' +
      '<div class="field"><label>Home region</label><div class="regions">' + D.HOME_REGIONS.map(regionCard).join('') + '</div>' +
      '<div class="muted" style="margin-top:6px">Qualifier regions play two qualifying tournaments, each with playoffs and awards. League regions play three league meets with carried-over standings, then a League Tournament. Region profiles are made up for gameplay, not a description of the real regions.</div></div>' +
      '<div class="field"><label>Starting situation</label>' +
      (UI.real && UI.real.profile ? '<button class="opt ' + (UI.diff === 'real' ? 'on' : '') + '" data-a="diff" data-v="real"><b>' +
        e(UI.real.team.number + ' ' + UI.real.team.name) + '</b> · ' + U.money(UI.real.profile.money) +
        '<div class="muted">' + e(UI.real.profile.desc) + ' Reputation ' + UI.real.profile.rep + ', ' + UI.real.profile.roster + ' students.</div></button>' : '') +
      Object.keys(D.DIFFICULTY).map((k) => { const d = D.DIFFICULTY[k]; return '<button class="opt ' + (UI.diff === k ? 'on' : '') +
          '" data-a="diff" data-v="' + k + '"><b>' + d.name + '</b> · ' + U.money(d.money) + '<div class="muted">' + d.desc + '</div></button>'; }).join('') +
      '</div><div class="field"><label>Rival teams</label>' + seg('ai', UI.ai, Object.keys(D.AI).map((k) => [k, D.AI[k].name])) +
      '<div class="muted" style="margin-top:6px">' + D.AI[UI.ai].desc + '</div></div>' +
      btn('Start career', 'new', undefined, { cls: 'primary big', off: full }) + (full ? '<p class="muted">All ' + G.SLOTS + ' career slots are in use. Delete one above to start another.</p>' : '') + '</div>' +
      '<p class="muted" style="margin-top:14px">An unofficial fan project. Not affiliated with or endorsed by <i>FIRST</i>. Real season games are simplified for the simulation.</p></div>';
  }

  Object.assign(shared, { menu });
})(window.FTC);
