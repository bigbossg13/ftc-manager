/* FTC Manager — start a career as a real FTC team.
   Looks the team up on FTCScout (https://ftcscout.org/api) and turns its history
   into a starting situation: name, number, home region, budget, reputation,
   student skill, roster size, workshop and known skills. The lookup is optional;
   the game never needs the network otherwise. */
(function (G) {
  'use strict';
  const R = (G.RealTeam = {});
  R.URL = 'https://api.ftcscout.org/graphql';

  /** The FTC season that is running now: a season starts in September. */
  R.currentSeason = (d = new Date()) => (d.getUTCMonth() >= 8 ? d.getUTCFullYear() : d.getUTCFullYear() - 1);

  /** Which of the game's home regions a real team belongs to, or null. */
  R.region = function (loc) {
    if (!loc) return null;
    const country = (loc.country || '').toLowerCase(), state = (loc.state || '').toUpperCase();
    if (country === 'usa' || country === 'united states') {
      return { TX: 'texas', CA: 'california', WA: 'washington', MI: 'michigan', NY: 'newyork', MN: 'minnesota' }[state] || null;
    }
    if (country === 'canada') return state === 'ON' || state === 'ONTARIO' ? 'ontario' : null;
    return { romania: 'romania', netherlands: 'netherlands', australia: 'australia' }[country] || null;
  };

  const JUDGED = ['Inspire', 'Think', 'Connect', 'Reach', 'Sustain', 'Design', 'Innovate', 'Control', 'Motivate', 'Promote', 'JudgesChoice'];

  /**
   * Starting profile from FTCScout data. `team` is { number, name, rookieYear,
   * location, now, last, awards } where now/last are quickStats for this season
   * and the one before (or null). Pure, so it can be tested without a browser.
   */
  R.profile = function (team, season) {
    const pct = (q) => (q && q.tot && q.count ? 1 - q.tot.rank / q.count : null);
    const seen = [pct(team.now), pct(team.last)].filter((x) => x !== null);
    const strength = seen.length ? Math.max.apply(null, seen) : 0.35;
    const years = team.rookieYear ? Math.max(1, season - team.rookieYear + 1) : 1;
    const awards = team.awards || [];
    const inspire = awards.filter((a) => a.type === 'Inspire').length;
    const wins = awards.filter((a) => a.type === 'Winner').length;
    const judged = awards.filter((a) => JUDGED.includes(a.type)).length;
    const honours = Math.min(1, (inspire * 2 + wins + judged * 0.5) / 12);
    const level = 0.7 * strength + 0.3 * honours;
    const exp = Math.min(1, years / 4);

    const skills = [];
    if (level >= 0.4) skills.push('cad');
    if (level >= 0.55) skills.push('fab', 'vcs');
    if (level >= 0.7) skills.push('paths');
    if (level >= 0.85) skills.push('drills', 'brand');
    const facilities = [];
    if (level >= 0.45) facilities.push('printer');
    if (level >= 0.75) facilities.push('field');

    const top = Math.max(1, Math.round((1 - strength) * 100));
    const bits = [years === 1 ? 'a rookie team' : years + ' seasons since ' + team.rookieYear];
    if (seen.length) bits.push('season OPR in the top ' + top + '% of the world');
    if (wins) bits.push(wins + ' event win' + (wins === 1 ? '' : 's'));
    if (judged) bits.push(judged + ' judged award' + (judged === 1 ? '' : 's') + (inspire ? ', ' + inspire + ' of them Inspire' : ''));

    return {
      name: 'Your real team',
      money: Math.round((1500 + 8500 * level) / 100) * 100,
      rep: Math.round(8 + 54 * level),
      skill: Math.round(28 * level * exp),
      roster: 8 + (level > 0.5 ? 2 : 0) + (years >= 4 && level > 0.7 ? 2 : 0),
      parts: level >= 0.7 ? 3 : level >= 0.4 ? 2 : 1,
      facilities: facilities,
      skills: skills,
      veteran: years >= 3 && level >= 0.7,
      level: Math.round(level * 100) / 100,
      desc: 'Built from FTCScout: ' + bits.join(', ') + '.',
    };
  };

  /** Looks a team up on FTCScout. Resolves to { team, region, profile } or rejects with a readable error. */
  R.lookup = async function (number, season) {
    season = season || R.currentSeason();
    const n = parseInt(number, 10);
    if (!(n >= 1 && n <= 99999)) throw new Error('Enter a team number from 1 to 99999.');
    const q = 'query RealTeam($n:Int!){ teamByNumber(number:$n){ number name rookieYear location { city state country } ' +
      'now: quickStats(season:' + season + '){ tot { value rank } count } last: quickStats(season:' + (season - 1) + '){ tot { value rank } count } ' +
      'awards { season type placement } } }';
    let res;
    try {
      res = await fetch(R.URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: q, variables: { n: n } }) });
    } catch (e) {
      throw new Error('Couldn\'t reach FTCScout. Check your connection, or set the team up by hand below.');
    }
    if (!res.ok) throw new Error('FTCScout answered ' + res.status + '. Try again in a minute.');
    const json = await res.json();
    const t = json.data && json.data.teamByNumber;
    if (!t) throw new Error('FTCScout has no team ' + n + '.');
    return { team: t, region: R.region(t.location), profile: R.profile(t, season) };
  };
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
