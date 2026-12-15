/* Checks the real-team profile: node tools/check-realteam.js
   Loads the game scripts without a browser, builds profiles for a few made-up
   team histories and starts a career from each, to catch crashes and odd numbers. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
['core', 'data', 'world', 'match', 'event', 'career', 'advice', 'realteam'].forEach((f) =>
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), { filename: f + '.js' }));
const G = globalThis.FTC, R = G.RealTeam, C = G.Career;

const q = (rank, count) => ({ tot: { value: 0, rank }, count });
const teams = {
  rookie: { number: 33333, name: 'Fresh Bots', rookieYear: 2026, location: { state: 'TX', country: 'USA' }, now: null, last: null, awards: [] },
  midpack: { number: 20000, name: 'Middle Gears', rookieYear: 2021, location: { state: 'ON', country: 'Canada' }, now: q(3000, 6000), last: q(4500, 8000), awards: [{ type: 'Think', placement: 2 }] },
  elite: { number: 11148, name: 'Elite Squad', rookieYear: 2016, location: { state: 'NSW', country: 'Australia' }, now: q(40, 6000), last: q(20, 8000),
    awards: [{ type: 'Inspire', placement: 1 }, { type: 'Inspire', placement: 1 }, { type: 'Winner', placement: 1 }, { type: 'Winner', placement: 1 }, { type: 'Winner', placement: 2 }, { type: 'Design', placement: 1 }, { type: 'Control', placement: 1 }] },
  elsewhere: { number: 9999, name: 'Far Away', rookieYear: 2018, location: { state: 'Lima', country: 'Peru' }, now: q(1000, 6000), last: null, awards: [] },
};

const p = {};
for (const [k, t] of Object.entries(teams)) {
  p[k] = R.profile(t, 2026);
  console.log(k.padEnd(9), JSON.stringify({ money: p[k].money, rep: p[k].rep, skill: p[k].skill, roster: p[k].roster, veteran: p[k].veteran, region: R.region(t.location) }), '\n         ', p[k].desc);
  assert.ok(p[k].money >= 1500 && p[k].money <= 10000);
  assert.ok(p[k].rep >= 8 && p[k].rep <= 62);
  assert.ok(p[k].roster >= 8 && p[k].roster <= 12);
  const st = C.newGame({ name: t.name, number: t.number, difficulty: 'normal', profile: p[k], mode: 'career', region: R.region(t.location) || 'washington', seed: 7 });
  assert.equal(st.team.money, p[k].money);
  assert.equal(st.team.rep, p[k].rep);
  assert.equal(st.students.length, p[k].roster);
  assert.ok(st.real && st.real.desc);
}
assert.ok(p.elite.money > p.midpack.money && p.midpack.money > p.rookie.money - 1000);
assert.ok(p.elite.veteran && !p.rookie.veteran);
assert.equal(R.region(teams.rookie.location), 'texas');
assert.equal(R.region(teams.midpack.location), 'ontario');
assert.equal(R.region(teams.elite.location), 'australia');
assert.equal(R.region(teams.elsewhere.location), null);
// A plain career still starts exactly as before.
const plain = C.newGame({ name: 'Bots', number: 4242, difficulty: 'hard', mode: 'career', seed: 7 });
assert.equal(plain.team.money, G.Data.DIFFICULTY.hard.money);
assert.equal(plain.real, undefined);
console.log('ok');
