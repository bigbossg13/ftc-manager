/* FTC Manager — UI: the season and career recap card, drawn as an image to save or share */
(function (G) {
  'use strict';
  const U = G.U, D = G.Data, C = G.Career, UI = G.UI, shared = G.UI.shared;
  const { btn } = G.UI.kit;
  const W = 1200, H = 675, INK = '#e8ecf4', SOFT = '#9aa4b8', ACCENT = '#f57e25';
  const SHORT = { 'Autumn Qualifier': 'Autumn', 'Winter Qualifier': 'Winter' };

  /** Qualification wins and losses over a season's events. */
  const record = (events) => events.reduce((a, x) => { const [w, l, t] = x.s.record.split('-').map(Number); return [a[0] + w, a[1] + l, a[2] + t]; }, [0, 0, 0]);
  /** One finished season, from the history or (before it is filed) from the season review. */
  function seasonData(n) {
    const st = G.state, h = st.history.find((x) => x.season === n);
    if (h) return h;
    return st.review && st.season === n ? Object.assign({ season: n, year: st.year, game: st.game, rep: Math.round(st.team.rep), money: Math.round(st.team.money) }, st.review) : null;
  }

  /* ---------- Drawing helpers ---------- */
  const font = (size, weight) => (weight || 500) + ' ' + size + 'px Inter, system-ui, sans-serif';
  /** Text that shrinks until it fits the width. */
  function text(c, s, x, y, size, o) {
    const { color = INK, weight, max, align = 'left' } = o || {};
    let px = size;
    c.font = font(px, weight);
    while (max && px > 12 && c.measureText(s).width > max) { px--; c.font = font(px, weight); }
    c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y);
  }
  function box(c, x, y, w, h, fill) { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); }
  function pennant(c, b, x, y, w) {
    const h = 128;
    c.fillStyle = b.epic ? '#c9a227' : b.compass ? '#2f6fb3' : b.community ? '#2e8b57' : ACCENT;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h); c.lineTo(x + w / 2, y + h - 22); c.lineTo(x, y + h); c.closePath(); c.fill();
    text(c, b.text, x + w / 2, y + 48, 17, { color: '#fff', weight: 800, max: w - 14, align: 'center' });
    text(c, b.sub, x + w / 2, y + 74, 13, { color: 'rgba(255,255,255,.85)', max: w - 14, align: 'center' });
  }
  function frame(c, title, sub) {
    const st = G.state, bg = c.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0d1017'); bg.addColorStop(1, '#1a2133');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.fillStyle = ACCENT; c.fillRect(0, 0, W, 8);
    box(c, 48, 44, 40 + String(st.team.number).length * 24, 62, ACCENT);
    text(c, String(st.team.number), 48 + 20 + String(st.team.number).length * 12, 90, 40, { color: '#14181f', weight: 800, align: 'center' });
    text(c, st.team.name, 48 + 62 + String(st.team.number).length * 24, 90, 44, { weight: 800, max: 640 });
    text(c, title, 48, 156, 26, { color: ACCENT, weight: 700, max: 760 });
    text(c, sub, 48, 188, 20, { color: SOFT, max: 760 });
    text(c, 'FTC MANAGER', W - 48, H - 28, 16, { color: SOFT, weight: 700, align: 'right' });
  }
  function tiles(c, list, y) {
    const w = (W - 96 - 16 * (list.length - 1)) / list.length;
    list.forEach(([label, v], i) => { const x = 48 + i * (w + 16);
      box(c, x, y, w, 92, 'rgba(255,255,255,.05)');
      text(c, v, x + 20, y + 46, 32, { weight: 800, max: w - 40 });
      text(c, label, x + 20, y + 74, 16, { color: SOFT, max: w - 40 }); });
  }
  function hang(c, banners, y) {
    const show = banners.slice(0, 7), w = 146;
    show.forEach((b, i) => pennant(c, b, 48 + i * (w + 14), y, w));
    if (banners.length > show.length) text(c, '+' + (banners.length - show.length), 48 + show.length * (w + 14) + 4, y + 68, 24, { color: SOFT, weight: 700 });
    if (!show.length) text(c, 'No banners this time. The wall has room.', 48, y + 60, 20, { color: SOFT });
  }
  /** The headline of a season: the best thing that happened. */
  function headline(h) {
    if (h.champion && h.inspire) return 'World Champions and World Inspire';
    if (h.champion) return 'World Champions';
    if (h.inspire) return 'World Inspire Award';
    const last = h.events[h.events.length - 1];
    return !last ? 'A building year' : last.s.result === 'Not selected' ? 'Reached the ' + last.name : last.s.result + ' at the ' + last.name;
  }

  /* ---------- The two cards ---------- */
  function drawSeason(c, h) {
    const st = G.state, g = D.game(h.game), r = record(h.events), awards = h.events.reduce((a, x) => a + x.s.awards.length, 0);
    frame(c, 'Season ' + h.season + ' · ' + g.name + ' ' + C.yearLabel(h.year), headline(h));
    h.events.slice(-4).forEach((x, i) => { const y = 214 + i * 46;
      text(c, SHORT[x.name] || x.name, 48, y + 24, 20, { weight: 600, max: 330 });
      text(c, 'Rank ' + x.s.rank + ' of ' + x.s.of, 400, y + 24, 20, { color: SOFT });
      text(c, x.s.result + (x.s.awards.length ? ' · ' + x.s.awards.map((a) => a.replace(' Award', '')).join(', ') : ''), 570, y + 24, 20, { color: x.s.result === 'Winning Alliance' ? ACCENT : INK, weight: 600, max: 580 }); });
    tiles(c, [['Qualification record', r.join('-')], ['Judged awards', String(awards)], ['Reputation', String(h.rep)], ['Season goal', h.met ? 'Met' : 'Missed']], 406);
    hang(c, st.banners.filter((b) => b.season === h.season), 514);
  }
  function drawCareer(c) {
    const st = G.state, all = st.history, r = all.reduce((a, h) => record(h.events).map((v, i) => v + a[i]), [0, 0, 0]);
    frame(c, 'Career · ' + all.length + ' season' + (all.length === 1 ? '' : 's') + ', ' + C.yearLabel(all[0].year) + ' to ' + C.yearLabel(all[all.length - 1].year),
      C.alumni().length + ' alumni · ' + (st.dreamsMet || 0) + ' student dreams come true');
    all.slice(-5).forEach((h, i) => { const y = 206 + i * 38;
      text(c, D.game(h.game).name, 48, y + 24, 20, { weight: 600, max: 260 });
      text(c, C.yearLabel(h.year), 320, y + 24, 18, { color: SOFT });
      text(c, headline(h), 440, y + 24, 20, { weight: 600, color: h.champion || h.inspire ? ACCENT : INK, max: 700 }); });
    tiles(c, [['Qualification record', r.join('-')], ['Banners', String(st.banners.length)], ['Reputation', String(Math.round(st.team.rep))], ['Goals met', all.filter((h) => h.met).length + ' of ' + all.length]], 406);
    const RANK = (b) => (b.epic ? 3 : / Division /.test(b.text) ? 2 : /Winning|Inspire/.test(b.text) ? 1 : 0);
    hang(c, st.banners.slice().sort((a, b) => RANK(b) - RANK(a) || b.season - a.season), 514);
  }
  /** Draw the card on screen, if it is open. */
  shared.drawRecap = function () {
    const cv = document.getElementById('recap');
    if (!cv) return;
    const c = cv.getContext('2d'), h = UI.recap === 'career' ? null : seasonData(+UI.recap);
    c.scale(cv.width / W, cv.width / W);
    if (UI.recap === 'career') drawCareer(c); else if (h) drawSeason(c, h);
  };
  shared.recapModal = function () {
    if (!UI.recap) return '';
    return '<div class="veil"><div class="modal recap"><canvas id="recap" width="' + W * 2 + '" height="' + H * 2 + '" role="img" aria-label="Recap card for ' + U.esc(G.state.team.name) + '"></canvas>' +
      '<div class="row" style="margin-top:12px">' + btn('Save image', 'saveRecap', undefined, { cls: 'primary' }) +
      (navigator.canShare ? btn('Share', 'shareRecap') : '') + btn('Close', 'closeRecap') + '</div></div></div>';
  };
  const fileName = () => 'ftc-manager-' + G.state.team.number + '-' + (UI.recap === 'career' ? 'career' : 'season-' + UI.recap) + '.png';
  /** The card as a PNG. Converted on the spot: toBlob can wait seconds for an idle moment, and by
      then the browser no longer counts the click and refuses to open the share sheet. */
  function image() {
    const bytes = atob(document.getElementById('recap').toDataURL('image/png').split(',')[1]);
    return new Blob([Uint8Array.from(bytes, (ch) => ch.charCodeAt(0))], { type: 'image/png' });
  }
  shared.saveRecap = () => shared.download(image(), fileName());
  shared.shareRecap = function () {
    const blob = image(), files = [new File([blob], fileName(), { type: 'image/png' })];
    // Browsers that cannot share a picture get the download instead; closing the share sheet is not an error.
    if (navigator.canShare({ files })) navigator.share({ files }).catch(() => {}); else shared.download(blob, fileName());
  };
})(window.FTC);
