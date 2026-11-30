(() => {
  const $app = document.getElementById('app');
  const S = {
    ar: {
      title: 'أدوات مختبر الأسنان', sub: 'اختر أداة وشاهد كيف تعمل خطوة بخطوة',
      all: 'الكل', machines: 'الأجهزة', hand: 'الأدوات اليدوية',
      seen: (n, t) => `شاهدت ${n} من ${t} أدوات`,
      quiz: 'اختبر معلوماتك', quizSub: '10 أسئلة عن الأدوات', step: (i, n) => `الخطوة ${i} من ${n}`,
      what: 'ما فائدتها؟', steps: 'كيف تعمل؟', tip: 'نصيحة وسلامة',
      qName: 'ما اسم هذه الأداة؟', qTask: t => `أي أداة تستعمل لـ${t}؟`,
      score: 'النتيجة', best: b => `أفضل نتيجة: ${b}\u00a0/\u00a010`, again: 'أعد الاختبار', home: 'الرئيسية', next: 'التالي',
      great: 'ممتاز! 🎉', good: 'جيد جداً 👍', keep: 'تابع التعلّم 💪'
    },
    en: {
      title: 'Dental Lab Tools', sub: 'Pick a tool and watch how it works, step by step',
      all: 'All', machines: 'Machines', hand: 'Hand tools',
      seen: (n, t) => `You've watched ${n} of ${t} tools`,
      quiz: 'Test yourself', quizSub: '10 questions about the tools', step: (i, n) => `Step ${i} of ${n}`,
      what: 'What is it for?', steps: 'How does it work?', tip: 'Tip & safety',
      qName: 'What is this tool called?', qTask: t => `Which tool is used for ${t}?`,
      score: 'Score', best: b => `Best score: ${b}\u00a0/\u00a010`, again: 'Try again', home: 'Home', next: 'Next',
      great: 'Excellent! 🎉', good: 'Very good 👍', keep: 'Keep learning 💪'
    },
    fr: {
      title: 'Outils du laboratoire dentaire', sub: 'Choisissez un outil et regardez comment il fonctionne, étape par étape',
      all: 'Tous', machines: 'Appareils', hand: 'Instruments',
      seen: (n, t) => `Vous avez vu ${n} outils sur ${t}`,
      quiz: 'Testez-vous', quizSub: '10 questions sur les outils', step: (i, n) => `Étape ${i} sur ${n}`,
      what: 'À quoi sert-il ?', steps: 'Comment fonctionne-t-il ?', tip: 'Conseil et sécurité',
      qName: "Comment s'appelle cet outil ?", qTask: t => `Quel outil utilise-t-on pour ${t} ?`,
      score: 'Score', best: b => `Meilleur score\u00a0: ${b}\u00a0/\u00a010`, again: 'Recommencer', home: 'Accueil', next: 'Suivant',
      great: 'Excellent ! 🎉', good: 'Très bien 👍', keep: 'Continuez à apprendre 💪'
    }
  };
  const LANGS = ['ar', 'en', 'fr'];
  const LABEL = { ar: 'ع', en: 'EN', fr: 'FR' };
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  // First launch: follow the phone's language when it is French or English, otherwise Arabic.
  const sys = (navigator.language || 'ar').slice(0, 2);
  let lang = store.get('lab_lang', LANGS.includes(sys) ? sys : 'ar');
  if (!LANGS.includes(lang)) lang = 'ar';
  let seen = new Set(store.get('lab_seen', []));
  let filter = 'all';
  let view = { name: 'home' };
  const L = () => S[lang];
  const other = () => (lang === 'ar' ? 'fr' : 'ar');
  const nextLang = () => LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  const langBtn = () => `<button class="icon" id="lang" aria-label="language">${LABEL[nextLang()]}</button>`;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

  function setLang(l) {
    lang = l; store.set('lab_lang', l);
    document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
    document.title = L().title;
    render();
  }

  function prep(cv) {
    const w = cv.clientWidth || 300, h = w * 260 / 400, d = dpr();
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    const c = cv.getContext('2d');
    c.setTransform(cv.width / 400, 0, 0, cv.height / 260, 0, 0);
    return c;
  }
  function frame(c, tool, p, t) {
    c.save();
    const g = c.createLinearGradient(0, 0, 0, 260);
    g.addColorStop(0, '#f4f8fb'); g.addColorStop(1, '#dfe8f0');
    c.fillStyle = g; c.fillRect(0, 0, 400, 260);
    tool.anim(c, p, t);
    c.restore();
  }
  const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  // ---------------------------------------------------------------- home
  function renderHome() {
    const t = L();
    const list = TOOLS.filter(x => filter === 'all' || x.cat === filter);
    $app.innerHTML = `
      <header class="hero">
        <div class="hero-top"><h1>🦷 ${t.title}</h1>
          <div class="langs">${LANGS.map(l => `<button class="lang ${l === lang ? 'on' : ''}" data-l="${l}">${LABEL[l]}</button>`).join('')}</div></div>
        <p>${t.sub}</p>
        <div class="progress"><i style="width:${(seen.size / TOOLS.length) * 100}%"></i></div>
        <div class="progress-label">${t.seen(seen.size, TOOLS.length)}</div>
      </header>
      <div class="tabs">${['all', 'machines', 'hand'].map(k => `<button class="tab ${filter === k ? 'on' : ''}" data-f="${k}">${t[k]}</button>`).join('')}</div>
      <button class="quiz-cta" id="quiz"><span class="ico">🎯</span><span><b>${t.quiz}</b><small>${t.quizSub} · ${t.best(store.get('lab_best', 0))}</small></span></button>
      <div class="grid">${list.map(x => `
        <button class="card" data-id="${x.id}">
          <canvas></canvas>
          ${seen.has(x.id) ? '<span class="seen">✓</span>' : ''}
          <div class="nm"><b>${esc(x.name[lang])}</b><small dir="auto">${esc(x.name[other()])}</small></div>
        </button>`).join('')}</div>`;
    $app.querySelectorAll('.lang').forEach(b => b.onclick = () => setLang(b.dataset.l));
    $app.querySelector('#quiz').onclick = startQuiz;
    $app.querySelectorAll('.tab').forEach(b => b.onclick = () => { filter = b.dataset.f; renderHome(); });
    $app.querySelectorAll('.card').forEach(b => {
      const tool = TOOLS.find(x => x.id === b.dataset.id);
      frame(prep(b.querySelector('canvas')), tool, tool.thumb, 0.3);
      b.onclick = () => openTool(TOOLS.indexOf(tool));
    });
  }

  // ---------------------------------------------------------------- detail
  let anim = null; // { tool, idx, ctx, start, paused, pausedAt, stepEl... }
  function openTool(idx) {
    view = { name: 'tool', idx };
    anim = { idx, tool: TOOLS[idx], p: 0, playing: true, last: performance.now(), step: -1 };
    renderTool();
    window.scrollTo(0, 0);
  }
  function renderTool() {
    const t = L(), tool = anim.tool, n = TOOLS.length;
    const back = lang === 'ar' ? '→' : '←';
    $app.innerHTML = `
      <div class="bar">
        <button class="icon" id="back" aria-label="back">${back}</button>
        <div class="ttl"><b>${esc(tool.name[lang])}</b><small><bdi>${esc(tool.name[other()])}</bdi> · ${anim.idx + 1}/${n}</small></div>
        ${langBtn()}
      </div>
      <div class="stage-wrap"><canvas class="stage" id="stage"></canvas><div class="scrub" id="scrub"><i></i></div></div>
      <div class="controls">
        <button id="prev" aria-label="previous">${lang === 'ar' ? '⏭' : '⏮'}</button>
        <button id="restart" aria-label="restart">↺</button>
        <button class="play" id="play" aria-label="play">${anim.playing ? '❚❚' : '▶'}</button>
        <button id="next" aria-label="next">${lang === 'ar' ? '⏮' : '⏭'}</button>
      </div>
      <div class="now" id="now"></div>
      <div class="section"><h3>${t.steps}</h3><ol class="steps">${tool.steps.map((s, i) => `<li data-i="${i}">${esc(s[lang])}</li>`).join('')}</ol></div>
      <div class="section"><h3>${t.what}</h3><p>${esc(tool.desc[lang])}</p></div>
      <div class="section tip"><h3>⚠️ ${t.tip}</h3><p>${esc(tool.tip[lang])}</p></div>`;
    anim.ctx = prep($app.querySelector('#stage'));
    anim.step = -1;
    const n2 = TOOLS.length;
    $app.querySelector('#back').onclick = () => { anim = null; view = { name: 'home' }; renderHome(); };
    $app.querySelector('#lang').onclick = () => setLang(nextLang());
    $app.querySelector('#prev').onclick = () => openTool((anim.idx - 1 + n2) % n2);
    $app.querySelector('#next').onclick = () => openTool((anim.idx + 1) % n2);
    $app.querySelector('#restart').onclick = () => { anim.p = 0; anim.playing = true; syncPlay(); };
    $app.querySelector('#play').onclick = () => { anim.playing = !anim.playing; syncPlay(); };
    $app.querySelector('#stage').onclick = () => { anim.playing = !anim.playing; syncPlay(); };
    $app.querySelector('#scrub').onclick = e => {
      const r = e.currentTarget.getBoundingClientRect();
      let x = (e.clientX - r.left) / r.width; if (lang === 'ar') x = 1 - x;
      anim.p = clamp(x, 0, 0.999);
    };
    $app.querySelectorAll('.steps li').forEach(li => li.onclick = () => {
      anim.p = tool.steps[+li.dataset.i].at + 0.001; anim.playing = true; syncPlay();
      $app.querySelector('#stage').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    $app.querySelector('#scrub').style.direction = 'ltr';
    if (lang === 'ar') $app.querySelector('#scrub').style.transform = 'scaleX(-1)';
  }
  function syncPlay() { const b = $app.querySelector('#play'); if (b) b.textContent = anim.playing ? '❚❚' : '▶'; }
  function updateStep() {
    const tool = anim.tool;
    let i = 0; tool.steps.forEach((s, k) => { if (anim.p >= s.at) i = k; });
    if (i === anim.step) return;
    anim.step = i;
    $app.querySelector('#now').innerHTML = `<small>${L().step(i + 1, tool.steps.length)}</small><b>${esc(tool.steps[i][lang])}</b>`;
    $app.querySelectorAll('.steps li').forEach((li, k) => li.classList.toggle('on', k === i));
  }

  function loop(now) {
    if (anim && anim.ctx) {
      const dt = Math.min(0.05, (now - anim.last) / 1000); anim.last = now;
      if (anim.playing) {
        anim.p += dt / anim.tool.dur;
        if (anim.p >= 1) {
          anim.p -= 1;
          if (!seen.has(anim.tool.id)) { seen.add(anim.tool.id); store.set('lab_seen', [...seen]); }
        }
      }
      frame(anim.ctx, anim.tool, anim.p, now / 1000);
      const bar = $app.querySelector('#scrub i'); if (bar) bar.style.width = (anim.p * 100) + '%';
      updateStep();
    } else if (anim) anim.last = now;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ---------------------------------------------------------------- quiz
  let quiz = null;
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function startQuiz() {
    anim = null;
    const picks = shuffle(TOOLS).slice(0, 10);
    quiz = { i: 0, score: 0, qs: picks.map((tool, k) => ({ tool, type: k % 2 ? 'task' : 'name', opts: shuffle([tool, ...shuffle(TOOLS.filter(x => x !== tool)).slice(0, 3)]) })) };
    view = { name: 'quiz' };
    renderQuiz();
  }
  function renderQuiz() {
    const t = L();
    if (quiz.i >= quiz.qs.length) {
      const best = Math.max(store.get('lab_best', 0), quiz.score); store.set('lab_best', best);
      $app.innerHTML = `
        <div class="bar"><button class="icon" id="back">${lang === 'ar' ? '→' : '←'}</button><div class="ttl"><b>${t.quiz}</b></div></div>
        <div class="result"><div>${quiz.score >= 9 ? t.great : quiz.score >= 6 ? t.good : t.keep}</div>
          <div class="big">${quiz.score} / 10</div><p>${t.best(best)}</p>
          <button class="btn" id="again">${t.again}</button><button class="btn ghost" id="home">${t.home}</button></div>`;
      $app.querySelector('#again').onclick = startQuiz;
      $app.querySelector('#home').onclick = $app.querySelector('#back').onclick = () => { view = { name: 'home' }; renderHome(); };
      return;
    }
    const q = quiz.qs[quiz.i];
    $app.innerHTML = `
      <div class="bar"><button class="icon" id="back">${lang === 'ar' ? '→' : '←'}</button><div class="ttl"><b>${t.quiz}</b></div>${langBtn()}</div>
      <div class="quiz">
        <div class="qhead"><span>${quiz.i + 1} / 10</span><span>${t.score}: ${quiz.score}</span></div>
        ${q.type === 'name' ? '<canvas class="stage" id="qc"></canvas>' : ''}
        <div class="qtext">${q.type === 'name' ? t.qName : esc(t.qTask(q.tool.task[lang]))}</div>
        <div class="opts">${q.opts.map((o, k) => `<button class="opt" data-k="${k}">${esc(o.name[lang])}</button>`).join('')}</div>
      </div>`;
    if (q.type === 'name') frame(prep($app.querySelector('#qc')), q.tool, q.tool.thumb, 0.3);
    $app.querySelector('#back').onclick = () => { view = { name: 'home' }; renderHome(); };
    $app.querySelector('#lang').onclick = () => setLang(nextLang());
    let answered = false;
    $app.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      if (answered) return; answered = true;
      const pick = q.opts[+b.dataset.k];
      if (pick === q.tool) quiz.score++; else b.classList.add('bad');
      $app.querySelectorAll('.opt').forEach(x => { if (q.opts[+x.dataset.k] === q.tool) x.classList.add('ok'); });
      if (navigator.vibrate && pick !== q.tool) navigator.vibrate(80);
      setTimeout(() => { quiz.i++; renderQuiz(); }, pick === q.tool ? 800 : 1600);
    });
  }

  function render() {
    if (view.name === 'tool' && anim) renderTool();
    else if (view.name === 'quiz' && quiz) renderQuiz();
    else renderHome();
  }
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 150); });
  // Android back button / browser back: go home from a sub-screen
  window.__back = () => { if (view.name !== 'home') { anim = null; view = { name: 'home' }; renderHome(); return true; } return false; };
  setLang(lang);
})();
