// Career mode: run a dental lab. Orders arrive from clinics; each work step is one of the mini-games.
const Sim = (() => {
  const T = {
    ar: {
      lab: 'مختبري', mode: 'محاكي المختبر', day: n => `اليوم ${n}`, orders: 'الطلبيات', shop: 'المتجر', endDay: 'إنهاء اليوم',
      none: 'لا توجد طلبيات. أنهِ اليوم لتصلك طلبيات جديدة.', welcome: 'مرحباً بك في مختبرك! اضغط على طلبية لتبدأ العمل عليها.',
      due: d => d <= 0 ? 'التسليم اليوم!' : d === 1 ? 'التسليم غداً' : `التسليم بعد ${d} أيام`,
      steps: 'مراحل العمل', play: 'ابدأ', deliver: 'سلّم الطلبية', delivered: 'تم التسليم!', quality: 'الجودة', pay: 'الأجر',
      rent: 'الكراء', income: 'المداخيل', expired: 'طلبيات فاتها الأجل', rep: 'السمعة', newDay: 'يوم جديد', summary: 'حساب اليوم',
      buy: 'اشترِ', owned: 'عندك ✓', poor: 'المال غير كافٍ', unlocks: 'مع الماسح وآلة التفريز تفتح طلبيات تاج الزيركونيا',
      cont: 'متابعة', back: 'رجوع', reset: 'ابدأ المختبر من جديد', sure: 'متأكد؟ اضغط مرة أخرى', debt: 'رصيدك سالب! سلّم طلبيات لتعويضه.',
      happy: ['الطبيب غير راضٍ…', 'الطبيب راضٍ', 'الطبيب سعيد جداً!'], newUnlock: 'طلبيات تيجان الزيركونيا متاحة الآن!', start: 'العب'
    },
    en: {
      lab: 'My lab', mode: 'Lab simulator', day: n => `Day ${n}`, orders: 'Orders', shop: 'Shop', endDay: 'End day',
      none: 'No orders. End the day to receive new ones.', welcome: 'Welcome to your lab! Tap an order to start working on it.',
      due: d => d <= 0 ? 'Due today!' : d === 1 ? 'Due tomorrow' : `Due in ${d} days`,
      steps: 'Work steps', play: 'Start', deliver: 'Deliver order', delivered: 'Delivered!', quality: 'Quality', pay: 'Pay',
      rent: 'Rent', income: 'Income', expired: 'Missed deadlines', rep: 'Reputation', newDay: 'New day', summary: 'Day summary',
      buy: 'Buy', owned: 'Owned ✓', poor: 'Not enough money', unlocks: 'Scanner + milling machine unlock zirconia crown orders',
      cont: 'Continue', back: 'Back', reset: 'Restart the lab', sure: 'Sure? Tap again', debt: 'Your balance is negative! Deliver orders to recover.',
      happy: ['The dentist is not happy…', 'The dentist is satisfied', 'The dentist is delighted!'], newUnlock: 'Zirconia crown orders are now available!', start: 'Play'
    },
    fr: {
      lab: 'Mon labo', mode: 'Simulateur de labo', day: n => `Jour ${n}`, orders: 'Commandes', shop: 'Boutique', endDay: 'Finir la journée',
      none: 'Aucune commande. Finis la journée pour en recevoir de nouvelles.', welcome: 'Bienvenue dans ton labo ! Touche une commande pour commencer.',
      due: d => d <= 0 ? "À livrer aujourd'hui !" : d === 1 ? 'À livrer demain' : `À livrer dans ${d} jours`,
      steps: 'Étapes', play: 'Commencer', deliver: 'Livrer la commande', delivered: 'Livré !', quality: 'Qualité', pay: 'Paiement',
      rent: 'Loyer', income: 'Recettes', expired: 'Délais dépassés', rep: 'Réputation', newDay: 'Nouvelle journée', summary: 'Bilan du jour',
      buy: 'Acheter', owned: 'Acheté ✓', poor: "Pas assez d'argent", unlocks: 'Scanner + usineuse débloquent les commandes de couronnes zircone',
      cont: 'Continuer', back: 'Retour', reset: 'Recommencer le labo', sure: 'Sûr ? Touche encore', debt: 'Ton solde est négatif ! Livre des commandes pour remonter.',
      happy: ["Le dentiste n'est pas content…", 'Le dentiste est satisfait', 'Le dentiste est ravi !'], newUnlock: 'Les couronnes zircone sont disponibles !', start: 'Jouer'
    }
  };
  const JOBS = {
    model: { name: { ar: 'نموذج جبس', en: 'Plaster model', fr: 'Modèle en plâtre' }, steps: ['spatula', 'vibrator', 'trimmer'], pay: [40, 60], days: [1, 2], icon: 'trimmer' },
    crown: { name: { ar: 'تاج زيركونيا', en: 'Zirconia crown', fr: 'Couronne zircone' }, steps: ['vibrator', 'scanner', 'milling', 'furnace', 'polisher'], pay: [150, 200], days: [2, 3], icon: 'milling', needs: ['scanner', 'milling'] }
  };
  const SHOP = [{ id: 'scanner', price: 250 }, { id: 'milling', price: 400 }];
  const CLINICS = [
    { ar: 'د. أمين', en: 'Dr. Amine' }, { ar: 'د. سلمى', en: 'Dr. Salma' }, { ar: 'عيادة الأطلس', en: 'Atlas Clinic', fr: 'Clinique Atlas' },
    { ar: 'د. يوسف', en: 'Dr. Youssef' }, { ar: 'مركز النور', en: 'Nour Center', fr: 'Centre Nour' }, { ar: 'د. هند', en: 'Dr. Hind' }
  ];
  const RENT = 25;
  const START = () => ({ day: 1, money: 100, rep: 50, owned: ['spatula', 'vibrator', 'trimmer', 'furnace', 'polisher'], orders: [], nextId: 1, today: null, welcome: true });

  let st = null, cur = null, confirmReset = false, flash = null;
  const A = () => window.App;
  const L = () => T[A().lang()];
  const lang = () => A().lang();
  const cname = c => c[lang()] || c.en;
  const money = v => `<bdi dir="ltr">${v < 0 ? '-$' : '$'}${Math.abs(Math.round(v))}</bdi>`;
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const save = () => A().store.set('sim_v1', st);
  function load() { if (!st) { st = A().store.get('sim_v1', null) || START(); if (!st.orders.length && !st.today) newDay(true); } }
  const canDo = job => (JOBS[job].needs || []).every(id => st.owned.includes(id));

  function makeOrder(type) {
    const j = JOBS[type];
    return { id: st.nextId++, type, clinic: R(0, CLINICS.length - 1), base: R(j.pay[0], j.pay[1]), due: st.day + R(j.days[0], j.days[1]) - 1, scores: [] };
  }
  function newDay(first) {
    st.today = { income: 0, delivered: 0, rep0: st.rep };
    const open = st.orders.length;
    const n = first ? 2 : Math.max(0, Math.min(2 + Math.floor(st.rep / 35), 5 - open));
    for (let k = 0; k < n; k++) st.orders.push(makeOrder(!first && canDo('crown') && Math.random() < 0.55 ? 'crown' : 'model'));
    if (first) st.orders.forEach(o => { o.due = st.day + 1; }); // gentle start: two days for the first orders
    save();
  }

  // ---------------------------------------------------------------- pixel lab scene
  const TECH = ['...kkkk...', '..kkkkkk..', '..kssssk..', '..skssks..', '..ssssss..', '...srrs...', '.wwwccwww.', 'wwwwccwwww', 'swwwwwwwws', 'swwwwwwwws', '.wwwwwwww.', '..wwwwww..', '..nn..nn..', '..nn..nn..', '..kk..kk..'];
  // 84 × 88 pixel scene, three per row: two wall shelves, then the bench with the technician.
  function sceneURL(owned) {
    return pixelURL(84, 88, P => {
      P.clear('n');
      for (let y = 0, r = 0; y < 82; y += 8, r++) { P.rect(0, y, 84, 1, 'd'); for (let x = (r % 2) * 8; x < 84; x += 16) P.rect(x, y, 1, 8, 'd'); }
      P.rect(0, 82, 84, 2, 'I'); P.rect(0, 84, 84, 4, 'm'); P.rect(0, 84, 84, 1, 'k');
      const at = (x, y) => Object.assign(Object.create(P), { ox: x, oy: y });
      const list = owned.slice(0, 8);
      // bench: technician + first two machines; shelves above hold the rest
      P.sprite(TECH, 8, 67);
      list.slice(0, 2).forEach((id, k) => ICONS[id](at(29 + k * 27, 58)));
      const shelf2 = list.slice(2, 5), shelf1 = list.slice(5, 8);
      shelf2.forEach((id, k) => ICONS[id](at(1 + k * 27, 30)));
      if (shelf2.length) P.rect(0, 54, 84, 2, 'm');
      shelf1.forEach((id, k) => ICONS[id](at(1 + k * 27, 2)));
      if (shelf1.length) P.rect(0, 26, 84, 2, 'm');
      else { P.box(26, 4, 32, 18, 'c', 'k'); P.rect(41, 5, 1, 16, 'k'); P.rect(27, 12, 30, 1, 'k'); P.rect(28, 6, 5, 2, 'w'); }
    });
  }
  // (icons draw through P.rect, which applies ox/oy, so a prototype copy with an offset moves them)

  // ---------------------------------------------------------------- views
  function card() {
    load();
    const t = L();
    return `<button class="panel simcard" id="simcard">
      <img class="px scene" src="${sceneURL(st.owned)}" alt="">
      <span class="simtxt"><b>🏥 ${t.mode}</b><small>${t.day(st.day)} · <span class="${st.money < 0 ? 'neg' : ''}">${money(st.money)}</span> · ${st.orders.length} 📋</small></span>
      <span class="btn green">▶ ${t.start}</span>
    </button>`;
  }
  const repStars = () => { const n = Math.round(st.rep / 20); return [0, 1, 2, 3, 4].map(k => `<img class="px" src="${k < n ? A().STAR_ON : A().STAR_OFF_URL}" alt="">`).join(''); };
  function header(title, backTo) {
    const t = L();
    return `<div class="gbar"><button class="btn grey sq" id="sback">${lang() === 'ar' ? '→' : '←'}</button><b>${title}</b></div>
      <div class="panel hud"><span>📅 ${t.day(st.day)}</span><span class="${st.money < 0 ? 'neg' : 'cash'}">${money(st.money)}</span><span class="rep" title="${t.rep}">${repStars()}</span></div>`;
  }
  function bindBack(fn) { A().$app.querySelector('#sback').onclick = () => { SFX.click(); fn(); }; }

  function renderLab() {
    A().setView('sim'); load();
    const t = L(), $ = A().$app;
    const ord = st.orders.slice().sort((a, b) => a.due - b.due);
    $.innerHTML = `${header(t.lab)}
      <img class="px scene big" src="${sceneURL(st.owned)}" alt="">
      ${flash ? `<div class="panel flash">${flash}</div>` : ''}
      ${st.welcome ? `<div class="panel note">👋 ${t.welcome}</div>` : ''}
      ${st.money < 0 ? `<div class="panel note neg">⚠️ ${t.debt}</div>` : ''}
      <h3 class="sect">📋 ${t.orders}</h3>
      <div class="orders">${ord.length ? ord.map(o => orderCard(o)).join('') : `<div class="panel note">${t.none}</div>`}</div>
      <div class="row" style="margin-top:14px">
        <button class="btn" id="shop">🛒 ${t.shop}</button>
        <button class="btn grey" id="end">🌙 ${t.endDay}</button>
      </div>`;
    flash = null;
    bindBack(() => A().home());
    $.querySelectorAll('.order').forEach(b => b.onclick = () => { SFX.click(); st.welcome = false; save(); cur = +b.dataset.id; renderOrder(); });
    $.querySelector('#shop').onclick = () => { SFX.click(); renderShop(); };
    $.querySelector('#end').onclick = () => { SFX.click(); endDay(); };
  }
  function orderCard(o) {
    const t = L(), j = JOBS[o.type], left = o.due - st.day;
    return `<button class="panel order ${left <= 0 ? 'urgent' : ''}" data-id="${o.id}">
      <img class="px oic" src="${A().ICON[j.icon]}" alt="">
      <span class="oinfo"><b>${A().esc(j.name[lang()])}</b><small>${A().esc(cname(CLINICS[o.clinic]))}</small>
        <span class="osteps">${j.steps.map((s, k) => `<img class="px ${k < o.scores.length ? 'done' : k === o.scores.length ? 'now' : ''}" src="${A().ICON[s]}" alt="">`).join('')}</span>
        <small class="${left <= 0 ? 'neg' : ''}">⏳ ${t.due(left)}</small></span>
      <span class="opay">${money(o.base)}</span>
    </button>`;
  }

  function renderOrder() {
    A().setView('simOrder');
    const o = st.orders.find(x => x.id === cur); if (!o) return renderLab();
    const t = L(), j = JOBS[o.type], done = o.scores.length >= j.steps.length, nextTool = j.steps[o.scores.length];
    const toolName = id => TOOLS.find(x => x.id === id).name[lang()];
    A().$app.innerHTML = `${header(A().esc(j.name[lang()]))}
      <div class="panel">
        <div class="ohead"><img class="px oic" src="${A().ICON[j.icon]}" alt=""><div><b>${A().esc(cname(CLINICS[o.clinic]))}</b><br><small>⏳ ${t.due(o.due - st.day)} · ${t.pay}: ${money(o.base)}</small></div></div>
        <h3 class="sect">${t.steps}</h3>
        <ol class="slist">${j.steps.map((s, k) => `
          <li class="${k < o.scores.length ? 'done' : k === o.scores.length ? 'now' : ''}">
            <img class="px" src="${A().ICON[s]}" alt=""><span>${A().esc(toolName(s))}</span>
            <span class="sres">${k < o.scores.length ? A().starRow(A().scoreStars(o.scores[k])) : ''}</span></li>`).join('')}</ol>
        <div class="row" style="margin-top:12px">${done
          ? `<button class="btn green big" id="go">📦 ${t.deliver}</button>`
          : `<button class="btn green big" id="go">▶ ${A().esc(toolName(nextTool))}</button>`}</div>
      </div>`;
    bindBack(renderLab);
    A().$app.querySelector('#go').onclick = () => {
      SFX.click();
      if (done) return deliver(o);
      A().play(nextTool, score => { o.scores.push(score); save(); renderStep(o, score); }, renderOrder);
    };
  }
  function renderStep(o, score) {
    A().setView('simStep');
    const t = L(), n = A().scoreStars(score);
    A().$app.innerHTML = `<div class="panel result">
      <div class="stars">${[0, 1, 2].map(k => `<img class="px" src="${k < n ? A().STAR_ON : A().STAR_OFF_URL}" alt="" style="transform:none">`).join('')}</div>
      <div class="score">${score}</div><div class="msg">${t.quality}</div>
      <div class="row"><button class="btn green" id="ok">${t.cont} ${lang() === 'ar' ? '◀' : '▶'}</button></div></div>`;
    for (let k = 0; k < n; k++) setTimeout(() => SFX.star(k), 200 + k * 250);
    A().$app.querySelector('#ok').onclick = () => { SFX.click(); renderOrder(); };
  }
  function deliver(o) {
    const t = L(), q = o.scores.reduce((a, b) => a + b, 0) / o.scores.length;
    const pay = Math.round(o.base * (0.6 + 0.6 * q / 100) * (0.8 + st.rep / 250));
    const drep = q >= 80 ? 3 : q >= 50 ? 1 : -2;
    st.money += pay; st.rep = clamp(st.rep + drep, 0, 100); st.today.income += pay; st.today.delivered++;
    st.orders = st.orders.filter(x => x !== o); save();
    SFX.win();
    flash = `📦 ${t.delivered} <b class="cash"><bdi dir="ltr">+${money(pay)}</bdi></b><br><small>${t.quality}: ${Math.round(q)} · ${t.happy[q >= 80 ? 2 : q >= 50 ? 1 : 0]}</small>`;
    renderLab();
  }

  function renderShop() {
    A().setView('simShop');
    const t = L(), $ = A().$app;
    $.innerHTML = `${header(t.shop)}
      <div class="panel note">🔓 ${t.unlocks}</div>
      <div class="shop">${SHOP.map(it => {
        const have = st.owned.includes(it.id), tool = TOOLS.find(x => x.id === it.id);
        return `<div class="panel item"><img class="px oic" src="${A().ICON[it.id]}" alt="">
          <span class="oinfo"><b>${A().esc(tool.name[lang()])}</b><small>${A().esc(tool.desc[lang()])}</small></span>
          ${have ? `<span class="owned">${t.owned}</span>` : `<button class="btn ${st.money >= it.price ? 'green' : 'grey'}" data-id="${it.id}">${money(it.price)}</button>`}</div>`;
      }).join('')}</div>
      <div class="row" style="margin-top:22px"><button class="btn grey" id="reset">${confirmReset ? t.sure : '↺ ' + t.reset}</button></div>`;
    bindBack(renderLab);
    $.querySelectorAll('.item .btn').forEach(b => b.onclick = () => {
      const it = SHOP.find(x => x.id === b.dataset.id);
      if (st.money < it.price) { SFX.bad(); b.textContent = t.poor; return; }
      const before = canDo('crown');
      st.money -= it.price; st.owned.push(it.id); save(); SFX.win();
      if (!before && canDo('crown')) flash = `🔓 ${t.newUnlock}`;
      renderShop();
    });
    $.querySelector('#reset').onclick = () => {
      if (!confirmReset) { confirmReset = true; SFX.click(); return renderShop(); }
      confirmReset = false; st = START(); newDay(true); SFX.bad(); renderLab();
    };
  }

  function endDay() {
    const t = L();
    const missed = st.orders.filter(o => o.due <= st.day);
    st.orders = st.orders.filter(o => o.due > st.day);
    st.rep = clamp(st.rep - missed.length * 6, 0, 100);
    st.money -= RENT;
    const sum = { day: st.day, income: st.today.income, delivered: st.today.delivered, missed: missed.length, drep: st.rep - st.today.rep0 };
    st.day++; newDay(false);
    A().setView('simDay');
    A().$app.innerHTML = `<div class="panel result">
      <h2 style="color:var(--y);margin:6px 0 12px">🌙 ${t.summary} · ${t.day(sum.day)}</h2>
      <table class="sum">
        <tr><td>📦 ${t.income} (${sum.delivered})</td><td class="cash"><bdi dir="ltr">+${money(sum.income)}</bdi></td></tr>
        <tr><td>🏠 ${t.rent}</td><td class="neg">${money(-RENT)}</td></tr>
        <tr><td>⏰ ${t.expired}</td><td class="${sum.missed ? 'neg' : ''}">${sum.missed}</td></tr>
        <tr><td>⭐ ${t.rep}</td><td class="${sum.drep < 0 ? 'neg' : 'cash'}"><bdi dir="ltr">${sum.drep >= 0 ? '+' : ''}${sum.drep}</bdi></td></tr>
        <tr class="tot"><td>💰</td><td class="${st.money < 0 ? 'neg' : 'cash'}">${money(st.money)}</td></tr>
      </table>
      <div class="row"><button class="btn green" id="nd">☀️ ${t.newDay}: ${t.day(st.day)}</button></div></div>`;
    SFX.good();
    A().$app.querySelector('#nd').onclick = () => { SFX.click(); renderLab(); };
  }

  return {
    card, open: renderLab, render: () => renderLab(),
    back() { const $ = A().$app; if ($.querySelector('#sback')) $.querySelector('#sback').click(); else renderLab(); }
  };
})();
