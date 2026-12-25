/* FTC Manager — career: practice day before an event, and the judging interview */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, _ = C._;

  /* ---------- Practice day ---------- */
  function openPractice(ev) {
    ev.prep = { left: D.PRACTICE_BLOCKS[ev.type] || 0, done: {}, fx: {} };
  }
  /** What practice day added to one number at the current event. */
  C.prepFx = (k) => { const ev = G.state.event; return (ev && ev.prep && ev.prep.fx[k]) || 0; };
  C.judged = (ev) => !!ev && ev.type !== 'offseason' && ev.type !== 'meet';
  /** What one more block of a practice job would add. */
  C.practiceGain = function (id) {
    const P = D.PRACTICE.find((x) => x.id === id), k = Object.keys(P.fx)[0];
    return Math.max(1, Math.round(P.fx[k] * Math.pow(D.PRACTICE_FADE, G.state.event.prep.done[id] || 0)));
  };
  C.practiceOpen = () => { const ev = G.state.event; return !!(ev && ev.prep && ev.prep.left > 0 && !ev.crewLocked && ev.stage === 'quals'); };
  C.practiceBlock = function (id) {
    const ev = G.state.event, P = D.PRACTICE.find((x) => x.id === id);
    if (!P || !C.practiceOpen() || (P.judged && !C.judged(ev))) return false;
    const k = Object.keys(P.fx)[0], n = C.practiceGain(id);
    ev.prep.fx[k] = (ev.prep.fx[k] || 0) + n;
    ev.prep.done[id] = (ev.prep.done[id] || 0) + 1;
    ev.prep.left--;
    if (id === 'rel' && ev.noShow > 0) { ev.noShow--; ev.feed.push('Re-inspected and passed: ' + (ev.noShow ? 'one match still missed.' : 'the robot will be in its first match.')); }
    if (P.risk && G.rand() < P.risk) { ev.prep.fx.rel = (ev.prep.fx.rel || 0) - 4; ev.feed.push('Something bent in a practice match: reliability −4 here.'); }
    return true;
  };

  /* ---------- The judging interview ---------- */
  /** What an answer claims, and whether it is true of this program. */
  const CLAIMS = {
    fll: (st) => (st.fll || []).length > 0, practice: (st) => st.practice >= 60, setback: (st) => !!st.flags.slipped, smooth: (st) => !st.flags.slipped,
    outreach: (st) => st.awards.outreach >= 60, open: (st) => !!st.openAlliance, portfolio: (st) => st.awards.portfolio >= 55,
    thorough: (st) => (st.flags.thorough || 0) > 0, alumni: () => C.alumni().length >= 4, bteam: (st) => !!st.bteam, mentors: (st) => st.mentors.length >= 2,
    nomentors: (st) => !st.mentors.length, sponsors: (st) => st.sponsors.length >= 2,
    gives: (st) => st.students.some((s) => s.scholar) || !!(st.grants && st.grants.season === st.season) || st.hosted === st.season,
    auto: () => C.stat('software') >= 60, codelib: (st) => !!(st.summer.codelib && st.summer.codelib.done), drive: () => C.stat('drive') >= 65,
    reliable: () => C.playerPerf().rel >= 85, backed: (st) => st.world.teams.some((t) => t.backed), scouted: () => C.crewPool() >= 4 && C.eventScouts() >= 2,
    skills: () => Object.keys(C.tree().done).length >= 5, rival: (st) => (st.rivals || []).some((r) => r.l > 0 && r.w > 0),
    uneven: (st) => { const l = D.SUBS.map((s) => st.robot.subs[s.id].level); return Math.max(...l) - Math.min(...l) >= 2; },
    maxed: (st) => D.SUBS.every((s) => st.robot.subs[s.id].level >= 4),
  };
  C.claims = Object.keys(CLAIMS);
  const talk = (s) => s.biz + (C.hasTrait(s, 'talker') ? 20 : 0) - (C.hasTrait(s, 'nervous') ? 25 : 0);
  /** Students, best presenters first. */
  C.presenters = () => G.state.students.slice().sort((a, b) => talk(b) - talk(a));
  C.interviewOpen = () => { const ev = G.state.event; return C.judged(ev) && ['quals', 'selection', 'playoffs'].includes(ev.stage) && !(ev.interview && ev.interview.score != null); };
  /** Put a student in or out of the interview, before it starts. */
  C.togglePresenter = function (id) {
    if (!C.interviewOpen()) return false;
    const ev = G.state.event, iv = (ev.interview = ev.interview || { who: C.presenters().slice(0, D.JUDGING.presenters).map((s) => s.id), qs: null, answers: [], score: null });
    if (iv.qs) return false;
    if (iv.who.includes(id)) iv.who = iv.who.filter((x) => x !== id);
    else { iv.who.push(id); if (iv.who.length > D.JUDGING.presenters) iv.who.shift(); }
    return true;
  };
  C.startInterview = function () {
    if (!C.interviewOpen()) return false;
    const st = G.state, ev = st.event, n = D.JUDGING.presenters;
    if (!ev.interview) ev.interview = { who: C.presenters().slice(0, n).map((s) => s.id), qs: null, answers: [], score: null };
    if (ev.interview.qs || ev.interview.who.length < Math.min(n, st.students.length)) return false;
    // Not the same questions at every event.
    const asked = st.flags.asked || [], fresh = D.JUDGE_QS.filter((x) => !asked.includes(x.id));
    ev.interview.qs = U.shuffle(fresh.length >= D.JUDGING.questions ? fresh : D.JUDGE_QS).slice(0, D.JUDGING.questions).map((x) => x.id);
    st.flags.asked = asked.concat(ev.interview.qs);
    return true;
  };
  C.answer = function (i) {
    const st = G.state, iv = st.event && st.event.interview;
    if (!iv || !iv.qs || iv.score != null) return false;
    const q = D.JUDGE_QS.find((x) => x.id === iv.qs[iv.answers.length]), a = q.answers[i];
    if (!a) return false;
    const truth = a.claim ? CLAIMS[a.claim](st) : null;
    const kind = truth === null ? 'safe' : truth ? 'strong' : 'weak';
    iv.answers.push({ i, pts: D.JUDGING.pts[kind], kind });
    if (iv.answers.length === iv.qs.length) finishInterview(st, iv);
    return true;
  };
  function finishInterview(st, iv) {
    const J = D.JUDGING, who = iv.who.map((id) => st.students.find((s) => s.id === id)).filter(Boolean);
    const traits = who.reduce((a, s) => a + (C.hasTrait(s, 'talker') ? J.talker : 0) - (C.hasTrait(s, 'nervous') ? J.nervous : 0), 0);
    iv.score = Math.round(U.clamp(J.base + J.skill * U.avg(who.map((s) => s.biz)) + J.answers * U.avg(iv.answers.map((a) => a.pts)) + traits + C.prepFx('talk'), 0, 100));
    who.forEach((s) => { s.biz = Math.min(100, s.biz + 2); });
    st.event.feed.push(who.map((s) => s.name).join(' and ') + ' came out of the judging room: ' + C.interviewWord(iv.score).toLowerCase() + '.');
  }
  C.interviewWord = (v) => (v >= 80 ? 'The judges were smiling' : v >= 65 ? 'That went well' : v >= 50 ? 'About what they expected' : 'It could have gone better');
  /** Points the interview adds to (or takes from) every judged award. */
  C.judgeBonus = function (ev) {
    const J = D.JUDGING, iv = ev.interview;
    return iv && iv.score != null ? Math.round((iv.score - (ev.type === 'worlds' ? J.parWorlds : J.par)) * J.weight * 10) / 10 : J.skipped;
  };

  /* Shared with the other career files. */
  Object.assign(_, { openPractice });
})(typeof window !== 'undefined' ? window.FTC : globalThis.FTC);
