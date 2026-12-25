/* FTC Manager — UI: the top bar: sections, pages and headline numbers */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, UI = G.UI, shared = G.UI.shared;
  const { btn, e } = G.UI.kit;

  /* ---------- Sections and pages ---------- */
  /** The top bar's sections, each with its pages as sub-tabs. The first page is where a section opens. */
  const SECTIONS = [
    { id: 'hq', name: 'HQ', pages: [['hq', 'Overview'], ['inbox', 'Inbox']] },
    { id: 'robot', name: 'Robot', pages: [['build', 'Build'], ['skills', 'Skills'], ['shop', 'Parts & Shop'], ['workshop', 'Workshop']] },
    { id: 'team', name: 'Team', pages: [['team', 'Students'], ['mentors', 'Mentors']] },
    { id: 'program', name: 'Program', pages: [['program', 'Budget & sponsors'], ['growth', 'Growth'], ['invest', 'Invest'], ['alumni', 'Alumni']] },
    { id: 'season', name: 'Season', pages: [['season', 'Calendar & game'], ['rivals', 'Rivals & scouting'], ['offseason', 'Offseason events'], ['history', 'History & banners'], ['achievements', 'Achievements']] },
  ];
  /** Old page ids from earlier versions and saves. */
  const ALIAS = { sponsors: 'program', inventory: 'shop' };
  const sectionOf = (page) => SECTIONS.find((x) => x.pages.some((pg) => pg[0] === page));
  UI.last = {};

  /* ---------- Top bar ---------- */
  function topBar() {
    const st = G.state, pend = C.pending(), here = sectionOf(UI.tab);
    const tabs = SECTIONS.map((x) => [x.id, x.name + (x.id === 'hq' && pend ? ' (' + pend + ')' : '')]);
    if (st.event) tabs.push(['event', 'Event ●']);
    tabs.push(['help', '<span class="long">How to play</span><span class="short">Help</span>']);
    const isOn = (id) => (here ? here.id === id : UI.tab === id);
    const subs = here && here.pages.length > 1 ? '<div class="subnav"><div class="subnav-in">' +
      here.pages.map((pg) => '<button class="' + (UI.tab === pg[0] ? 'on' : '') + '" data-a="tab" data-v="' + pg[0] + '">' + pg[1] +
      (pg[0] === 'inbox' && pend ? ' (' + pend + ')' : '') + '</button>').join('') + '</div></div>' : '';
    const adv = st.event ? btn('Go to event', 'tab', 'event', { cls: 'primary' })
      : st.phase === 'review' ? '' : btn('Advance ' + C.turn() + ' ▶', 'advance', undefined, { cls: 'primary' });
    return '<div class="top"><div class="top-in"><span class="badge">' + st.team.number + '</span><span class="teamname">' + e(st.team.name) + '</span>' +
      '<div class="kpis"><span class="kpi">' + (st.kickoff ? '<span class="gname">' + D.game(st.game).name + ' </span>' : '') + '<b>' +
      C.yearLabel(st.year) + '</b> · <b>' + C.dateLabel() + '</b></span>' +
      '<span class="kpirow"><span class="kpi">Budget <b class="' + (st.team.money < 0 ? 'bad' : '') + '">' + U.money(st.team.money) + '</b></span>' +
      '<span class="kpi"><span class="long">Reputation</span><span class="short">Rep</span> <b>' + Math.round(st.team.rep) +
      '</b></span><span class="kpi">Morale <b>' + Math.round(st.morale) + '</b></span></span>' + adv + '</div></div>' +
      '<nav>' + tabs.map((t) => '<button class="' + (isOn(t[0]) ? 'on' : t[0] === 'event' || (t[0] === 'hq' && pend) ? 'alert' : '') + '" data-a="' +
        (SECTIONS.some((x) => x.id === t[0]) ? 'section' : 'tab') + '" data-v="' + t[0] + '">' + t[1] + '</button>').join('') +
      '<button class="tipsw" data-a="tips" title="Show or hide the explanations of how things work">Tips: ' + (UI.tipsOn() ? 'on' : 'off') +
      '</button></nav>' + subs + '</div>';
  }

  Object.assign(shared, { ALIAS, SECTIONS, sectionOf, topBar });
})(window.FTC);
