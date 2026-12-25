/* FTC Manager — UI: practice day and the judging interview on the event page */
(function (G) {
  'use strict';
  const D = G.Data, C = G.Career, shared = G.UI.shared;
  const { btn, e, tip } = G.UI.kit;

  const FX = { driver: 'drive team', auto: 'autonomous', rel: 'reliability', scout: 'scouting accuracy', talk: 'interview' };
  const fxList = (fx) => Object.keys(fx).filter((k) => fx[k]).map((k) => FX[k] + ' ' + (fx[k] > 0 ? '+' : '−') + Math.abs(fx[k])).join(' · ');
  function practiceCard(ev) {
    if (!ev.prep || (!C.practiceOpen() && !Object.keys(ev.prep.done).length)) return '';
    const got = fxList(ev.prep.fx);
    if (!C.practiceOpen()) return '<div class="card" style="margin-bottom:14px"><h3>Practice day</h3><p style="margin:0">' + (got ? 'At this event: <b>' + got + '</b>.' : 'Nothing gained.') + '</p></div>';
    const rows = D.PRACTICE.filter((P) => !P.judged || C.judged(ev)).map((P) => { const k = Object.keys(P.fx)[0], n = ev.prep.done[P.id] || 0;
      return '<tr><td><b>' + P.name + '</b>' + (n ? ' <span class="tag">×' + n + '</span>' : '') + '<div class="muted">' + P.desc + '</div></td><td class="right">' +
        btn('+' + C.practiceGain(P.id) + ' ' + FX[k], 'practice', P.id, { cls: 'small' }) + '</td></tr>'; }).join('');
    return '<div class="card hl" style="margin-bottom:14px"><div class="row spread"><h3>Practice day</h3><span class="tag a">' + ev.prep.left + ' block' + (ev.prep.left === 1 ? '' : 's') + ' left</span></div>' +
      '<table>' + rows + '</table>' + (got ? '<p style="margin:8px 0 0">So far: <b>' + got + '</b></p>' : '') +
      tip('Use the blocks before your first match; whatever is left is lost once it starts. The same job again helps less each time.') + '</div>';
  }

  const MARK = { strong: '<span class="good">They wrote that down.</span>', safe: '<span class="muted">Polite nods.</span>', weak: '<span class="bad">The follow-up question went badly.</span>' };
  function interviewCard(ev) {
    if (!C.judged(ev)) return '';
    const st = G.state, iv = ev.interview, J = D.JUDGING, wrap = (body, hl) => '<div class="card' + (hl ? ' hl' : '') + '" style="margin-bottom:14px"><h3>Judging interview</h3>' + body + '</div>';
    const past = (x) => x.answers.map((a, k) => { const q = D.JUDGE_QS.find((y) => y.id === x.qs[k]); return '<li><span class="muted">' + q.text + '</span><br>"' + q.answers[a.i].text + '." ' + MARK[a.kind] + '</li>'; }).join('');
    if (iv && iv.score != null) { const b = C.judgeBonus(ev);
      return wrap('<ul class="news">' + past(iv) + '</ul><p style="margin:8px 0 0">' + C.interviewWord(iv.score) + ': <b>' + iv.score + ' / 100</b>, worth <b class="' + (b < 0 ? 'bad' : 'good') + '">' + (b < 0 ? '−' : '+') + Math.abs(b) + '</b> in every judged award.</p>'); }
    if (!C.interviewOpen()) return '';
    if (iv && iv.qs) { const q = D.JUDGE_QS.find((y) => y.id === iv.qs[iv.answers.length]);
      return wrap((iv.answers.length ? '<ul class="news">' + past(iv) + '</ul>' : '') + '<p><b>Question ' + (iv.answers.length + 1) + ' of ' + iv.qs.length + ': ' + q.text + '</b></p><div class="answers">' +
        q.answers.map((a, i) => btn('"' + a.text + '."', 'answer', i)).join('') + '</div>' +
        tip('Judges check. An answer backed up by what your program has really done is worth the most, one that isn\'t true falls apart, and a general answer is safe but forgettable.'), true); }
    const who = iv ? iv.who : C.presenters().slice(0, J.presenters).map((s) => s.id);
    const chips = C.presenters().map((s) => '<button class="small ' + (who.includes(s.id) ? 'primary' : '') + '" data-a="presenter" data-v="' + s.id + '" aria-pressed="' + who.includes(s.id) + '">' + e(s.name) + ' · ' + Math.round(s.biz) +
      (C.hasTrait(s, 'talker') ? ' 💬' : C.hasTrait(s, 'nervous') ? ' 😬' : '') + '</button>').join('');
    return wrap('<p>Pick ' + J.presenters + ' students to face the judges. <span class="muted">The number is their business skill.</span></p><div class="row" style="flex-wrap:wrap;gap:6px">' + chips + '</div>' +
      '<div class="row" style="margin-top:12px">' + btn('Go in', 'startInterview', undefined, { cls: 'primary', off: who.length < Math.min(J.presenters, st.students.length) }) + '</div>' +
      tip('Three questions. The result moves you up or down for every judged award here except the Compass Award. If nobody goes in before the playoffs end, it counts against you a little.'));
  }

  Object.assign(shared, { prepCards: (ev) => practiceCard(ev) + interviewCard(ev) });
})(window.FTC);
