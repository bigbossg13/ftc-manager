/* FTC Manager — career: going to events: inspection, pits, hotels, playing and coming home */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- Calendar ---------- */
  C.nextEvent = function () {
    const st = G.state;
    return st.calendar.find((c) => !c.done && (!c.need || st.flags[c.need])) || null;
  };
  /** What an event costs this team: the van takes a quarter off entry and travel. */
  C.eventFee = (c) => (G.state.facilities.van ? Math.round(c.fee * 0.75 / 10) * 10 : c.fee);

  /* ---------- Robot inspection ---------- */
  /** Chance the robot fails inspection at an event in the given week, with the reasons. */
  C.inspectionRisk = function (week) {
    const st = G.state, reasons = [];
    let p = 0.04;
    if (st.robot.lastUpgrade != null && st.robot.lastUpgrade >= week - 1) { p += 0.2; reasons.push('an upgrade finished the week before'); }
    if (D.SUBS.some((s) => st.robot.subs[s.id].active && st.robot.subs[s.id].progress > 0)) { p += 0.08; reasons.push('a project is half-built'); }
    if (st.robot.rel < 55) { p += 0.15; reasons.push('reliability is low'); }
    if (C.avgWear() >= 60) { p += 0.1; reasons.push('the robot is badly worn'); }
    if (C.has('checklists')) p -= 0.08 * C.power('checklists');
    return { p: U.clamp(p, 0.01, 0.6), reasons };
  };
  C.riskWord = (p) => (p >= 0.25 ? 'High' : p >= 0.12 ? 'Medium' : 'Low');
  /** Inspection on arrival. A robot that fails sits out its first qualification match (two if it is in a bad way). */
  function inspect(ev, week) {
    const r = C.inspectionRisk(week);
    ev.noShow = 0;
    if (G.rand() >= r.p) { ev.feed.push('Your robot passed inspection.'); return; }
    ev.noShow = r.reasons.length >= 2 ? 2 : 1;
    const why = r.reasons.length ? ' (' + r.reasons.join(', ') + ')' : '';
    ev.feed.push('Your robot failed inspection' + why + '. It will miss ' + (ev.noShow === 1 ? 'its first match' : 'its first two matches') +
      ' while the team fixes it.');
    C.news('Failed inspection at the ' + ev.name + why + ': the robot misses ' +
      (ev.noShow === 1 ? 'its first qualification match.' : 'its first two qualification matches.'));
  }

  /* ---------- Pit spot ---------- */
  /** Teams that volunteer and do outreach get to pick their pit; others are assigned one. */
  C.canPickPit = () => G.state.awards.outreach >= D.PIT_PICK.outreach || C.tier() >= D.PIT_PICK.tier;
  C.pitFx = () => { const ev = G.state.event; return (ev && D.PITS[ev.pit]) || { rel: 0, scout: 0 }; };
  C.setPit = function (id) {
    const ev = G.state.event;
    if (!ev || ev.crewLocked || !D.PITS[id] || !C.canPickPit()) return false;
    const was = D.PITS[ev.pit];
    if (was && was.morale) G.state.morale = U.clamp(G.state.morale - was.morale, 5, 100);
    ev.pit = id;
    if (D.PITS[id].morale) G.state.morale = U.clamp(G.state.morale + D.PITS[id].morale, 5, 100);
    return true;
  };
  function assignPit(ev) {
    ev.pitPicked = C.canPickPit();
    ev.pit = ev.pitPicked ? 'queue' : U.pick(Object.keys(D.PITS));
    if (D.PITS[ev.pit].morale) G.state.morale = U.clamp(G.state.morale + D.PITS[ev.pit].morale, 5, 100);
  }

  /* ---------- Worlds hotel ---------- */
  C.hotelOpen = () => { const h = G.state.hotel; return !!(h && h.season === G.state.season && !h.booked); };
  C.hotelPrice = function (tier) {
    const st = G.state, h = st.hotel, weeks = Math.max(0, st.week - (h ? h.week : st.week));
    return Math.round(D.HOTELS[tier].price * C.region().travel * (1 + D.HOTEL_RISE * weeks) / 10) * 10;
  };
  C.hotelLocked = function (tier) {
    const st = G.state, h = st.hotel, x = D.HOTELS[tier];
    if (!C.hotelOpen()) return 'Not open';
    if (x.sellsOut && st.week - h.week >= x.sellsOut) return 'Sold out';
    if (st.team.money < C.hotelPrice(tier)) return 'Not enough money';
    return '';
  };
  C.bookHotel = function (tier) {
    if (C.hotelLocked(tier)) return false;
    const st = G.state, cost = C.hotelPrice(tier);
    C.pay(cost); st.hotel.booked = tier; st.hotel.cost = cost;
    C.news('Booked the Worlds hotel: ' + D.HOTELS[tier].name.toLowerCase() + ', ' + U.money(cost) + '.');
    return true;
  };
  C.hotelFx = () => { const h = G.state.hotel; return (h && h.season === G.state.season && D.HOTELS[h.booked]) || { driver: 0, morale: 0 }; };
  function checkInHotel() {
    const st = G.state, h = st.hotel;
    if (!h || h.season !== st.season) return;
    if (!h.booked) {
      // Nothing booked: whatever is left, at last-minute prices.
      const cost = Math.round(C.hotelPrice('far') * (1 + D.HOTEL_LATE) / 10) * 10;
      C.pay(cost); h.booked = 'far'; h.cost = cost;
      C.news('Nobody booked a hotel for Worlds. The only rooms left are out by the airport, at ' + U.money(cost) + '.');
    }
    const fx = D.HOTELS[h.booked];
    if (fx.morale) st.morale = U.clamp(st.morale + fx.morale, 5, 100);
    st.event.feed.push('Checked in: ' + fx.name.toLowerCase() + (fx.driver ? ' (drive team ' + (fx.driver > 0 ? '+' : '') + fx.driver + ')' : '') + '.');
  }

  /* ---------- Arriving at an event ---------- */
  function startEvent(cal) {
    const st = G.state, W = G.World;
    C.pay(C.eventFee(cal));
    let entries, others = null, division = null;
    let carried = null;
    if (cal.type === 'qual') entries = _.withRivals(U.shuffle(st.world.teams).slice(0, 23)).map((t) => W.entry(t, st.week));
    else if (cal.type === 'meet' || cal.type === 'league') {
      entries = st.league.ids.map((id) => W.entry(st.world.teams.find((t) => t.id === id), st.week));
      carried = st.league.stats;
    }
    else if (cal.type === 'regional') {
      const sorted = st.world.teams.slice().sort((a, b) => (b.qr ? 1000 : 0) + b.rating - (a.qr ? 1000 : 0) - a.rating);
      entries = sorted.slice(0, 31).map((t) => W.entry(t, st.week));
    } else {
      // The World Championship runs as divisions; the team plays in one, the others are simulated.
      const used = {}, mine = U.pick(D.WORLDS_DIVISIONS);
      entries = W.elite(D.WORLDS_DIVISION_SIZE - 1, C.region().name, 'w', used).map((t) => W.entry(t, st.week));
      others = D.WORLDS_DIVISIONS.filter((d) => d !== mine).map((d, k) => Object.assign(
        G.Event.create('worlds', cal.name, U.shuffle(W.elite(D.WORLDS_DIVISION_SIZE, C.region().name, 'v' + k + '_', used).map((t) => W.entry(t, st.week)))),
        { division: d, noAwards: true }));
      division = mine;
    }
    entries.push({ id: 'P', num: st.team.number, name: st.team.name, isPlayer: true });
    st.event = G.Event.create(cal.type, cal.name, U.shuffle(entries), carried);
    if (others) Object.assign(st.event, { division, others });
    st.event.scouts = C.scouts();
    st.event.calWeek = cal.week;
    if (cal.type === 'regional') { st.event.slots = C.region().worlds; st.event.premierSlots = C.premierSlots(); }
    inspect(st.event, cal.week);
    assignPit(st.event);
    if (cal.type === 'worlds') checkInHotel();
    _.alumJudge(st, st.event);
    _.alumRivals(st.event);
    _.greetRivals(st.event);
    _.openPractice(st.event);
    if (cal.type === 'regional' || cal.type === 'worlds') st.event.coachCompass = coachNominated();
    C.news('Arrived at the ' + cal.name + '. Entry and travel: ' + U.money(C.eventFee(cal)) +
      (G.state.facilities.van ? ' (the van saved ' + U.money(cal.fee - C.eventFee(cal)) + ')' : '') + '.');
  }

  /* ---------- Surprises from the students ---------- */
  /** The students quietly enter the team for the town's Community Spirit Award,
      writing up their outreach without telling you. Shows up out of nowhere. */
  function communityAward(st) {
    if (st.flags.community || st.awards.outreach < 55 || st.week < 4 || G.rand() > 0.03 + (st.awards.outreach - 55) / 900) return;
    st.flags.community = true;
    const purse = 750;
    C.earn(purse); C.rep(3); st.morale = U.clamp(st.morale + 5, 5, 100);
    st.banners.push({ season: st.season, text: 'Community Spirit Award', sub: 'Town council', community: true });
    C.news('🏘️ The town council gives the team its Community Spirit Award. The students had entered the team in secret.');
    congrats({ kind: 'community', title: 'Community Spirit Award', hello: 'A letter from the town council', event: 'Town council', lines: [
      'The council writes to say the team has won this year\'s Community Spirit Award.',
      'You never entered. The students did: they wrote up every demo, workshop and FLL session themselves and sent it in without a word.',
      'The award comes with ' + U.money(purse) + ' for the program. Reputation +3, morale +5.',
      'A green banner goes up on the Season screen.'] });
  }
  /** How good the season has been, as the students see it: 0 to 5. */
  C.seasonHighs = function () {
    const st = G.state;
    const banners = st.banners.filter((b) => b.season === st.season && b.text !== 'Offseason Champion').length;
    return (banners ? 1 : 0) + (banners > 1 ? 1 : 0) + (st.flags.qualWorlds ? 1 : 0) + (st.morale >= 80 ? 1 : 0) + (st.awards.outreach >= 60 ? 1 : 0);
  };
  /** Before a championship, after a really good season, the students may quietly
      send in a Compass Award video for you, the head coach. You are not told. */
  function coachNominated() {
    const st = G.state;
    if (st.flags.coachCompass || st.morale < 65) return false;
    const highs = C.seasonHighs();
    return highs >= 3 && G.rand() < 0.15 + 0.1 * (highs - 3);
  }

  /* ---------- Offseason events ---------- */
  C.offInfo = (id) => D.OFFSEASON.find((x) => x.id === id) || D.PREMIER.find((x) => x.id === id);
  /** Premier Event spots a Regional Championship hands out after its Worlds spots. */
  C.premierSlots = () => Math.max(3, Math.round(C.region().worlds * 1.5));
  /** Whether this summer the team holds a Premier Event invitation from last season's Regional. */
  C.premierInvited = () => { const p = G.state.premierInvite; return !!(p && p.season === G.state.season); };
  /** Offseason events open to the team this summer: the regular ones, plus the Premier Events if invited. */
  C.offList = () => D.OFFSEASON.concat(C.premierInvited() ? D.PREMIER : []);
  C.isPremier = (id) => D.PREMIER.some((x) => x.id === id);
  /** '' if the team can sign up for an offseason event, otherwise why not. */
  C.offLocked = function (id) {
    const st = G.state, o = (st.offseason || []).find((x) => x.id === id), info = C.offInfo(id);
    if (!o) return 'Not this season';
    if (o.withdrew) return 'Withdrew: robot not ready';
    if (o.done) return 'Played';
    if (o.entered) return 'Registered';
    if (!C.inPre() || st.month >= info.month) return 'Registration closed';
    const taken = st.offseason.find((x) => x.entered && x.id !== id && (C.offInfo(x.id).month === info.month || (C.isPremier(id) && C.isPremier(x.id))));
    if (taken) return C.isPremier(id) && C.isPremier(taken.id) ? 'One Premier Event only' : 'Clashes with ' + C.offInfo(taken.id).name;
    if (!C.offRobotPerf() && !C.offBot().active) return 'Needs an offseason robot';
    if (st.team.rep < info.minRep) return 'Needs reputation ' + info.minRep;
    if (st.team.money < info.fee) return 'Not enough money';
    return '';
  };
  C.enterOffseason = function (id) {
    if (C.offLocked(id)) return false;
    const st = G.state, info = C.offInfo(id);
    C.pay(info.fee);
    st.offseason.find((x) => x.id === id).entered = true;
    C.news('Registered for the ' + info.name + ' in ' + D.MONTHS[info.month] + ': ' + U.money(info.fee) + '.');
    return true;
  };
  function startOffseason(o) {
    const st = G.state, W = G.World, info = C.offInfo(o.id);
    if (!C.offRobotPerf()) {
      o.done = true; o.withdrew = true;
      C.news('The offseason robot was not finished in time, so the team withdrew from the ' + info.name + '. The entry fee is not refunded.');
      return false;
    }
    if (C.isPremier(o.id)) {
      const entries = W.field(info.size - 1, info.level, C.region().name).map((t) => W.entry(t, 20));
      entries.push({ id: 'P', num: st.team.number, name: st.team.name, isPlayer: true });
      st.event = G.Event.create('offseason', info.name, U.shuffle(entries));
      Object.assign(st.event, { scouts: C.scouts(), game: C.offGame(), offId: o.id, premier: true });
      _.openPractice(st.event);
      st.hoursMod = -st.students.length * 6; // the trip takes most of a week
      C.sanitizeAlloc();
      C.news('Arrived in ' + info.place + ' for the ' + info.name + ', with last season\'s robot (' + D.game(C.offGame()).name + ') and ' +
        info.size + ' teams from all over.');
      return;
    }
    const byRating = st.world.teams.slice().sort((a, b) => b.rating - a.rating);
    const pool = info.tier === 'elite' ? byRating.slice(0, 15) : info.tier === 'local' ? U.shuffle(byRating.slice(20)).slice(0, 15) : U.shuffle(byRating).slice(0, 15);
    const entries = pool.map((t) => W.entry(t, 20));
    entries.push({ id: 'P', num: st.team.number, name: st.team.name, isPlayer: true });
    st.event = G.Event.create('offseason', info.name, U.shuffle(entries));
    st.event.scouts = C.scouts();
    st.event.game = C.offGame();
    st.event.offId = o.id;
    _.openPractice(st.event);
    st.hoursMod = -st.students.length * 4; // a weekend away
    C.sanitizeAlloc();
    C.news('Arrived at the ' + info.name + ' with the offseason robot (' + D.game(C.offGame()).name + ').');
  }

  /* ---------- Congratulations screen ---------- */
  const COACH_QUOTES = [
    '"You never once told us what to build. You just kept asking the right questions." (from the video)',
    '"Coach was there at 6 a.m. every Saturday, even the week the drivetrain caught fire." (from the video)',
    '"When we lost in the semis last year, Coach made us write down three things we were proud of. We kept the list." (from the video)',
    '"Our coach taught us the robot is the least important thing we build." (from the video)',
    '"Every one of us has a story about a time Coach stayed late to help. That\'s why this video is twelve minutes long." (from the video)',
  ];
  /** Queue the congratulations screen shown after a big win. */
  function congrats(c) {
    const st = G.state;
    if (st.modal === 'congrats' && st.congrats) { (st.congratsNext = st.congratsNext || []).push(c); return; }
    st.congrats = c; st.modal = 'congrats';
  }
  /** Close the congratulations screen, or move on to the next one queued. */
  C.closeCongrats = function () {
    const st = G.state, next = (st.congratsNext || []).shift();
    if (next) { st.congrats = next; return; }
    st.modal = null; st.congrats = null;
  };

  /* ---------- Coming home from an event ---------- */
  C.finishEvent = function () {
    const st = G.state, ev = st.event, s = ev.summary;
    // Scouting notes on this season's rivals carry to later events (offseason robots are a different game).
    if (ev.type !== 'offseason') {
      st.scoutBook = st.scoutBook || {};
      ev.teams.forEach((t) => { if (!t.isPlayer && ev.stats[t.id].n) st.scoutBook[t.id] = Math.min(15, (st.scoutBook[t.id] || 0) + ev.stats[t.id].n); });
    }
    if (ev.type === 'offseason') {
      const o = st.offseason.find((x) => x.id === ev.offId);
      const rep = (ev.premier ? { 'Winning Alliance': 7, Finalist: 5, '3rd place': 4, '4th place': 3.5, 'Tied 5th': 2.5, 'Tied 7th': 2 }[s.result] ||
          1.5 : { 'Winning Alliance': 2, Finalist: 1.5, '3rd place': 1.2, '4th place': 1, 'Tied 5th': 0.6, 'Tied 7th': 0.4 }[s.result] || 0);
      C.rep(rep);
      st.morale = U.clamp(st.morale + 3 + rep * 2, 5, 100);
      st.practice = Math.min(100, st.practice + 8);
      C.ROLES.forEach((r) => { const d = st.students.find((x) => x.id === st.driveTeam[r]); if (d) d.drive = Math.min(100, d.drive + 3); });
      if (s.result === 'Winning Alliance') {
        st.banners.push({ season: st.season, text: ev.premier ? 'Premier Event Champion' : 'Offseason Champion', sub: ev.name, epic: !!ev.premier });
        congrats({ kind: 'win', title: ev.premier ? 'Premier Event Champions!' : 'Offseason Champions!', event: ev.name, lines: ['Your alliance won the ' +
                ev.name + '.'].concat(ev.premier ? ['Reputation +' + rep +
                  '. Teams from all over will remember that number.'] : [], ['A new banner hangs on the Season screen and the drive team comes home sharper.']) });
      }
      o.done = true; o.summary = s;
      C.checkAchievements(ev, s);
      C.news(ev.name + ': ranked ' + s.rank + ' of ' + s.of + ' (' + s.record + '), ' + s.result + '. The drive team comes home sharper.');
      st.event = null;
      return;
    }
    const cal = st.calendar.find((c) => c.week === ev.calWeek);
    if (ev.type === 'meet') {
      st.league.stats = ev.stats;
      C.rep(s.wins * 0.3);
      st.morale = U.clamp(st.morale + (s.wins - s.losses) * 2, 5, 100);
      cal.done = true; cal.summary = s;
      C.news(ev.name + ': ' + s.record + ', now ranked ' + s.rank + ' of ' + s.of + ' in the league.');
      C.checkAchievements(ev, s);
      _.eventDreams(ev, s);
      st.event = null;
      return;
    }
    const first = ev.type === 'qual' || ev.type === 'league';
    const mult = { qual: 1, league: 1, regional: 1.8, worlds: 3 }[ev.type];
    if (s.result === 'Winning Alliance') st.banners.push({ season: st.season, text: 'Winning Alliance', sub: ev.name });
    const worldInspire = ev.type === 'worlds' && s.awards.includes('Inspire Award');
    s.awards.forEach((a) => {
      if (a === 'Compass Award' && s.coachCompass) st.banners.push({ season: st.season, text: 'Compass Award', sub: ev.name, who: 'Head Coach', compass: true });
      else if (a === 'Compass Award' && s.compassMentor) st.banners.push({ season: st.season, text: 'Compass Award', sub: ev.name, who: s.compassMentor, compass: true });
      else if (a === 'Inspire Award' || a === 'Compass Award') st.banners.push({ season: st.season, text: worldInspire &&
            a === 'Inspire Award' ? 'World Inspire Award' : a, sub: ev.name, epic: worldInspire && a === 'Inspire Award' });
    });
    const PLACE_REP = { 'Winning Alliance': 4, Finalist: 3, '3rd place': 2, '4th place': 1.5, 'Tied 5th': 1, 'Tied 7th': 0.7 };
    // A place inside one division at Worlds counts a little less than the same place overall.
    // A division title at Worlds is worth about as much as reaching the finals.
    let rep = PLACE_REP[s.result] || (s.result.indexOf('da Vinci ') === 0 ? 3 : s.result.indexOf('Division ') === 0 ? 0.8 * (PLACE_REP[s.result.slice(9)] || 0) : 0);
    if (s.divisionWin) {
      st.banners.push({ season: st.season, text: s.division + ' Division Winner', sub: ev.name });
      C.news('Your alliance won the ' + s.division + ' Division at the ' + ev.name + ' and played on the da Vinci field' +
        (s.result === 'Winning Alliance' ? ', winning the championship.' : s.result === 'Finalist' ? ', losing in the finals.' : ', finishing ' +
          s.result.slice(9) + ' in the round robin.'));
    }
    s.awards.forEach((a) => { rep += a === 'Inspire Award' ? 3 : 2; });
    if (s.rank <= s.of / 4) rep += 1;
    C.rep(rep * mult);
    if (rep) st.morale = U.clamp(st.morale + 4 + rep, 5, 100); else C.moraleHit(4);
    if (s.seed > 0) st.flags[{ qual: 'playoffsQ', league: 'playoffsQ', regional: 'playoffsR', worlds: 'playoffsW' }[ev.type]] = true;
    if (ev.type === 'worlds' && s.result === 'Winning Alliance') st.flags.wonWorlds = true;
    if (ev.type === 'worlds' && (s.divisionWin || s.result === 'Winning Alliance' || s.awards.length)) st.flags.honourW = true;
    if (worldInspire) {
      // The top honour in the sport: the whole program is transformed.
      st.flags.inspireWorlds = true;
      C.rep(25);
      st.morale = 100;
      const purse = 15000;
      C.earn(purse);
      st.students.forEach((x) => { _.SKILLS.forEach((k) => { if (typeof x[k] === 'number') x[k] = Math.min(100, x[k] + 8); }); });
      st.awards.outreach = Math.min(100, st.awards.outreach + 25);
      C.news('🌟 WORLD INSPIRE AWARD! The judges name ' + st.team.name +
        ' the best all-round team on the planet. Reputation soars, every student is walking on air, and new backers pledge ' + U.money(purse) + '.');
    }
    if (s.advanced) {
      const flag = first ? 'qualRegional' : 'qualWorlds';
      if (!st.flags[flag]) {
        st.flags[flag] = true;
        const gift = first ? 500 : 2500;
        C.earn(gift);
        C.news('Qualified for the ' + (first ? (st.calendar.find((c) => c.type === 'regional') || {}).name : 'World Championship') +
          '! Supporters chip in ' + U.money(gift) + '.');
        if (!first) {
          st.hotel = { season: st.season, week: st.week, booked: null };
          C.mail('Travel', 'Book the Worlds hotel', 'Hotel rooms near the World Championship go fast. Prices rise about ' +
            Math.round(D.HOTEL_RISE * 100) + '% a week from now, the walking-distance hotel sells out in ' + D.HOTELS.near.sellsOut +
            ' weeks, and if nothing is booked by Worlds the team gets whatever is left at last-minute prices. Book on the HQ page.');
        }
      }
    }
    const partners = s.seed > 0 ? (ev.alliances[s.seed - 1] ||
        []).filter((id) => id !== 'P').map((id) => { const t = G.Event.team(ev, id); return t.num + ' ' + t.name; }) : [];
    if (worldInspire) {
      congrats({ kind: 'worldInspire', title: 'World Inspire Award', event: ev.name, lines: [
        'The judges name ' + st.team.name + ' the best all-round team in the world.',
        '+25 reputation and ' + U.money(15000) + ' from new backers.', 'Morale is at 100 and every student\'s skills go up by 8.',
        'Next season every sponsor renews, new ones come calling and extra recruits join.'].concat(s.result === 'Winning Alliance' ? ['And you won the whole thing: WORLD CHAMPIONS!'] : []) });
    } else if (s.result === 'Winning Alliance' || s.awards.includes('Inspire Award')) {
      const won = s.result === 'Winning Alliance', insp = s.awards.includes('Inspire Award');
      const lines = [];
      if (won) lines.push(ev.type === 'worlds' ? 'Your alliance won the World Championship!' : 'Your alliance won the ' + ev.name +
          (partners.length ? ' with ' + partners.join(' and ') : '') + '.');
      if (insp) lines.push('The judges gave you the Inspire Award, the top honour at the event.');
      if (s.awards.length > (insp ? 1 : 0)) lines.push('Awards: ' + s.awards.join(', ') + '.');
      lines.push('Reputation +' + Math.round(rep * mult) + '. A new banner hangs on the Season screen.');
      if (s.advanced && ev.type !== 'worlds') lines.push('You advance to the ' +
          (first ? (st.calendar.find((c) => c.type === 'regional') || {}).name : 'World Championship') + '!');
      congrats({ kind: ev.type === 'worlds' && won ? 'worldChamp' : insp ? 'inspire' : 'win',
        title: ev.type === 'worlds' && won ? 'World Champions!' : won &&
        insp ? 'Event Champions and Inspire Award!' : won ? 'Event Champions!' : 'Inspire Award!', event: ev.name, lines });
    }
    if (s.divisionWin && s.result !== 'Winning Alliance' &&
        !worldInspire) congrats({ kind: 'win', title: s.division +
          ' Division Winners!', event: ev.name, lines: ['Your alliance won the ' + s.division + ' Division' +
            (partners.length ? ' with ' + partners.join(' and ') : '') + ' and played on the da Vinci field against the other division winners' +
            (s.result === 'Finalist' ? ', all the way to the finals.' : '.'), 'Another division\'s alliance took the title this time, but a Division Winner banner hangs on the Season screen.'] });
    if (s.coachCompass) {
      // The secret is out: the students nominated you.
      st.flags.coachCompass = true;
      st.morale = U.clamp(st.morale + 8, 5, 100);
      C.rep(3);
      congrats({ kind: 'compass', title: 'Compass Award: Head Coach', hello: 'Surprise, Coach!', event: ev.name, lines: [
        'The judges call your team number for the Compass Award, and then they read out your name.',
        'Your students nominated you without telling you. They filmed the video in secret over the past few weeks.',
        U.pick(COACH_QUOTES),
        'Morale +8 and reputation +3. A Compass banner with your name on it hangs on the Season screen.'] });
      C.news('🧭 COMPASS AWARD for the head coach at the ' + ev.name + '. The students had nominated you in secret.');
    } else if (s.compassMentor && s.awards.includes('Compass Award')) {
      const m = st.mentors.find((x) => x.name === s.compassMentor);
      st.morale = U.clamp(st.morale + 4, 5, 100);
      if (m && !m.compassWon) {
        // Touched by the award, the mentor covers half of their own expenses from now on.
        m.compassWon = true;
        const was = m.cost || 0;
        m.cost = Math.round(was / 20) * 10;
        congrats({ kind: 'compass', title: 'Compass Award: ' + m.name, hello: 'Well deserved!', event: ev.name, lines: [
          'The judges give the Compass Award to ' + m.name + ', your ' + D.MENTOR_AREAS[m.area] + ' mentor.',
          'The students\' nomination video had the whole team in it, and half the audience in tears.',
          was ? m.name + ' is so touched that they will cover half of their own expenses from now on: ' + U.money(was) + ' a season becomes ' +
          U.money(m.cost) + '.' : m.name + ' says the award means more than anything they could be paid.',
          'Morale +4. A Compass banner with their name on it hangs on the Season screen.'] });
      } else C.news('🧭 ' + s.compassMentor + ' wins the Compass Award again at the ' + ev.name + '.');
    } else if (ev.coachCompass) {
      C.news('On the bus home someone lets slip that the students had secretly nominated you for the Compass Award at the ' + ev.name +
        '. It didn\'t win, but they wanted you to know.');
      st.morale = U.clamp(st.morale + 2, 5, 100);
    }
    if (s.premier) {
      st.premierInvite = { season: st.season + 1, from: ev.name };
      C.rep(1);
      C.news('Invited to a Premier Event! Pick one from Season → Offseason events next summer.');
      congrats({ kind: 'premier', title: 'Premier Event invitation', event: ev.name, lines: ['You did not take a Worlds spot, but your result earns an invitation to a Premier Event next summer.', 'Pick one of ' +
              D.PREMIER.length + ' events on the Season → Offseason events page once the offseason starts. You play it with this season\'s robot.'] });
      C.mail('FIRST Tech Challenge', 'Premier Event invitation', 'Your result at the ' + ev.name +
        ' earns an invitation to a Premier Event: a summer capstone event with teams from many regions, played with this season\'s robot. Next summer, sign up for one of them on the Season → Offseason events page before the month it is held. Fees run from ' +
        U.money(Math.min.apply(null, D.PREMIER.map((x) => x.fee))) + ' to ' + U.money(Math.max.apply(null, D.PREMIER.map((x) => x.fee))) + '.');
    }
    if (first) ev.advancing.forEach((id) => { const t = st.world.teams.find((x) => x.id === id); if (t) t.qr = true; });
    cal.done = true; cal.summary = s;
    C.news(ev.name + ': ranked ' + s.rank + ' of ' + s.of + ' (' + s.record + '), ' + s.result + (s.awards.length ? ', ' + s.awards.join(' + ') : '') + '.');
    _.eventRivals(ev, s);
    C.checkAchievements(ev, s);
    _.eventDreams(ev, s);
    st.event = null;
  };

  /* Shared with the other career files. */
  Object.assign(_, { communityAward, startEvent, startOffseason });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
