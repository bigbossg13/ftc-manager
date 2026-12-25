/* FTC Manager — UI: the other Robot pages: skills, parts and workshop */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, shared = G.UI.shared;
  const { bar, btn, e, pips, tip } = G.UI.kit;

  /* ---------- Skills ---------- */
  function skills() {
    const t = C.tree(), study = C.studyHours(), free = C.hours() - C.used();
    const learned = D.SKILLS.filter((k) => C.has(k.id)).length;
    const levels = D.SKILLS.reduce((a, k) => a + C.lvl(k.id), 0), maxLevels = D.SKILLS.reduce((a, k) => a + k.max, 0);
    const cols = Object.keys(D.BRANCHES).map((b) => '<div class="branch"><h3>' + D.BRANCHES[b] + ' <span class="tag">×' +
        C.eff(C.skillKey(D.SKILLS.find((k) => k.branch === b).id)).toFixed(2) + '</span></h3>' + D.SKILLS.filter((k) => k.branch === b).map((k) => {
      const key = C.skillKey(k.id), lv = C.lvl(k.id), done = C.maxed(k.id), lock = C.skillLocked(k.id), prog = t.progress[k.id] ||
        0, n = G.state.alloc[key] || 0, need = C.skillHours(k.id);
      const eta = n ? Math.ceil((need - prog) / (n * C.eff(key))) : 0;
      if (lock && !lv) return '<div class="node lock compact' + (k.req ? ' child' : '') + '" title="' + e(k.desc) + '"><b>' + k.name +
        '</b><span class="tag">' + lock + '</span></div>';
      const lvTxt = k.max > 1 ? '<div class="row spread" style="margin-top:4px"><span class="muted">Level ' + lv + ' / ' + k.max +
        (lv ? ' · effect ×' + C.power(k.id) : '') + '</span>' + pips(lv, k.max) + '</div>' : '';
      return '<div class="node ' + (done ? 'done' : n ? 'cur' : lock ? 'lock' : lv ? 'part' : '') + (k.req ? ' child' : '') + '"><b>' + k.name +
        '</b><div class="muted">' + k.desc + '</div>' + lvTxt +
        (done ? '<span class="tag a">' + (k.max > 1 ? 'Mastered' : 'Learned') + '</span>'
          : '<div class="muted" style="margin-top:6px">' + (lv ? 'Level ' + (lv + 1) + ': ' : '') + Math.floor(prog) + ' / ' + need + ' h' +
          (n ? ' · about ' + eta + ' ' + C.turn() + (eta === 1 ? '' : 's') : '') + '</div>' + bar(prog / need * 100) +
            '<div style="margin-top:8px">' + (lock ? '<span class="tag">' + lock + '</span>' : shared.stepper(key)) + '</div>') + '</div>';
    }).join('') + '</div>').join('');
    return '<div class="grid"><div class="card c12"><div class="row spread"><div><h2>Skill development</h2><span class="muted">' + learned + ' of ' +
      D.SKILLS.length + ' skills learned, ' + levels + ' of ' + maxLevels +
      ' levels. Give hours to any skill that is open, as many at once as you like, in or out of season.</span></div>' +
      '<div class="right"><b>' + study + ' h</b> on skills this ' + C.turn() + '<div class="muted">' + free + ' h unassigned</div></div></div>' + shared.hoursBar(false) +
      (G.state.kickoff ? '<p style="margin-top:10px">' +
        (C.launcherGame() ? '<span class="tag a">Launcher game</span> This season\'s scorer is a launcher, so Shooter skills pay off in full.' : '<span class="tag">Not a launcher game</span> Shooter skills do little this season (Flywheel Tuning still gives +1 Scoring).') + '</p>' : '') +
      tip('Each skill has a standard number of hours. Shooter skills are studied with your students\' mechanical skill and Electrical with their software skill. The multiplier beside each branch is your efficiency there: how much of that one of your hours gets done. Most skills have three levels: level 2 makes the effect ×1.5 and level 3 doubles it, but each level takes more hours. Skills that unlock a design concept have one level. When seniors graduate they can take know-how with them: a skill may slip a level, more likely in branches where the seniors were strongest. Mentors in that branch and a strong engineering portfolio protect it.') + '</div>' +
      '<div class="card c12"><div class="tree">' + cols + '</div></div></div>';
  }

  /* ---------- Parts & Shop: what the team has, what it needs and what it can buy ---------- */
  function shop() {
    const st = G.state, need = C.shortfall(), planned = C.plannedParts();
    const rows = D.PARTS.map((p) => {
      const price = C.partPrice(p.id), left = C.stock(p.id), have = st.inventory[p.id] || 0, want = planned[p.id] || 0;
      return '<tr><td><b>' + p.name + '</b>' + (p.desc ? '<div class="muted">' + p.desc + '</div>' : '') + '</td>' +
        '<td class="num right"><b>' + have + '</b></td><td class="num right ' + (want > have ? 'warn' : '') + '">' + want +
        '</td><td class="num right muted">' + (st.robot.used[p.id] || 0) + '</td>' +
        '<td class="num right">' + U.money(price) + (left ? '' : '<div class="muted">' + U.money(C.altPrice(p.id)) + ' elsewhere</div>') +
        '</td><td class="num right">' + (left ? left : '<span class="tag s">Sold out</span>') + '</td>' +
        '<td class="right"><span class="seg">' + [1, 5, 10].map((n) => { const cost = C.partCost(p.id, n);
            return btn('+' + n, 'part', p.id + ':' + n, { off: st.team.money < cost, title: 'Buy ' + n + ' for ' + U.money(cost) +
                  (left < n ? ' (' + (n - left) + ' from ' + D.ALT_VENDOR.name + ')' : '') }); }).join('') + '</span></td></tr>';
    }).join('');
    const short = Object.keys(need), cost = C.shortfallCost(), value = D.PARTS.reduce((a, p) => a + (st.inventory[p.id] || 0) * p.price, 0);
    const buyAll = short.length ? '<div class="row spread" style="margin-top:10px"><span class="muted">The next upgrades are short of ' +
      short.map((id) => need[id] + '× ' + D.part(id).name).join(', ') + '.</span>' +
        btn('Buy what\'s missing · ' + U.money(cost), 'buyShort', '', { off: st.team.money < cost, cls: 'small primary', title: st.team.money < cost ? 'Not enough money' : '' }) + '</div>'
      : '<p class="muted" style="margin-top:10px">You have every part the next upgrades need.</p>';
    const vend = C.vendorOpen() ? '<div class="scroll"><table>' +
      st.vendor.map((id) => { const x = D.VENDOR.find((p) => p.id === id); return '<tr><td><b>' + x.name + '</b> <span class="muted">' + x.vendor +
          '</span><div class="muted">' + x.desc + '</div></td><td class="right">' +
        (st.perks[id] ? '<span class="tag a">In use</span>' : btn(U.money(x.cost), 'perk', id, { off: st.team.money < x.cost, cls: 'small' })) +
        '</td></tr>'; }).join('') + '</table></div>' + tip('Good for this season only: next year\'s game needs next year\'s products.')
      : '<p class="muted">Vendors announce this year\'s products in ' + D.MONTHS[D.VENDOR_MONTH] + '.</p>';
    return '<div class="grid"><div class="card c12"><div class="row spread"><h3>Parts</h3><span class="tag ' + (C.inPre() ? 'a' : '') + '">' +
      (C.inPre() ? 'Offseason: list price' : 'In season: +' + Math.round(D.IN_SEASON_MARKUP * 100) + '% rush shipping') + '</span></div>' +
      '<div class="scroll"><table><tr><th>Part</th><th class="right">You have</th><th class="right">Next upgrades need</th><th class="right">Used this season</th><th class="right">Price</th><th class="right">At the shop</th><th class="right">Buy</th></tr>' +
      rows + '</table></div>' + buyAll +
      tip('"Next upgrades need" adds up the next level of every subsystem you have not started yet. Your parts are worth ' + U.money(value) +
          ' at list price.') + '</div>' +
      '<div class="card c7 vendcard"><h3>New from vendors</h3>' + vend + '</div>' +
      '<div class="card c5 tipcard"><h3>How parts work</h3><p class="muted">Starting an upgrade takes its parts from your stock and buys whatever is missing. Each level uses new parts: prototypes, iterations and spares, and later levels use more.</p>' +
      '<p class="muted">' + (C.inPre() ? 'Shelves are full all offseason at list price. Once the game is revealed every team orders at once: stock halves at kickoff and prices go up ' +
        Math.round(D.IN_SEASON_MARKUP * 100) + '%.' : 'In season parts cost ' + Math.round(D.IN_SEASON_MARKUP * 100) +
        '% more. Shelves partly refill each week, and a part or two may sell out for the week: motors, servos, sensors and wheels most often, and most of all in the first ' +
        D.SELLOUT.rushWeeks + ' weeks after kickoff.') +
      ' Whatever the shop cannot supply comes from ' + D.ALT_VENDOR.name + ' at +' + Math.round(D.ALT_VENDOR.markup * 100) +
      '%.</p><p class="muted">At the end of the season half of the parts used are salvaged back into stock. Unused parts stay with the team.</p></div>' +
      '<div class="card c12"><div class="row spread"><h3>Season field kit</h3><span class="tag ' + (C.inPre() ? 'a' : '') + '">' +
      (C.inPre() ? 'Preorder price: ships at kickoff' : 'After kickoff: +' + Math.round(D.FIELD_MARKUP * 100) + '%, ' + D.FIELD_DELAY +
        ' weeks to arrive') + '</span></div>' +
      '<div class="scroll"><table>' + Object.keys(D.FIELD_KITS).map((type) => { const k = D.FIELD_KITS[type], mine = st.fieldKit &&
          st.fieldKit.type === type, why = C.canBuyKit(type), b = k.bonus;
        return '<tr><td><b>' + k.name + '</b><div class="muted">' + k.desc + '. +' + Math.round(b.practice * 100) +
          '% driver practice and testing, +' + Math.round(b.software * 100) + '% software.</div></td><td class="right">' +
          (mine ? '<span class="tag a">' + (C.kitActive() ? 'In the workshop' : st.kickoff ? 'Arrives week ' + st.fieldKit.arrives : 'Preordered') + '</span>'
            : st.fieldKit && st.fieldKit.type === 'full' ? '<span class="muted">Covered by the full set</span>'
            : btn((st.fieldKit ? 'Upgrade · ' : C.inPre() ? 'Preorder · ' : 'Order · ') +
              U.money(C.kitPrice(type)), 'kit', type, { off: !!why, title: why, cls: 'small' })) + '</td></tr>'; }).join('') + '</table></div>' +
      tip('The game elements for the coming season, to practise and tune on. They are specific to one game, so a kit lasts one season' +
          (C.inPre() ? ', and you are ordering before you know what the game is' : '') +
          '. The field perimeter on the Workshop page is separate and permanent.') + '</div></div>';
  }

  /* ---------- Workshop: space and equipment ---------- */
  function workshop() {
    const st = G.state, pct = (v) => (v ? '<b class="good">+' + Math.round(v * 100) + '%</b>' : '<span class="muted">none</span>');
    let cat = '';
    const fac = D.FACILITIES.map((f) => (f.cat !== cat ? '<tr><th colspan="2">' + (cat = f.cat) + '</th></tr>' : '') + '<tr><td><b>' + f.name +
        '</b><div class="muted">' + f.desc + '</div></td><td class="right">' +
      (st.facilities[f.id] ? '<span class="tag a">Owned</span>' : btn(U.money(f.cost), 'buy', f.id, { off: st.team.money < f.cost, cls: 'small' })) + '</td></tr>').join('');
    const owned = D.FACILITIES.filter((f) => st.facilities[f.id]).length;
    return '<div class="grid"><div class="card c7"><h3>Equipment (' + owned + ' of ' + D.FACILITIES.length +
      ' owned)</h3><div class="scroll"><table>' + fac + '</table></div>' +
      tip('Equipment is bought once and stays with the team for good. Upkeep, ' + Math.round(D.UPKEEP * 100) + '% of its price, is billed every summer. Buildings are under Program → Invest.') + '</div>' +
      '<div class="card c5"><h3>What your workshop gives you</h3><table>' +
      '<tr><td>Team hours</td><td class="right"><b>' + C.hours() + ' h</b> this ' + C.turn() + '</td></tr>' +
      '<tr><td>Mentor slots</td><td class="right"><b>' + C.mentorSlots() + '</b></td></tr>' +
      '<tr><td>Building</td><td class="right">' + pct(C.facBonus('drive')) + '</td></tr>' +
      '<tr><td>Software</td><td class="right">' + pct(C.facBonus('software')) + '</td></tr>' +
      (C.home().work ? '<tr><td>' + C.home().name + '</td><td class="right">' + pct(C.home().work) + '</td></tr>' : '') +
      '<tr><td>Season field kit</td><td class="right">' +
      (st.fieldKit ? D.FIELD_KITS[st.fieldKit.type].name.replace(' Game Set', '') +
        (C.kitActive() ? '' : ' <span class="muted">(on order)</span>') : '<span class="muted">none</span>') + '</td></tr>' +
      '<tr><td>Testing</td><td class="right">' + pct(C.facBonus('test')) + '</td></tr>' +
      '<tr><td>Driver practice</td><td class="right">' + pct(C.facBonus('practice')) + '</td></tr>' +
      '<tr><td>Reliability at events</td><td class="right">' + (st.facilities.batteries ? '<b class="good">+2</b>' : '<span class="muted">none</span>') + '</td></tr>' +
      '<tr><td>Event entry and travel</td><td class="right">' +
      (st.facilities.van ? '<b class="good">−25%</b>' : '<span class="muted">full price</span>') + '</td></tr>' +
      '<tr><td>Portfolio</td><td class="right">' + pct(C.facBonus('portfolio')) + '</td></tr>' +
      '<tr><td>Outreach and fundraising</td><td class="right">' + pct(C.facBonus('outreach')) + '</td></tr></table>' +
      tip('These bonuses are already included in the efficiency figures on the Build page.') + '</div></div>';
  }

  Object.assign(shared, { shop, skills, workshop });
})(window.FTC);
