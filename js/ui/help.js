/* FTC Manager — UI: the How to play page */
(function (G) {
  'use strict';
  const D = G.Data, UI = G.UI, shared = G.UI.shared;
  const { btn } = G.UI.kit;

  /* ---------- How to play ---------- */
  function help() {
    return '<div class="card help"><h2 style="margin-top:0">How to play</h2><p>You manage a robotics team across many seasons. A turn is a month in the offseason and a week in season.</p>' +
      '<h2>Finding your way</h2>' +
      '<ul><li>The top bar has five sections, each with its pages in a second row: <b>HQ</b> (overview and inbox), <b>Robot</b> (build, skills, parts and shop, workshop), <b>Team</b> (students and mentors), <b>Program</b> (budget and sponsors, growth, invest, alumni) and <b>Season</b> (calendar and game, rivals and scouting, offseason events, history, achievements). A section opens on the page you last used in it.</li>' +
      '<li><b>HQ</b> shows decisions to answer right there and lists what else needs attention this turn, with a button to the page that deals with it. The Build page has hours for everything, skills in progress included, so a normal turn is HQ, Build, Advance.</li>' +
      '<li>The <b>Tips</b> switch at the end of the tab bar shows or hides the explanations on every page. Tips are on in your first season.</li>' +
      '<li class="phone">On a phone the five sections sit in a bar at the bottom of the screen, and the pages of the section you are in sit under the header.</li></ul>' +
      '<p class="phone">' + btn('Tips: ' + (UI.tipsOn() ? 'on' : 'off'), 'tips', undefined, { cls: 'small' }) +
      ' <span class="muted">shows or hides the explanations on every page.</span></p>' +
      '<h2>The season</h2>' +
      '<ul><li><b>Offseason (' + D.MONTHS[0] + ' to ' + D.MONTHS[D.MONTHS.length - 1] +
      '):</b> one turn is a month. Raise money, pitch sponsors, bring on mentors, train students and buy parts at list price. Vendors launch new products in ' +
      D.MONTHS[D.VENDOR_MONTH] + '.</li>' +
      '<li><b>Kickoff (September):</b> the game is revealed and turns become weekly. Read the scoring: every game rewards different robots.</li>' +
      '<li><b>Build and compete:</b> Qualifiers in weeks ' + D.WEEKS.q1 + ' and ' + D.WEEKS.q2 +
      ' (or, in a league region, three meets and a League Tournament). Advance from either to your region\'s championship (week ' + D.WEEKS.regional +
      '), and from there to the World Championship (week ' + D.WEEKS.worlds +
      '). How many teams go on to Worlds depends on your region. Worlds runs as ' + D.WORLDS_DIVISIONS.length + ' divisions of ' +
      D.WORLDS_DIVISION_SIZE + ' teams, each with its own qualification matches and playoffs. The division winners then meet on the da Vinci field: a round robin where each plays every other once, then the top two play the finals, first to two wins. You keep improving the robot between events.</li></ul>' +
      '<h2>Building the robot</h2>' +
      '<ul><li>Each week the team has a pool of <b>hours</b>, shown as one bar. Split them between subsystem projects and other jobs by typing hours in.</li>' +
      '<li>Every project has a <b>standard number of hours</b>. Your efficiency in that discipline (skills, mentors, equipment, morale) decides how much of it one of your hours gets done.</li>' +
      '<li>Pick a <b>design concept</b> per subsystem. Simple concepts are cheap and fast but top out early. Advanced ones cost more money and work.</li>' +
      '<li>Every upgrade costs <b>reliability</b>. Spend hours on Test & Tune before an event or watch your robot die on the field.</li>' +
      '<li><b>Driver practice</b> makes cycles faster and penalties rarer.</li>' +
      '<li><b>At kickoff</b> the vendors release a <b>starter bot</b>: a kit that gives every subsystem you have not started a working level 1 in one week. Community teams also build a <b>Robot in 30 Hours</b> and post it; watch their builds or run your own weekend.</li>' +
      '<li>Join the <b>Open Alliance</b> (Season page) to post your build in public: a few hours each turn for less work on every subsystem, plus reputation and outreach.</li>' +
      '<li><b>Morale</b> scales how much every hour gets done. Buy a pizza night, a team outing or team shirts on the Team page, or set the Pace on the Build page to a light week (fewer hours, more morale) or overtime (more hours, less morale).</li></ul>' +
      '<h2>Parts and the inbox</h2>' +
      '<ul><li>Every upgrade is built from <b>parts</b>. Starting an upgrade uses what is in your inventory and buys the rest. Parts cost ' +
      Math.round(D.IN_SEASON_MARKUP * 100) + '% more once the season starts, and the shop can <b>sell out</b> of a part for a week, most often right after kickoff. Upgrades never wait for parts: anything the shop is out of comes from a second vendor at +' +
      Math.round(D.ALT_VENDOR.markup * 100) + '%. Stock up over the summer.</li>' +
      '<li>The <b>skill tree</b> on the Skills page is studied with team hours, in or out of season, and you can split hours across several skills at once. Skills are permanent: some make work go further, and the advanced design concepts cannot be built without theirs.</li>' +
      '<li><b>Offseason events</b> under Season → Offseason events are optional summer tournaments played with your <b>offseason robot</b>: rebuild last season\'s robot, or build one for an older game if you are new, in stages on the Build page. Sign up before the month they are held. A strong <b>Regional Championship</b> finish that misses Worlds can still earn a <b>Premier Event</b> invitation: a big summer capstone event with teams from many regions, played the next June or July with that season\'s robot. You pick one, and a team can go to Worlds or a Premier Event, never both. The <b>drivetrain</b> is the one subsystem you can start building before kickoff, and the Build page also lists one-off <b>summer projects</b> (a summer camp, a code library, a sponsor tour and more).</li>' +
      '<li><b>FLL feeder teams</b> under Program → Growth cost team hours each turn but add outreach and, after a season, send freshmen who already know robots.</li>' +
      '<li><b>Field kits</b> are this season\'s game elements to practise on. Preorder one on the Parts &amp; Shop page before kickoff; afterwards they cost ' +
      Math.round(D.FIELD_MARKUP * 100) + '% more and take ' + D.FIELD_DELAY + ' weeks to arrive.</li>' +
      '<li>Leftover parts carry over, and half of the parts on last year\'s robot are salvaged.</li>' +
      '<li>The <b>inbox</b> brings decisions: sponsor requests, breakdowns, student issues. You must answer them before the calendar moves on.</li></ul>' +
      '<h2>Events</h2>' +
      '<ul><li>Matches are 2 v 2: 30 seconds of autonomous, then two minutes of driving, with endgame tasks in the last 30 seconds.</li>' +
      '<li>Win = 2 ranking points, tie = 1. The number of playoff alliances depends on the field: 2 for up to 10 teams, 4 for 11 to 20, 6 for 21 to 40 and 8 for 41 to 64. The top-ranked teams become alliance captains and each picks one partner, in rank order. A captain can pick another captain; the captains below move up and the best unpicked team becomes the newest captain. A team that declines an invitation can still lead its own alliance but cannot be picked by anyone else.</li>' +
      '<li>Students who are not on the drive team form your <b>event crew</b>. Split them between scouts, who make your reports on other teams more accurate (their notes carry on to later events in the season, at half weight), and the pit, where each adds reliability. If you finish as a captain, the scouts recommend who to pick.</li>' +
      '<li>Playoffs are <b>double elimination</b>, one match at a time: lose once and you drop to the lower bracket, lose twice and you are out. Ties are replayed. In the finals the lower-bracket winner has to beat the upper-bracket winner twice.</li>' +
      '<li>You can watch a match, quick-sim it, or simulate every remaining qualification match at once and pick the event up at alliance selection.</li>' +
      '<li>Advancement goes to the Inspire Award winner, the winning and finalist alliances, the Think Award winner, then by rank. Nominate a mentor under Team → Mentors for the Compass Award. After a great season your students might have plans of their own for it. The <b>World Inspire Award</b> is the highest honour in the game and transforms your program. A great portfolio and outreach record can carry a team with an average robot.</li>' +
      '<li>Each robot plays a <b>role</b>: score, play defense or feed its partner. Every game has a strategy that wins it (see the scouts\' read at kickoff), and AI teams work it out over the season. As a playoff captain you give your partner orders.</li>' +
      '<li>Upgrades are built <b>Rush</b>, <b>Standard</b> or <b>Thorough</b>, and projects can hit setbacks that add rework. A practice robot keeps the competition robot fresh.</li>' +
      '<li>During a live match you can make <b>coach calls</b>: push for speed at the risk of breakdowns and penalties, play it safe, or send the robot to the endgame early.</li></ul>' +
      '<h2>People and rivals</h2>' +
      '<ul><li>Every student has a <b>trait</b> or two (hover to see what it does), a <b>dream</b> and maybe a <b>best friend</b>. Pick the drive team with traits in mind, keep friends together on it, and help seniors reach their dreams before they graduate.</li>' +
      '<li>Two <b>rivals</b> are at every local event. Matches against them heat the rivalry up, and grudge matches are worth more to win and cost more to lose. They also go after your sponsor prospects and the mentor market.</li>' +
      '<li>Season → <b>Rivals &amp; scouting</b> lists what every team you have seen really scored. Teams you play with often become better partners and are likelier to pick you.</li>' +
      '<li>Before your first match, use the <b>practice day</b> blocks. At events with judged awards, send two students to the <b>judging interview</b>: say what your program has really done.</li></ul>' +
      '<h2>The long game</h2>' +
      '<ul><li>Once money is coming in, Program → <b>Invest</b> has buildings, scholarships, rookie team grants and your own invitational. Equipment and buildings cost upkeep every summer; the Budget page lists what is due.</li></ul>' +
      '<ul><li>Meeting your season goal brings a grant and reputation. Reputation unlocks better sponsors, mentors and recruits.</li>' +
      '<li>Reputation fades: every summer it loses ' + Math.round(D.REP.fade * 100) + '% of whatever is above ' + D.REP.floor +
      ', and gains get smaller the higher it is. Missing a top-tier goal costs more too.</li>' +
      '<li>Seniors graduate. Train the younger students before you need them.</li>' +
      '<li>The <b>program</b> grows in four tiers, from garage club to flagship program, as you build seasons, reputation and banners. Each tier brings school funding every season and a bigger roster. From the second tier you can start a <b>B team</b> under Program → Growth: it costs money and coaching hours, plays the autumn qualifier on its own and sends trained students up to the main team.</li>' +
      '<li><b>Alumni</b> stay in touch. Some years later they may come back as discounted mentors, judges, sponsors with a soft spot for you, fund drives, or coaches of a rival team.</li>' +
      '<li>The <b>robot wears out</b>: every match and hour of driving adds wear, which costs reliability and, when heavy, performance. Assign Maintenance hours to fix it. Before each event the robot goes through <b>inspection</b>: a fresh upgrade, a half-built project, low reliability or heavy wear raise the chance it misses your first match or two.</li></ul>' +
      '<h2>Save</h2><p>The game autosaves in this browser after every action, in one of ' + G.SLOTS + ' career slots. The main menu lists them all, so you can switch between careers. Download a copy to keep it safe, move it to another computer or browser, or go back to an earlier point later.</p><div class="row">' +
      btn('Download save file', 'exportSave', undefined, { cls: 'primary' }) + btn('Load from file', 'importSave') +
        btn('Main menu', 'toMenu') + btn('Delete this career', 'wipe') + '</div></div>';
  }

  Object.assign(shared, { help });
})(window.FTC);
