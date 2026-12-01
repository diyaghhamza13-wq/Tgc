(() => {
  const $app = document.getElementById('app');
  const S = {
    ar: {
      title: 'مختبر الأسنان', sub: 'العب بأدوات المختبر!', training: 'التدريب', play: 'العب', how: 'كيف تلعب؟', retry: 'أعد', next: 'التالي', home: 'القائمة',
      best: 'أفضل نتيجة', fact: 'هل تعلم؟', unlocked: 'فُتحت أداة جديدة!', locked: 'اربح نجمة في المستوى السابق لفتح هذه الأداة',
      msg: ['حاول مرة أخرى!', 'جيد!', 'رائع!', 'ممتاز!'], ranks: ['متدرّب', 'تقني', 'خبير', 'معلّم المختبر'], next_rank: n => `${n} نجوم للرتبة التالية`
    },
    en: {
      title: 'Dental Lab', sub: 'Play with the lab tools!', training: 'Training', play: 'PLAY', how: 'How to play', retry: 'Retry', next: 'Next', home: 'Menu',
      best: 'Best', fact: 'Did you know?', unlocked: 'New tool unlocked!', locked: 'Win a star on the previous level to unlock this tool',
      msg: ['Try again!', 'Good!', 'Great!', 'Perfect!'], ranks: ['Apprentice', 'Technician', 'Expert', 'Lab Master'], next_rank: n => `${n} stars to the next rank`
    },
    fr: {
      title: 'Labo Dentaire', sub: 'Joue avec les outils du labo !', training: 'Entraînement', play: 'JOUER', how: 'Comment jouer', retry: 'Rejouer', next: 'Suivant', home: 'Menu',
      best: 'Record', fact: 'Le savais-tu ?', unlocked: 'Nouvel outil débloqué !', locked: 'Gagne une étoile au niveau précédent pour débloquer cet outil',
      msg: ['Essaie encore !', 'Bien !', 'Super !', 'Parfait !'], ranks: ['Apprenti', 'Technicien', 'Expert', 'Maître du labo'], next_rank: n => `Encore ${n} étoiles pour le rang suivant`
    }
  };
  const RANK_AT = [0, 10, 25, 40];
  const LANGS = ['ar', 'en', 'fr'], LABEL = { ar: 'ع', en: 'EN', fr: 'FR' };
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  const sys = (navigator.language || 'ar').slice(0, 2);
  let lang = store.get('lab_lang', LANGS.includes(sys) ? sys : 'ar'); if (!LANGS.includes(lang)) lang = 'ar';
  let stars = store.get('px_stars', {}), best = store.get('px_best', {});
  SFX.setMuted(store.get('px_mute', false));
  let view = 'home', current = 0, game = null, lastUnlock = null;
  const L = () => S[lang];
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  // pixel images
  const ICON = {}; TOOLS.forEach(t => ICON[t.id] = pixelURL(24, 24, P => ICONS[t.id](P)));
  const STAR_ON = pixelURL(9, 9, P => P.sprite(STAR, 0, 0));
  const STAR_OFF_URL = pixelURL(9, 9, P => P.sprite(STAR_OFF, 0, 0));
  const TROPHY = pixelURL(16, 16, P => {
    P.sprite(['..kkkkkkkkkkkk..', '.kyyyyyyyyyyyyk.', 'kkyyyyyyyyyyyykk', 'kykyyyyyyyyyykyk', 'kykyyyyyyyyyykyk', '.kkyyyyyyyyyykk.', '..kyyyyyyyyyyk..', '...kyyyyyyyyk...',
      '....kkyyyykk....', '......kyyk......', '......kyyk......', '.....kkyykk.....', '....kyyyyyyk....', '...kkkkkkkkkk...', '...kooooooook...', '...kkkkkkkkkk...'], 0, 0);
  });
  const starsOf = id => stars[id] || 0;
  const total = () => TOOLS.reduce((a, t) => a + starsOf(t.id), 0);
  const unlocked = i => i < 3 || starsOf(TOOLS[i - 1].id) >= 1;
  const starRow = n => [0, 1, 2].map(k => `<img class="px" src="${k < n ? STAR_ON : STAR_OFF_URL}" alt="">`).join('');
  const scoreStars = s => (s >= 90 ? 3 : s >= 65 ? 2 : s >= 40 ? 1 : 0);

  function setLang(l) { lang = l; store.set('lab_lang', l); document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; document.title = L().title; render(); }
  function render() { if (view === 'intro') renderIntro(); else if (view === 'result') renderResult(); else if (view.startsWith('sim')) Sim.render(); else if (view !== 'game') renderHome(); }

  // ------------------------------------------------------------------ home
  function renderHome() {
    view = 'home'; stopGame();
    const t = L(), tot = total();
    let r = 0; RANK_AT.forEach((v, i) => { if (tot >= v) r = i; });
    const nextAt = RANK_AT[r + 1];
    const pct = nextAt ? (tot - RANK_AT[r]) / (nextAt - RANK_AT[r]) * 100 : 100;
    const firstOpen = TOOLS.findIndex((x, i) => unlocked(i) && !starsOf(x.id));
    $app.innerHTML = `
      <div class="top">
        <button class="btn grey sq" id="mute" aria-label="sound">${SFX.muted ? '🔇' : '🔊'}</button>
        <div class="grow"></div>
        <div class="langs">${LANGS.map(l => `<button data-l="${l}" class="${l === lang ? 'on' : ''}">${LABEL[l]}</button>`).join('')}</div>
      </div>
      <div class="title"><h1>${t.title}</h1><p>${t.sub}</p></div>
      ${Sim.card()}
      <h3 class="sect">🎯 ${t.training}</h3>
      <div class="panel rank">
        <img class="px" src="${TROPHY}" alt="">
        <div style="flex:1"><b>${t.ranks[r]}</b>
          <div class="bar"><i style="width:${pct}%"></i></div>
          <small><bdi dir="ltr">★ ${tot} / ${TOOLS.length * 3}</bdi>${nextAt ? '<br>' + t.next_rank(nextAt - tot) : ''}</small></div>
      </div>
      <div class="grid">${TOOLS.map((x, i) => `
        <button class="tile ${unlocked(i) ? '' : 'locked'} ${i === firstOpen ? 'next' : ''}" data-i="${i}">
          <span class="num">${i + 1}</span>
          <img class="px icon" src="${ICON[x.id]}" alt="">
          <span class="nm">${esc(x.name[lang])}</span>
          <span class="stars">${starRow(starsOf(x.id))}</span>
          ${unlocked(i) ? '' : '<span class="lock">🔒</span>'}
        </button>`).join('')}</div>`;
    $app.querySelectorAll('.langs button').forEach(b => b.onclick = () => { SFX.click(); setLang(b.dataset.l); });
    $app.querySelector('#simcard').onclick = () => { SFX.click(); Sim.open(); };
    $app.querySelector('#mute').onclick = () => { SFX.setMuted(!SFX.muted); store.set('px_mute', SFX.muted); SFX.click(); renderHome(); };
    $app.querySelectorAll('.tile').forEach(b => b.onclick = () => {
      const i = +b.dataset.i;
      if (!unlocked(i)) { SFX.bad(); b.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 200, easing: 'steps(3)' }); toast(L().locked); return; }
      SFX.click(); current = i; renderIntro();
    });
  }
  function toast(msg) {
    const d = document.createElement('div'); d.className = 'panel'; d.textContent = msg;
    Object.assign(d.style, { position: 'fixed', left: '12px', right: '12px', bottom: '20px', zIndex: 9, textAlign: 'center', color: 'var(--y)' });
    document.body.appendChild(d); setTimeout(() => d.remove(), 1800);
  }

  // ------------------------------------------------------------------ intro
  function renderIntro() {
    view = 'intro'; stopGame();
    const t = L(), x = TOOLS[current], other = lang === 'ar' ? 'fr' : 'ar';
    $app.innerHTML = `
      <div class="gbar"><button class="btn grey sq" id="back">${lang === 'ar' ? '→' : '←'}</button><b><bdi dir="ltr">${current + 1} / ${TOOLS.length}</bdi></b></div>
      <div class="panel intro">
        <img class="px big" src="${ICON[x.id]}" alt="">
        <h2>${esc(x.name[lang])}</h2>
        <div class="sub" dir="auto">${esc(x.name[other])}</div>
        <p class="desc">${esc(x.desc[lang])}</p>
        <div class="howto"><b>🎮 ${t.how}</b>${esc(x.play[lang])}</div>
        ${best[x.id] != null ? `<div class="best">${t.best}: ${best[x.id]} &nbsp;${starRow(starsOf(x.id))}</div>` : ''}
        <button class="btn green" id="play" style="font-size:1.5rem;padding:12px 40px">▶ ${t.play}</button>
      </div>`;
    $app.querySelector('#back').onclick = () => { SFX.click(); renderHome(); };
    $app.querySelector('#play').onclick = () => { SFX.click(); startGame(); };
  }

  // ------------------------------------------------------------------ game
  let raf = 0, last = 0;
  function stopGame() { if (game) { game.destroy(); game = null; } cancelAnimationFrame(raf); }
  let quitGame = null;
  function startGame() { renderGame(TOOLS[current], onGameEnd, renderIntro); }
  // Play one mini-game; used by the training levels and by the simulator's work steps.
  function renderGame(x, onEnd, onQuit) {
    view = 'game'; quitGame = onQuit;
    stopGame();
    $app.innerHTML = `
      <div class="gbar"><button class="btn grey sq" id="quit">✕</button><b>${esc(x.name[lang])}</b></div>
      <canvas class="px stage" id="cv"></canvas>
      <div class="hint">${esc(x.play[lang])}</div>`;
    const cv = $app.querySelector('#cv');
    const availW = Math.min($app.clientWidth - 32, 520), availH = window.innerHeight - 175;
    const w = Math.max(200, Math.min(availW, availH * 0.75));
    cv.style.width = Math.round(w) + 'px'; cv.style.height = Math.round(w / 0.75) + 'px';
    game = createGame(GAMES[x.id], cv, score => { stopGame(); onEnd(score); });
    window.__finishGame = sc => game && game.G.finish(sc); // used by automated tests
    $app.querySelector('#quit').onclick = () => { SFX.click(); stopGame(); onQuit(); };
    last = performance.now();
    const loop = now => {
      if (!game) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      game.update(dt); if (game) game.draw();
      raf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  let lastScore = 0, lastStars = 0, prevStars = 0;
  function onGameEnd(score) {
    const x = TOOLS[current];
    const wasLockedNext = current + 1 < TOOLS.length && !unlocked(current + 1);
    prevStars = starsOf(x.id); lastScore = score; lastStars = scoreStars(score);
    if (lastStars > prevStars) stars[x.id] = lastStars;
    if (best[x.id] == null || score > best[x.id]) best[x.id] = score;
    store.set('px_stars', stars); store.set('px_best', best);
    lastUnlock = wasLockedNext && unlocked(current + 1) ? current + 1 : null;
    renderResult(true);
  }

  // ------------------------------------------------------------------ result
  function renderResult(animate) {
    view = 'result';
    const t = L(), x = TOOLS[current];
    const canNext = current + 1 < TOOLS.length && unlocked(current + 1);
    $app.innerHTML = `
      <div class="panel result">
        <div class="stars">${[0, 1, 2].map(k => `<img class="px ${animate ? '' : 'in'}" src="${k < lastStars ? STAR_ON : STAR_OFF_URL}" alt="">`).join('')}</div>
        <div class="score">${lastScore}</div>
        <div class="msg">${t.msg[lastStars]}</div>
        ${lastUnlock != null ? `<div class="unlock">🔓 ${t.unlocked} ${esc(TOOLS[lastUnlock].name[lang])}</div>` : ''}
        <div class="fact"><b>💡 ${t.fact}</b>${esc(x.tip[lang])}</div>
        <div class="row">
          <button class="btn grey" id="home">${t.home}</button>
          <button class="btn" id="retry">↺ ${t.retry}</button>
          ${canNext ? `<button class="btn green" id="next">${t.next} ${lang === 'ar' ? '◀' : '▶'}</button>` : ''}
        </div>
      </div>`;
    if (animate) $app.querySelectorAll('.result .stars img').forEach((img, k) => setTimeout(() => { img.classList.add('in'); if (k < lastStars) SFX.star(k); }, 300 + k * 350));
    $app.querySelector('#home').onclick = () => { SFX.click(); renderHome(); };
    $app.querySelector('#retry').onclick = () => { SFX.click(); startGame(); };
    const n = $app.querySelector('#next'); if (n) n.onclick = () => { SFX.click(); current++; renderIntro(); };
  }

  window.addEventListener('resize', () => { if (view !== 'game') render(); });
  window.__back = () => {
    if (view === 'home') return false;
    if (view === 'game') { stopGame(); quitGame(); }
    else if (view.startsWith('sim')) Sim.back();
    else renderHome();
    return true;
  };
  // Shared helpers for the simulator (sim.js)
  window.App = {
    $app, store, esc, ICON, STAR_ON, STAR_OFF_URL, starRow, scoreStars,
    lang: () => lang, setView: v => { view = v; }, home: renderHome,
    play: (toolId, onEnd, onQuit) => renderGame(TOOLS.find(t => t.id === toolId), onEnd, onQuit)
  };
  setLang(lang);
})();
