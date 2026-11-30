// Each tool: names, description, tip, steps (with the progress value where each step starts),
// and anim(c, p, t): p = progress through the demo [0,1), t = seconds (for spinning, flicker).
const TOOLS = [
// ---------------------------------------------------------------- 1. Ceramic furnace
{
  id: 'furnace', cat: 'machines', dur: 10, thumb: 0.6,
  name: { ar: 'فرن السيراميك', en: 'Ceramic furnace', fr: "Four à céramique" },
  desc: {
    ar: 'فرن يُذيب طبقات بودرة السيراميك ويحوّلها إلى طبقة صلبة ولامعة فوق التاج.',
    en: 'Fuses layers of ceramic powder into a hard, glossy surface on the crown.',
    fr: "Fait fondre les couches de poudre céramique pour obtenir une surface dure et brillante sur la couronne."
  },
  task: { ar: 'طهي (حرق) طبقات السيراميك', en: 'firing ceramic layers', fr: "cuire les couches de céramique" },
  steps: [
    { at: 0.00, ar: 'ضع التاج على صينية الحرق', en: 'Place the crown on the firing tray', fr: "Placer la couronne sur le support de cuisson" },
    { at: 0.20, ar: 'تنغلق غرفة الفرن', en: 'The firing chamber closes', fr: "La chambre de cuisson se ferme" },
    { at: 0.35, ar: 'تفريغ الهواء ورفع الحرارة حتى حوالي 930°C', en: 'Vacuum on, heat rises to ~930°C', fr: "Vide activé, la température monte jusqu'à environ 930 °C" },
    { at: 0.75, ar: 'يبرد الفرن وينفتح: السيراميك صلب ولامع', en: 'It cools and opens: the ceramic is hard and glossy', fr: "Le four refroidit et s'ouvre : la céramique est dure et brillante" }
  ],
  tip: { ar: 'لا تفتح الفرن وهو ساخن جداً: التبريد المفاجئ قد يشقّق السيراميك.', en: 'Never open it while very hot: sudden cooling can crack the ceramic.', fr: "Ne jamais ouvrir le four trop chaud : un refroidissement brutal peut fissurer la céramique." },
  anim(c, p, t) {
    table(c);
    const heat = p < 0.35 ? 0 : p < 0.75 ? ease(seg(p, 0.35, 0.7)) : 1 - seg(p, 0.75, 0.95);
    const temp = p < 0.35 ? 400 : p < 0.75 ? lerp(400, 930, ease(seg(p, 0.35, 0.7))) : lerp(930, 450, seg(p, 0.75, 1));
    // base
    rr(c, 110, 150, 180, 82, 10, '#e3e9f0', '#9aa8b8');
    rr(c, 200, 172, 74, 28, 5, '#10202f');
    txt(c, Math.round(temp) + '°C', 237, 186, 15, heat > 0.05 ? '#ff8c42' : '#7fdbff');
    circ(c, 140, 186, 8, '#2a9d8f'); circ(c, 166, 186, 8, '#e9c46a');
    rr(c, 150, 210, 100, 8, 3, '#c9d2dc');
    // tray + crown
    rr(c, 160, 140, 80, 10, 3, '#b8c2cc', '#8996a5', 1);
    const drop = ease(seg(p, 0, 0.15));
    const fired = seg(p, 0.75, 0.85);
    c.save(); c.globalAlpha = drop;
    crown(c, 200, lerp(60, 122, drop), 0.75, fired > 0 ? '#f8f4ea' : '#e6d9c1', 'rgba(0,0,0,0.25)', fired * 0.9);
    if (!fired) for (let i = 0; i < 10; i++) circ(c, 190 + rnd(i) * 20, lerp(60, 122, drop) - 8 + rnd(i + 9) * 18, 0.9, 'rgba(120,100,70,0.35)');
    c.restore();
    // rods + head (muffle)
    const open = p < 0.2 ? 1 : p < 0.35 ? 1 - ease(seg(p, 0.2, 0.35)) : p < 0.78 ? 0 : ease(seg(p, 0.78, 0.92));
    const hy = 70 - open * 68;
    rr(c, 118, hy + 30, 8, 150 - hy - 30, 2, '#9aa8b8'); rr(c, 274, hy + 30, 8, 150 - hy - 30, 2, '#9aa8b8');
    rr(c, 130, hy, 140, 82, 14, '#cfd8e3', '#8996a5');
    rr(c, 130, hy, 140, 82, 14, `rgba(255,120,40,${heat * 0.35})`);
    rr(c, 150, hy + 14, 100, 10, 4, '#2b3a55');
    if (heat > 0) { c.save(); c.globalAlpha = heat; c.shadowColor = '#ff7b00'; c.shadowBlur = 25; rr(c, 140, hy + 74, 120, 6, 3, '#ff9a3c'); c.restore(); }
    if (p > 0.86) { sparkle(c, 214, 108, 7, pingpong(t * 1.2)); sparkle(c, 188, 118, 5, pingpong(t * 1.2 + 0.5)); }
  }
},
// ---------------------------------------------------------------- 2. Milling machine
{
  id: 'milling', cat: 'machines', dur: 11, thumb: 0.55,
  name: { ar: 'آلة التفريز (CAD/CAM)', en: 'Milling machine (CAD/CAM)', fr: "Usineuse (CFAO)" },
  desc: {
    ar: 'تنحت التاج من قطعة زركونيا أو شمع أو راتنج حسب التصميم المرسوم في الحاسوب.',
    en: 'Carves the crown out of a zirconia, wax or resin block, following the computer design.',
    fr: "Taille la couronne dans un bloc de zircone, de cire ou de résine, selon le design réalisé sur ordinateur."
  },
  task: { ar: 'نحت تاج من قرص زركونيا', en: 'carving a crown from a zirconia block', fr: "usiner une couronne dans un disque de zircone" },
  steps: [
    { at: 0.00, ar: 'يُرسَل التصميم من الحاسوب (CAD)', en: 'The design is sent from the computer (CAD)', fr: "Le design est envoyé depuis l'ordinateur (CAO)" },
    { at: 0.18, ar: 'تُثبَّت القطعة الخام في الحامل', en: 'The raw block is clamped in the holder', fr: "Le bloc brut est fixé dans le support" },
    { at: 0.28, ar: 'الأداة القاطعة تنحت الشكل طبقة بعد طبقة', en: 'The bur carves the shape layer by layer', fr: "La fraise usine la forme couche par couche" },
    { at: 0.86, ar: 'الزركونيا تُلبَّد في فرن خاص فتصغر قليلاً وتصبح صلبة', en: 'Zirconia is sintered: it shrinks a little and becomes hard', fr: "La zircone est frittée : elle se rétracte un peu et devient dure" }
  ],
  tip: { ar: 'الزركونيا تنكمش حوالي 20–25% عند التلبيد، لذلك تُنحت أكبر قليلاً.', en: 'Zirconia shrinks about 20–25% when sintered, so it is milled slightly larger.', fr: "La zircone se rétracte d'environ 20 à 25 % au frittage, elle est donc usinée un peu plus grande." },
  anim(c, p, t) {
    table(c);
    // monitor
    rr(c, 14, 86, 112, 80, 6, '#10202f', '#3a4a5c'); rr(c, 62, 166, 16, 22, 0, '#3a4a5c'); rr(c, 44, 186, 52, 8, 3, '#3a4a5c');
    c.save(); c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4);
    crownPath(c, 70, 126, 0.9); c.strokeStyle = '#5ad1ff'; c.lineWidth = 1.5; c.stroke();
    for (let i = -1; i <= 1; i++) line(c, 70 + i * 9, 108, 70 + i * 9, 142, 'rgba(90,209,255,0.4)', 1);
    c.restore();
    // data dots
    if (p < 0.22) for (let i = 0; i < 4; i++) { const k = (t * 0.8 + i / 4) % 1; circ(c, lerp(126, 160, k), 126 - Math.sin(k * Math.PI) * 18, 3, '#5ad1ff'); }
    // machine
    rr(c, 150, 24, 236, 208, 12, '#e5ebf2', '#9aa8b8');
    rr(c, 166, 40, 204, 160, 8, '#1b2838');
    rr(c, 300, 206, 70, 14, 4, '#2a9d8f');
    const blockIn = ease(seg(p, 0.16, 0.26));
    const carve = seg(p, 0.28, 0.85);
    const sinter = ease(seg(p, 0.86, 0.96));
    const bx = 218, by = 100, bw = 100, bh = 64;
    // holder clamps
    rr(c, bx - 14, by + 18, 14, 28, 3, '#8996a5'); rr(c, bx + bw, by + 18, 14, 28, 3, '#8996a5');
    c.save(); c.globalAlpha = blockIn;
    const s = lerp(1.3, 1.05, sinter);
    if (carve > 0) {
      crown(c, bx + bw / 2, by + bh / 2, s, sinter > 0 ? '#f3ead8' : '#fbfbf7', 'rgba(0,0,0,0.25)', sinter * 0.6);
      if (sinter < 1) { line(c, bx, by + bh / 2, bx + bw / 2 - 28 * s, by + bh / 2, '#e8e8e0', 4); line(c, bx + bw / 2 + 28 * s, by + bh / 2, bx + bw, by + bh / 2, '#e8e8e0', 4); }
    }
    const ycut = by + carve * bh;
    if (carve < 1) {
      c.save(); c.beginPath(); c.rect(bx, ycut, bw, by + bh - ycut); c.clip();
      rr(c, bx, by, bw, bh, 4, '#f4f4ee', '#d0d0c6', 1); c.restore();
    }
    c.restore();
    // spindle + bur
    const carving = carve > 0 && carve < 1;
    const sx = carving ? bx + 10 + (bw - 20) * pingpong(t * 0.9) : bx + bw / 2;
    const tipY = carving ? ycut : 84;
    rr(c, sx - 11, tipY - 58, 22, 40, 5, '#aab4bf', '#6c7a89');
    line(c, sx, tipY - 18, sx, tipY, '#d4a017', 4);
    if (carving) {
      for (let i = 0; i < 3; i++) { const a = t * 30 + i * 2.1; line(c, sx - 2, tipY - 14 + i * 5 + Math.sin(a), sx + 2, tipY - 12 + i * 5 - Math.sin(a), '#7a5b00', 1); }
      for (let i = 0; i < 10; i++) { const k = (t * 2 + rnd(i)) % 1; circ(c, sx + (rnd(i + 3) - 0.5) * 50 * k, tipY - 6 + k * 30, 1.8 * (1 - k), '#fff'); }
    }
    if (sinter > 0.5) { txt(c, '1450°C', bx + bw / 2, 60, 13, '#ff9a3c'); }
  }
},
// ---------------------------------------------------------------- 3. 3D printer
{
  id: 'printer', cat: 'machines', dur: 11, thumb: 0.62,
  name: { ar: 'الطابعة ثلاثية الأبعاد', en: '3D printer', fr: "Imprimante 3D" },
  desc: {
    ar: 'تطبع النماذج والجبائر والتيجان المؤقتة من راتنج سائل يتصلّب بالضوء فوق البنفسجي.',
    en: 'Prints models, splints and temporary crowns from liquid resin hardened by UV light.',
    fr: "Imprime des modèles, des gouttières et des couronnes provisoires en résine liquide durcie par la lumière UV."
  },
  task: { ar: 'طباعة نموذج من راتنج سائل', en: 'printing a model from liquid resin', fr: "imprimer un modèle en résine liquide" },
  steps: [
    { at: 0.00, ar: 'يُملأ الحوض بالراتنج السائل', en: 'The vat is filled with liquid resin', fr: "Le bac est rempli de résine liquide" },
    { at: 0.15, ar: 'تنزل منصة البناء داخل الراتنج', en: 'The build plate dips into the resin', fr: "Le plateau descend dans la résine" },
    { at: 0.25, ar: 'ضوء UV يصلّب كل طبقة، والمنصة ترتفع قليلاً', en: 'UV light hardens each layer, the plate lifts a little', fr: "La lumière UV durcit chaque couche, le plateau remonte un peu" },
    { at: 0.86, ar: 'يُغسل النموذج ويُصلَّب نهائياً بالضوء', en: 'The model is washed and post-cured', fr: "Le modèle est lavé puis polymérisé" }
  ],
  tip: { ar: 'الراتنج السائل يهيّج الجلد: استعمل القفازات دائماً.', en: 'Liquid resin irritates skin: always wear gloves.', fr: "La résine liquide irrite la peau : portez toujours des gants." },
  anim(c, p, t) {
    table(c);
    rr(c, 120, 172, 160, 60, 8, '#2b3a55');
    rr(c, 270, 18, 16, 156, 3, '#9aa8b8');
    // vat
    const fill = ease(seg(p, 0, 0.14));
    rr(c, 140, 140, 120, 34, 4, 'rgba(200,220,240,0.35)', '#8996a5', 2);
    rr(c, 142, 172 - 30 * fill, 116, 30 * fill, 3, 'rgba(255,170,0,0.65)');
    const layers = 24, prog = seg(p, 0.25, 0.85) * layers;
    const k = Math.min(layers, Math.floor(prog)), f = prog - Math.floor(prog);
    const h = k * 2.6;
    let plateY;
    const bottom = 166 - h - 8;
    if (p < 0.15) plateY = 30;
    else if (p < 0.25) plateY = lerp(30, bottom, ease(seg(p, 0.15, 0.25)));
    else if (p < 0.85) plateY = bottom - (f > 0.55 ? Math.sin(seg(f, 0.55, 1) * Math.PI) * 14 : 0);
    else plateY = lerp(bottom, 40, ease(seg(p, 0.86, 0.95)));
    // UV light
    if (p >= 0.25 && p < 0.85 && f < 0.5) { c.save(); c.globalAlpha = 0.55; c.fillStyle = '#8b5cf6'; c.beginPath(); c.moveTo(170, 174); c.lineTo(230, 174); c.lineTo(210, 210); c.lineTo(190, 210); c.fill(); c.restore(); rr(c, 185, 205, 30, 10, 3, '#c4b5fd'); }
    // model hanging under the plate
    const mh = Math.min(h, 46), th = Math.max(0, h - 46);
    rr(c, 165, plateY + 8, 70, mh, 2, '#d9c7a7', 'rgba(0,0,0,0.15)', 1);
    for (let i = 0; i < 4; i++) { const x = 172 + i * 16; if (th > 0) rr(c, x, plateY + 8 + mh - 1, 10, Math.min(th, 14), 4, '#e6d7bb'); }
    // plate + arm
    rr(c, 155, plateY, 90, 9, 2, '#b8c2cc', '#8996a5', 1);
    rr(c, 245, plateY, 30, 9, 2, '#8996a5');
    if (p > 0.92) sparkle(c, 220, plateY + 40, 7, pingpong(t));
  }
},
// ---------------------------------------------------------------- 4. Scanner
{
  id: 'scanner', cat: 'machines', dur: 10, thumb: 0.6,
  name: { ar: 'الماسح الضوئي', en: 'Lab scanner', fr: "Scanner de laboratoire" },
  desc: {
    ar: 'يصوّر النموذج الجبسي من كل الجهات ويحوّله إلى نموذج رقمي ثلاثي الأبعاد في الحاسوب.',
    en: 'Captures the plaster model from every side and turns it into a 3D digital model.',
    fr: "Capture le modèle en plâtre sous tous les angles et le transforme en modèle numérique 3D."
  },
  task: { ar: 'تحويل نموذج جبسي إلى ملف رقمي', en: 'turning a plaster model into a digital file', fr: "transformer un modèle en plâtre en fichier numérique" },
  steps: [
    { at: 0.00, ar: 'ضع النموذج على قاعدة الماسح', en: 'Place the model on the scanner plate', fr: "Placer le modèle sur le plateau du scanner" },
    { at: 0.20, ar: 'القاعدة تدور وتميل لرؤية كل الجهات', en: 'The plate turns and tilts to see every side', fr: "Le plateau tourne et s'incline pour voir toutes les faces" },
    { at: 0.30, ar: 'الكاميرات تلتقط خطوط الضوء على السطح', en: 'Cameras capture light patterns on the surface', fr: "Les caméras captent les motifs lumineux sur la surface" },
    { at: 0.78, ar: 'يظهر النموذج الرقمي في الحاسوب جاهزاً للتصميم', en: 'The digital model appears, ready for design', fr: "Le modèle numérique apparaît, prêt pour la conception" }
  ],
  tip: { ar: 'نظّف النموذج من الغبار والفقاعات قبل المسح لنتيجة دقيقة.', en: 'Clean dust and bubbles off the model before scanning for an accurate result.', fr: "Enlevez la poussière et les bulles du modèle avant de scanner pour un résultat précis." },
  anim(c, p, t) {
    table(c);
    rr(c, 24, 36, 190, 196, 14, '#e9eef4', '#9aa8b8');
    rr(c, 42, 64, 154, 130, 10, '#1b2838');
    circ(c, 80, 76, 7, '#5c6b7a', '#9aa8b8'); circ(c, 158, 76, 7, '#5c6b7a', '#9aa8b8');
    c.beginPath(); c.ellipse(119, 176, 54, 10, 0, 0, TAU); c.fillStyle = '#5c6b7a'; c.fill();
    const drop = ease(seg(p, 0, 0.18));
    const scanning = p > 0.2 && p < 0.8;
    const a = scanning ? (p - 0.2) * 40 : 0;
    c.save(); c.globalAlpha = drop; c.translate(119, lerp(90, 150, drop)); c.scale(0.65 + 0.35 * Math.abs(Math.cos(a * 0.3)), 1);
    plasterModel(c, 0, 0, 0.75); c.restore();
    if (p > 0.3 && p < 0.78) {
      c.save(); c.globalAlpha = 0.55;
      for (let i = 0; i < 6; i++) { const y = 120 + ((t * 40 + i * 9) % 54); line(c, 70, y, 168, y, i % 2 ? '#5ad1ff' : '#a5f3fc', 2); }
      c.restore();
    }
    // monitor with mesh building up
    rr(c, 232, 56, 156, 108, 8, '#10202f', '#3a4a5c'); rr(c, 302, 164, 16, 24, 0, '#3a4a5c'); rr(c, 282, 186, 56, 8, 3, '#3a4a5c');
    const prog = seg(p, 0.3, 0.78);
    const pts = [];
    for (let r = 0; r < 4; r++) for (let q = 0; q < 9; q++) {
      let y = 136 - r * 10; if (r === 3 && q % 2 === 0) continue;
      if (r === 3) y = 104 - Math.abs(Math.sin(q)) * 4;
      pts.push([262 + q * 12, y]);
    }
    const shown = Math.floor(prog * pts.length);
    if (p >= 0.78) { c.save(); c.globalAlpha = seg(p, 0.78, 0.86); plasterModel(c, 310, 112, 0.85, '#7fb3d5', '#bde0fe'); c.restore(); }
    for (let i = 0; i < shown; i++) {
      const [x, y] = pts[i];
      circ(c, x, y, 2, '#5ad1ff');
      if (i > 0) { const [x2, y2] = pts[i - 1]; if (Math.abs(x - x2) < 14) line(c, x, y, x2, y2, 'rgba(90,209,255,0.5)', 1); }
      if (i >= 9) { const [x3, y3] = pts[i - 9] || pts[0]; line(c, x, y, x3, y3, 'rgba(90,209,255,0.35)', 1); }
    }
  }
},
// ---------------------------------------------------------------- 5. Sandblaster
{
  id: 'sandblaster', cat: 'machines', dur: 10, thumb: 0.6,
  name: { ar: 'جهاز السفع الرملي', en: 'Sandblaster', fr: "Sableuse" },
  desc: {
    ar: 'يرشّ بودرة أكسيد الألومنيوم بضغط الهواء لتنظيف القطعة وجعل سطحها خشناً ليلتصق جيداً.',
    en: 'Blasts aluminium-oxide powder with air pressure to clean the piece and roughen it for better bonding.',
    fr: "Projette de la poudre d'oxyde d'aluminium sous pression d'air pour nettoyer la pièce et la rendre rugueuse pour une meilleure adhésion."
  },
  task: { ar: 'تخشين سطح الهيكل المعدني', en: 'roughening a metal framework', fr: "rendre rugueuse une armature métallique" },
  steps: [
    { at: 0.00, ar: 'أدخل القطعة داخل الصندوق', en: 'Put the piece inside the cabinet', fr: "Mettre la pièce dans le caisson" },
    { at: 0.20, ar: 'اضبط الضغط (حوالي 2–4 بار)', en: 'Set the pressure (about 2–4 bar)', fr: "Régler la pression (environ 2 à 4 bars)" },
    { at: 0.35, ar: 'رُشّ البودرة على السطح كله', en: 'Blast the powder over the whole surface', fr: "Sabler toute la surface" },
    { at: 0.80, ar: 'السطح أصبح مطفياً وخشناً: جاهز للسيراميك', en: 'The surface is matte and rough: ready for ceramic', fr: "La surface est mate et rugueuse : prête pour la céramique" }
  ],
  tip: { ar: 'لا تُشغّل الجهاز إلا والغطاء مغلق والشفط شغّال: الغبار مضرّ للرئتين.', en: 'Only blast with the lid closed and suction on: the dust harms your lungs.', fr: "Sablez uniquement couvercle fermé et aspiration en marche : la poussière est nocive pour les poumons." },
  anim(c, p, t) {
    table(c);
    rr(c, 40, 28, 290, 204, 12, '#d7dee7', '#8b98a8');
    rr(c, 64, 46, 242, 116, 8, '#33414f');
    circ(c, 120, 196, 22, '#1b2838', '#5c6b7a', 3); circ(c, 250, 196, 22, '#1b2838', '#5c6b7a', 3);
    // gauge + hose
    const pr = ease(seg(p, 0.2, 0.33)) * (p < 0.82 ? 1 : 1 - seg(p, 0.82, 0.9));
    line(c, 330, 120, 356, 120, '#5c6b7a', 5); gauge(c, 364, 84, 24, pr * 0.5, 'bar');
    const drop = ease(seg(p, 0, 0.16));
    const matte = seg(p, 0.35, 0.8);
    const cx = 236, cy = lerp(60, 122, drop);
    c.save(); c.globalAlpha = drop;
    const g = Math.round(lerp(200, 150, matte));
    crown(c, cx, cy, 0.95, `rgb(${g},${g + 6},${g + 12})`, 'rgba(0,0,0,0.35)', 1 - matte);
    for (let i = 0; i < 40 * matte; i++) circ(c, cx - 18 + rnd(i) * 36, cy - 14 + rnd(i + 50) * 28, 0.8, 'rgba(60,60,60,0.5)');
    c.restore();
    // nozzle
    const ang = -0.35 + Math.sin(t * 2.2) * (p > 0.35 && p < 0.8 ? 0.15 : 0);
    c.save(); c.translate(130, 100); c.rotate(ang);
    rr(c, -40, -6, 46, 12, 4, '#aab4bf', '#6c7a89'); rr(c, 6, -3, 14, 6, 2, '#6c7a89');
    c.restore();
    line(c, 92, 110, 70, 160, '#5c6b7a', 4);
    if (p > 0.35 && p < 0.8) {
      const nx = 130 + Math.cos(ang) * 20, ny = 100 + Math.sin(ang) * 20;
      for (let i = 0; i < 26; i++) {
        const k = (t * 3 + rnd(i)) % 1, spread = (rnd(i + 7) - 0.5) * 24 * k;
        circ(c, lerp(nx, cx - 10, k), lerp(ny, cy, k) + spread, 1.3, 'rgba(255,255,255,0.8)');
      }
    }
  }
},
// ---------------------------------------------------------------- 6. Vibrator
{
  id: 'vibrator', cat: 'machines', dur: 10, thumb: 0.5,
  name: { ar: 'الهزّاز', en: 'Plaster vibrator', fr: "Vibreur" },
  desc: {
    ar: 'يهزّ طبعة الأسنان أثناء صبّ الجبس كي يخرج الهواء ويملأ الجبس كل التفاصيل.',
    en: 'Shakes the impression while plaster is poured so air escapes and plaster fills every detail.',
    fr: "Fait vibrer l'empreinte pendant la coulée du plâtre pour chasser l'air et remplir chaque détail."
  },
  task: { ar: 'صبّ الجبس في الطبعة بدون فقاعات', en: 'pouring plaster into an impression without bubbles', fr: "couler le plâtre dans une empreinte sans bulles" },
  steps: [
    { at: 0.00, ar: 'ضع الطبعة فوق الهزّاز وشغّله', en: 'Put the impression on the vibrator and switch it on', fr: "Poser l'empreinte sur le vibreur et l'allumer" },
    { at: 0.22, ar: 'صُبّ الجبس ببطء من جهة واحدة', en: 'Pour the plaster slowly from one side', fr: "Couler le plâtre lentement par un côté" },
    { at: 0.60, ar: 'الاهتزاز يُخرج فقاعات الهواء', en: 'Vibration pushes the air bubbles out', fr: "La vibration fait sortir les bulles d'air" },
    { at: 0.86, ar: 'اتركه يتصلّب (حوالي 45–60 دقيقة)', en: 'Let it set (about 45–60 minutes)', fr: "Laisser durcir (environ 45 à 60 minutes)" }
  ],
  tip: { ar: 'اهتزاز قوي جداً قد يحرّك الطبعة: ابدأ بسرعة متوسطة.', en: 'Too strong a vibration can move the impression: start at medium speed.', fr: "Une vibration trop forte peut déplacer l'empreinte : commencez à vitesse moyenne." },
  anim(c, p, t) {
    table(c);
    const on = p > 0.1 && p < 0.86;
    const dx = on ? Math.sin(t * 70) * 1.6 : 0;
    rr(c, 110, 196, 180, 36, 8, '#2a9d8f'); circ(c, 140, 214, 7, on ? '#80ffdb' : '#1b4332');
    rr(c, 100 + dx, 184, 200, 14, 5, '#3a4a5c');
    if (on) for (let i = 0; i < 2; i++) { c.save(); c.strokeStyle = 'rgba(42,157,143,0.7)'; c.lineWidth = 2; c.beginPath(); c.arc(96 - i * 8, 190, 10 + i * 6, 2.3, 3.9); c.stroke(); c.beginPath(); c.arc(304 + i * 8, 190, 10 + i * 6, -0.8, 0.8); c.stroke(); c.restore(); }
    const slide = ease(seg(p, 0, 0.12));
    const x0 = lerp(-120, 0, slide) + dx;
    // tray + impression
    rr(c, 150 + x0, 150, 100, 34, 6, '#8fa1b3', '#5c6b7a', 1.5); rr(c, 250 + x0, 160, 44, 10, 3, '#8fa1b3');
    rr(c, 156 + x0, 154, 88, 22, 4, '#c77dff');
    const fill = ease(seg(p, 0.25, 0.6));
    if (fill > 0) {
      rr(c, 158 + x0, 172 - 20 * fill, 84 * Math.min(1, fill * 1.6), 20 * fill + 2, 3, '#f1efe6');
      const nb = Math.round(12 * (1 - seg(p, 0.6, 0.86)));
      for (let i = 0; i < nb; i++) {
        const k = (t * 0.7 + rnd(i)) % 1;
        circ(c, 164 + x0 + rnd(i + 3) * 72, 172 - 20 * fill * k, 1.5 + rnd(i) * 1.5, null, 'rgba(120,120,120,0.6)', 1);
      }
    }
    // bowl + stream
    if (p > 0.18 && p < 0.64) {
      const tilt = ease(seg(p, 0.18, 0.25)) * 0.8;
      c.save(); c.translate(120, 70); c.rotate(tilt);
      c.beginPath(); c.arc(0, 0, 34, 0, Math.PI); c.closePath(); c.fillStyle = '#ffb4a2'; c.fill(); c.strokeStyle = '#e5989b'; c.lineWidth = 2; c.stroke();
      c.restore();
      if (p > 0.25 && p < 0.6) line(c, 150, 84, 162 + x0, 160 - 20 * fill, '#f1efe6', 7);
    }
    if (p > 0.88) { txt(c, '⏱ 45–60 min', 200, 120, 14, '#2b3a55'); }
  }
},
// ---------------------------------------------------------------- 7. Vacuum mixer
{
  id: 'vacuum', cat: 'machines', dur: 10, thumb: 0.6,
  name: { ar: 'خلّاط الفراغ', en: 'Vacuum mixer', fr: "Malaxeur sous vide" },
  desc: {
    ar: 'يخلط الجبس أو مادة الكسوة مع الماء ويسحب الهواء لتحصل على خليط ناعم بلا فقاعات.',
    en: 'Mixes plaster or investment with water while removing air for a smooth, bubble-free mix.',
    fr: "Mélange le plâtre ou le revêtement avec l'eau en retirant l'air, pour un mélange lisse et sans bulles."
  },
  task: { ar: 'خلط الجبس بدون فقاعات هواء', en: 'mixing plaster without air bubbles', fr: "mélanger le plâtre sans bulles d'air" },
  steps: [
    { at: 0.00, ar: 'ضع الماء ثم البودرة في الوعاء', en: 'Put water, then powder, into the bowl', fr: "Mettre l'eau, puis la poudre, dans le bol" },
    { at: 0.20, ar: 'ركّب الغطاء ذا المروحة على الجهاز', en: 'Attach the lid with the paddle to the machine', fr: "Fixer le couvercle à pale sur l'appareil" },
    { at: 0.35, ar: 'الخلط مع سحب الهواء (الفراغ)', en: 'Mixing while air is sucked out (vacuum)', fr: "Malaxage pendant que l'air est aspiré (vide)" },
    { at: 0.82, ar: 'خليط ناعم جاهز للصبّ', en: 'A smooth mix, ready to pour', fr: "Un mélange lisse, prêt à couler" }
  ],
  tip: { ar: 'احترم نسبة الماء/البودرة التي يحددها المصنّع لضمان صلابة الجبس.', en: "Follow the maker's water/powder ratio so the plaster sets hard.", fr: "Respectez le rapport eau/poudre du fabricant pour que le plâtre durcisse bien." },
  anim(c, p, t) {
    table(c);
    rr(c, 240, 28, 110, 204, 10, '#e5ebf2', '#9aa8b8');
    rr(c, 150, 46, 110, 34, 8, '#cfd8e3', '#9aa8b8');
    const vac = ease(seg(p, 0.35, 0.5)) * (1 - seg(p, 0.8, 0.86));
    gauge(c, 295, 120, 26, vac * 0.85, '-bar');
    circ(c, 295, 180, 8, vac > 0.1 ? '#2a9d8f' : '#adb5bd');
    const up = ease(seg(p, 0.2, 0.33)) * (1 - ease(seg(p, 0.84, 0.95)));
    const by = lerp(150, 92, up);
    // bowl contents
    const water = ease(seg(p, 0, 0.08)), powder = seg(p, 0.08, 0.18);
    const mixed = seg(p, 0.35, 0.8);
    c.save();
    c.beginPath(); c.moveTo(165, by); c.lineTo(245, by); c.lineTo(238, by + 62); c.quadraticCurveTo(205, by + 74, 172, by + 62); c.closePath();
    c.fillStyle = 'rgba(220,235,245,0.5)'; c.fill(); c.strokeStyle = '#8996a5'; c.lineWidth = 2; c.stroke(); c.clip();
    const level = by + 64 - (water * 24 + powder * 14);
    c.fillStyle = mixed > 0 ? `rgb(${Math.round(lerp(225, 241, mixed))},${Math.round(lerp(220, 239, mixed))},${Math.round(lerp(205, 230, mixed))})` : powder > 0 ? '#e1dccd' : '#a9d6f5';
    c.fillRect(160, level, 100, 80);
    const nb = Math.round(14 * (1 - mixed));
    if (powder > 0) for (let i = 0; i < nb; i++) circ(c, 175 + rnd(i) * 60, level + 6 + rnd(i + 4) * 26, 2, null, 'rgba(110,110,110,0.6)', 1);
    c.restore();
    // powder falling
    if (p > 0.08 && p < 0.18) for (let i = 0; i < 16; i++) { const k = (t * 2 + rnd(i)) % 1; circ(c, 195 + rnd(i + 1) * 20, lerp(40, level, k), 1.5, '#d6cfbd'); }
    // lid + paddle
    if (up > 0.9) {
      rr(c, 160, by - 8, 90, 10, 3, '#8996a5');
      line(c, 205, 80, 205, by + 50, '#6c7a89', 4);
      const w = Math.cos(t * (mixed > 0 && mixed < 1 ? 25 : 0)) * 24;
      line(c, 205 - w, by + 40, 205 + w, by + 40, '#6c7a89', 5);
    }
    if (p > 0.9) sparkle(c, 220, by + 34, 6, pingpong(t));
  }
},
// ---------------------------------------------------------------- 8. Model trimmer
{
  id: 'trimmer', cat: 'machines', dur: 10, thumb: 0.55,
  name: { ar: 'مشذّب النماذج', en: 'Model trimmer', fr: "Taille-plâtre" },
  desc: {
    ar: 'قرص كاشط يدور مع الماء ليقصّ قاعدة النموذج الجبسي ويجعل جوانبه مستوية ومرتبة.',
    en: 'A wet abrasive wheel that trims the base of a plaster model to neat, flat sides.',
    fr: "Une meule abrasive arrosée d'eau qui taille le socle du modèle en plâtre pour obtenir des côtés plats et nets."
  },
  task: { ar: 'تسوية قاعدة النموذج الجبسي', en: 'flattening the base of a plaster model', fr: "aplanir le socle d'un modèle en plâtre" },
  steps: [
    { at: 0.00, ar: 'افتح الماء وشغّل القرص', en: 'Turn on the water and start the wheel', fr: "Ouvrir l'eau et démarrer la meule" },
    { at: 0.15, ar: 'ضع النموذج على الطاولة', en: 'Place the model on the table', fr: "Poser le modèle sur la table" },
    { at: 0.30, ar: 'ادفعه بلطف نحو القرص', en: 'Push it gently against the wheel', fr: "Le pousser doucement contre la meule" },
    { at: 0.80, ar: 'قاعدة مستوية ونظيفة', en: 'A flat, clean base', fr: "Un socle plat et propre" }
  ],
  tip: { ar: 'أبعد أصابعك عن القرص ولا تشغّله أبداً بدون ماء.', en: 'Keep fingers away from the wheel and never run it without water.', fr: "Gardez les doigts loin de la meule et ne la faites jamais tourner sans eau." },
  anim(c, p, t) {
    table(c);
    rr(c, 30, 120, 200, 112, 10, '#d7dee7', '#8b98a8');
    const spin = p > 0.05 ? t * 8 : 0;
    circ(c, 130, 118, 74, '#8d99ae', '#5c6b7a', 3);
    for (let i = 0; i < 40; i++) { const a = spin + i * 0.7, r = 18 + rnd(i) * 52; circ(c, 130 + Math.cos(a) * r, 118 + Math.sin(a) * r, 1.4, '#adb5bd'); }
    circ(c, 130, 118, 12, '#5c6b7a');
    rr(c, 48, 36, 164, 24, 8, '#c0c9d4', '#8b98a8');
    // water
    if (p > 0.03) for (let i = 0; i < 12; i++) { const k = (t * 1.6 + rnd(i)) % 1; circ(c, 200 + rnd(i + 2) * 6, lerp(58, 140, k), 1.6, 'rgba(90,170,255,0.8)'); }
    rr(c, 196, 46, 12, 14, 3, '#5c6b7a');
    // table
    rr(c, 204, 176, 170, 10, 3, '#9aa8b8');
    const place = ease(seg(p, 0.15, 0.28));
    const push = ease(seg(p, 0.3, 0.78));
    const back = ease(seg(p, 0.82, 0.92));
    const mx = lerp(310, 238, push) + back * 50;
    const cut = 204 + 6;
    const trimmedTo = lerp(310, 238, push) - 50;
    c.save(); c.globalAlpha = place;
    c.beginPath(); c.rect(Math.max(cut, trimmedTo + (mx - lerp(310, 238, push))) + 0, 0, 400, 260); c.clip();
    c.translate(mx, 0);
    c.rotate(0);
    plasterModel(c, 0, 146, 0.9);
    c.restore();
    if (push > 0 && push < 1) for (let i = 0; i < 8; i++) { const k = (t * 3 + rnd(i)) % 1; circ(c, 206 - k * 20, 160 + k * 40 + rnd(i) * 10, 1.6, '#e9e4d4'); }
    if (p > 0.86) sparkle(c, 216 + back * 50, 160, 6, pingpong(t));
  }
},
// ---------------------------------------------------------------- 9. Steam cleaner
{
  id: 'steam', cat: 'machines', dur: 9, thumb: 0.55,
  name: { ar: 'منظّف البخار', en: 'Steam cleaner', fr: "Nettoyeur vapeur" },
  desc: {
    ar: 'يُطلق بخاراً ساخناً بضغط عالٍ لإزالة بقايا الشمع والجبس والبودرة عن القطع.',
    en: 'Shoots hot, high-pressure steam to remove wax, plaster and powder residue from pieces.',
    fr: "Projette de la vapeur chaude sous haute pression pour enlever les restes de cire, de plâtre et de poudre."
  },
  task: { ar: 'إزالة بقايا الشمع عن القطعة', en: 'removing wax residue from a piece', fr: "enlever les restes de cire d'une pièce" },
  steps: [
    { at: 0.00, ar: 'يسخن الماء في الخزان ويرتفع الضغط', en: 'Water heats in the tank and pressure builds', fr: "L'eau chauffe dans la cuve et la pression monte" },
    { at: 0.25, ar: 'وجّه الفوهة نحو القطعة', en: 'Aim the nozzle at the piece', fr: "Diriger la buse vers la pièce" },
    { at: 0.35, ar: 'البخار يزيل البقايا', en: 'The steam blasts the residue away', fr: "La vapeur chasse les résidus" },
    { at: 0.85, ar: 'قطعة نظيفة جاهزة للمرحلة التالية', en: 'A clean piece, ready for the next step', fr: "Une pièce propre, prête pour l'étape suivante" }
  ],
  tip: { ar: 'البخار ساخن جداً: أمسك القطعة بملقط لا بيدك.', en: 'Steam is very hot: hold the piece with tweezers, not your fingers.', fr: "La vapeur est très chaude : tenez la pièce avec une pince, pas avec les doigts." },
  anim(c, p, t) {
    table(c);
    rr(c, 30, 120, 120, 112, 10, '#e5ebf2', '#9aa8b8');
    const pr = ease(seg(p, 0, 0.25));
    gauge(c, 90, 166, 26, pr * 0.7, 'bar');
    rr(c, 54, 206, 72, 10, 3, `rgba(255,${Math.round(lerp(200, 90, pr))},60,0.9)`);
    // hose
    c.beginPath(); c.moveTo(150, 150); c.bezierCurveTo(190, 150, 170, 100, 196, 100); c.strokeStyle = '#3a4a5c'; c.lineWidth = 6; c.stroke();
    const aim = ease(seg(p, 0.25, 0.35));
    c.save(); c.translate(lerp(196, 216, aim), 100);
    rr(c, 0, -10, 40, 20, 6, '#cfd8e3', '#8996a5'); rr(c, 38, -4, 18, 8, 2, '#8996a5'); rr(c, 8, 8, 12, 24, 4, '#8996a5');
    c.restore();
    // piece held by tweezers
    line(c, 360, 40, 318, 118, '#8996a5', 4); line(c, 370, 44, 324, 120, '#8996a5', 4);
    const clean = seg(p, 0.35, 0.85);
    crown(c, 314, 132, 0.85, '#d6dbe0', 'rgba(0,0,0,0.3)', clean * 0.8);
    for (let i = 0; i < 9; i++) { c.save(); c.globalAlpha = 1 - clamp(clean * 1.3 - rnd(i) * 0.3); circ(c, 302 + rnd(i) * 26, 122 + rnd(i + 9) * 22, 3 + rnd(i + 3) * 3, '#2a9d8f'); c.restore(); }
    if (p > 0.35 && p < 0.85) for (let i = 0; i < 14; i++) {
      const k = (t * 2.2 + rnd(i)) % 1;
      c.save(); c.globalAlpha = 0.7 * (1 - k); circ(c, lerp(274, 320, k), 100 + (rnd(i + 5) - 0.5) * 40 * k + k * 22, 4 + k * 12, '#ffffff'); c.restore();
    }
    if (p > 0.88) sparkle(c, 320, 124, 7, pingpong(t));
  }
},
// ---------------------------------------------------------------- 10. Polishing lathe
{
  id: 'polisher', cat: 'machines', dur: 10, thumb: 0.7,
  name: { ar: 'آلة التلميع', en: 'Polishing lathe', fr: "Tour à polir" },
  desc: {
    ar: 'محرّك بفرشاة أو قرص قماش يدور بسرعة لتلميع الأجهزة والتيجان حتى تلمع.',
    en: 'A motor with spinning brushes or cloth wheels that polishes dentures and crowns to a shine.',
    fr: "Un moteur avec des brosses ou des disques en tissu qui tournent pour polir les prothèses et les couronnes jusqu'à ce qu'elles brillent."
  },
  task: { ar: 'إعطاء القطعة لمعاناً نهائياً', en: 'giving a piece its final shine', fr: "donner le brillant final à une pièce" },
  steps: [
    { at: 0.00, ar: 'ركّب الفرشاة أو قرص القماش', en: 'Mount the brush or cloth wheel', fr: "Monter la brosse ou le disque en tissu" },
    { at: 0.20, ar: 'ضع معجون التلميع على القرص', en: 'Apply polishing paste to the wheel', fr: "Appliquer la pâte à polir sur le disque" },
    { at: 0.35, ar: 'لمّع بضغط خفيف مع تحريك القطعة', en: 'Polish with light pressure, keep the piece moving', fr: "Polir avec une légère pression en bougeant la pièce" },
    { at: 0.82, ar: 'سطح أملس ولامع', en: 'A smooth, shiny surface', fr: "Une surface lisse et brillante" }
  ],
  tip: { ar: 'أمسك القطعة بقوة تحت مستوى المحور حتى لا يقذفها القرص.', en: 'Hold the piece firmly below the spindle so the wheel cannot throw it.', fr: "Tenez la pièce fermement sous l'axe pour que le disque ne puisse pas la projeter." },
  anim(c, p, t) {
    table(c);
    rr(c, 150, 140, 100, 64, 10, '#2b3a55'); rr(c, 140, 204, 120, 28, 6, '#3a4a5c'); circ(c, 200, 172, 8, p > 0.05 ? '#80ffdb' : '#1b4332');
    line(c, 70, 160, 330, 160, '#aab4bf', 6);
    const mount = ease(seg(p, 0, 0.18));
    const spin = p > 0.18 ? t * 14 : 0;
    // brush (left)
    circ(c, 84, 160, 30, '#a47148');
    for (let i = 0; i < 16; i++) { const a = spin + i * TAU / 16; line(c, 84 + Math.cos(a) * 10, 160 + Math.sin(a) * 10, 84 + Math.cos(a) * 30, 160 + Math.sin(a) * 30, '#6f4518', 2); }
    // cloth wheel (right)
    c.save(); c.globalAlpha = mount; const wx = lerp(370, 316, mount);
    const paste = seg(p, 0.2, 0.32);
    circ(c, wx, 160, 36, paste > 0 ? `rgb(250,${Math.round(lerp(250, 225, paste))},${Math.round(lerp(250, 200, paste))})` : '#fafafa', '#ced4da', 2);
    for (let i = 0; i < 12; i++) { const a = spin + i * TAU / 12; line(c, wx + Math.cos(a) * 8, 160 + Math.sin(a) * 8, wx + Math.cos(a) * 34, 160 + Math.sin(a) * 34, '#dee2e6', 1.5); }
    c.restore();
    if (p > 0.2 && p < 0.32) { rr(c, 330, lerp(80, 110, pingpong(t * 2)), 14, 26, 3, '#e9c46a', '#b08900'); }
    // crown against the wheel
    const pol = seg(p, 0.35, 0.82);
    const near = p > 0.33;
    const cy = near ? 214 + Math.sin(t * 6) * 2 : 240;
    const cx = 316 + (near ? Math.sin(t * 3) * 10 : 0);
    if (p > 0.3) crown(c, cx, cy, 0.7, `rgb(${Math.round(lerp(220, 248, pol))},${Math.round(lerp(214, 244, pol))},${Math.round(lerp(200, 234, pol))})`, 'rgba(0,0,0,0.3)', pol);
    if (p > 0.82) { sparkle(c, cx + 14, cy - 2, 8, pingpong(t)); sparkle(c, cx - 10, cy, 5, pingpong(t + 0.5)); }
  }
},
// ---------------------------------------------------------------- 11. Micromotor
{
  id: 'micromotor', cat: 'hand', dur: 10, thumb: 0.6,
  name: { ar: 'المحرّك الدقيق (ميكروموتور)', en: 'Micromotor', fr: "Micromoteur" },
  desc: {
    ar: 'قبضة يدوية تدير سنابل (فريزات) بسرعة عالية لقصّ وتعديل وتشطيب القطع.',
    en: 'A handpiece that spins burs at high speed to cut, adjust and finish pieces.',
    fr: "Une pièce à main qui fait tourner des fraises à grande vitesse pour couper, ajuster et finir les pièces."
  },
  task: { ar: 'تعديل وتشطيب حواف التاج', en: 'adjusting and finishing crown edges', fr: "ajuster et finir les bords d'une couronne" },
  steps: [
    { at: 0.00, ar: 'اختر السنبلة المناسبة وثبّتها', en: 'Choose the right bur and lock it in', fr: "Choisir la bonne fraise et la verrouiller" },
    { at: 0.20, ar: 'اضبط السرعة من جهاز التحكم', en: 'Set the speed on the control box', fr: "Régler la vitesse sur le boîtier de commande" },
    { at: 0.38, ar: 'عدّل القطعة بضغط خفيف', en: 'Adjust the piece with light pressure', fr: "Ajuster la pièce avec une légère pression" },
    { at: 0.85, ar: 'ارتدِ النظارة والكمامة: الغبار ناعم جداً', en: 'Wear glasses and a mask: the dust is very fine', fr: "Porter lunettes et masque : la poussière est très fine" }
  ],
  tip: { ar: 'السرعة العالية ليست دائماً أفضل: الزركونيا والسيراميك يحتاجان سرعة وسنبلة مناسبتين.', en: 'Faster is not always better: zirconia and ceramic need the right speed and bur.', fr: "Plus vite n'est pas toujours mieux : la zircone et la céramique demandent la bonne vitesse et la bonne fraise." },
  anim(c, p, t) {
    table(c);
    rr(c, 24, 150, 116, 82, 10, '#2b3a55');
    const rpm = ease(seg(p, 0.2, 0.36)) * (p < 0.86 ? 1 : 1 - seg(p, 0.86, 0.95));
    rr(c, 40, 162, 84, 26, 5, '#10202f');
    txt(c, (Math.round(rpm * 35) * 1000).toLocaleString('en-US'), 82, 175, 13, '#80ffdb');
    c.save(); c.translate(82, 210); c.rotate(-2.2 + rpm * 2.8); circ(c, 0, 0, 12, '#aab4bf', '#6c7a89'); line(c, 0, 0, 0, -10, '#2b3a55', 3); c.restore();
    // handpiece pose
    const grind = ease(seg(p, 0.38, 0.46)) * (1 - ease(seg(p, 0.82, 0.9)));
    const ang = lerp(0.2, 0.6, grind);
    let hx = lerp(210, 274, grind), hy = lerp(96, 142, grind);
    if (p > 0.46 && p < 0.82) { hx += Math.sin(t * 5) * 4; hy += Math.cos(t * 7) * 1.5; }
    // cable
    c.beginPath(); c.moveTo(140, 175); c.bezierCurveTo(170, 175, hx - 120, hy - 10, hx - Math.cos(ang) * 82, hy - Math.sin(ang) * 82);
    c.strokeStyle = '#3a4a5c'; c.lineWidth = 5; c.stroke();
    // crown on stand
    rr(c, 288, 196, 26, 36, 3, '#c0c7cf');
    crown(c, 301, 178, 0.75, '#f3ead8');
    c.save(); c.translate(hx, hy); c.rotate(ang);
    rr(c, -82, -10, 74, 20, 9, '#c9d2dc', '#8996a5'); rr(c, -90, -7, 12, 14, 3, '#8996a5');
    rr(c, -8, -5, 16, 10, 3, '#aab4bf');
    const bl = ease(seg(p, 0.03, 0.18)) * 18;
    line(c, 8, 0, 8 + bl, 0, '#d4a017', 3);
    if (rpm > 0.05) for (let i = 0; i < 3; i++) { const o = (t * 60 + i * 5) % 15; line(c, 10 + o, -2, 10 + o, 2, '#7a5b00', 1); }
    c.restore();
    if (p > 0.46 && p < 0.82) for (let i = 0; i < 10; i++) { const k = (t * 2.5 + rnd(i)) % 1; circ(c, 301 + (rnd(i + 2) - 0.5) * 60 * k, 162 - k * 30 + rnd(i) * 10, 1.6 * (1 - k) + 0.4, '#e9e4d4'); }
    if (p > 0.86) {
      const a = seg(p, 0.86, 0.92);
      c.save(); c.globalAlpha = a;
      rr(c, 290, 40, 90, 56, 12, '#ffffff', '#2a9d8f', 2);
      circ(c, 318, 62, 11, 'rgba(90,209,255,0.4)', '#2b3a55', 3); circ(c, 352, 62, 11, 'rgba(90,209,255,0.4)', '#2b3a55', 3); line(c, 329, 62, 341, 62, '#2b3a55', 3);
      rr(c, 318, 78, 34, 12, 5, '#bde0fe', '#5c6b7a', 1);
      c.restore();
    }
  }
},
// ---------------------------------------------------------------- 12. Wax knife
{
  id: 'waxknife', cat: 'hand', dur: 11, thumb: 0.62,
  name: { ar: 'سكين الشمع', en: 'Wax knife', fr: "Couteau à cire" },
  desc: {
    ar: 'أداة معدنية تُسخَّن لتذويب الشمع وبناء شكل السن عليه قطرة بقطرة ثم نحت تفاصيله.',
    en: 'A metal tool heated to melt wax, build up the tooth shape drop by drop, then carve the details.',
    fr: "Un instrument métallique que l'on chauffe pour faire fondre la cire, monter la forme de la dent goutte à goutte, puis sculpter les détails."
  },
  task: { ar: 'بناء شكل السن بالشمع', en: 'building a tooth shape in wax', fr: "monter la forme d'une dent en cire" },
  steps: [
    { at: 0.00, ar: 'سخّن طرف السكين على اللهب', en: 'Heat the tip in the flame', fr: "Chauffer la pointe dans la flamme" },
    { at: 0.24, ar: 'التقط الشمع الذائب', en: 'Pick up the melted wax', fr: "Prendre la cire fondue" },
    { at: 0.36, ar: 'ابنِ الشكل فوق الدعامة قطرة بقطرة', en: 'Build the shape on the die, drop by drop', fr: "Monter la forme sur le moignon, goutte à goutte" },
    { at: 0.80, ar: 'انحت الأخاديد والتفاصيل بعد أن يبرد', en: 'Carve the grooves and details once cool', fr: "Sculpter les sillons et les détails une fois refroidi" }
  ],
  tip: { ar: 'شمع ساخن جداً ينكمش أكثر عند التبريد: سخّن بما يكفي فقط.', en: 'Overheated wax shrinks more as it cools: heat only as much as needed.', fr: "Une cire trop chauffée se rétracte davantage en refroidissant : chauffez juste ce qu'il faut." },
  anim(c, p, t) {
    table(c);
    // burner
    rr(c, 60, 186, 56, 46, 10, 'rgba(127,179,213,0.6)', '#5c8fb3', 2); rr(c, 82, 172, 12, 16, 2, '#8996a5');
    flame(c, 88, 172, 42, t);
    // wax block
    rr(c, 160, 208, 44, 24, 3, '#52b788', '#2d6a4f', 1.5);
    // die on stand
    rr(c, 286, 200, 44, 32, 4, '#adb5bd');
    c.beginPath(); c.moveTo(294, 200); c.lineTo(298, 162); c.quadraticCurveTo(308, 154, 318, 162); c.lineTo(322, 200); c.closePath(); c.fillStyle = '#e9c46a'; c.fill(); c.strokeStyle = '#b08900'; c.lineWidth = 1.5; c.stroke();
    const build = seg(p, 0.36, 0.8);
    if (build > 0) {
      c.save(); c.beginPath(); c.rect(260, 190 - 60 * Math.min(1, build * 1.2), 100, 200); c.clip();
      crown(c, 308, 170, lerp(0.6, 0.85, build), '#52b788', '#2d6a4f'); c.restore();
    }
    if (p > 0.8) { c.save(); c.globalAlpha = seg(p, 0.8, 0.9); line(c, 300, 154, 308, 160, '#1b4332', 1.5); line(c, 308, 160, 316, 154, '#1b4332', 1.5); line(c, 308, 160, 308, 168, '#1b4332', 1.5); c.restore(); }
    // knife path
    const P = [[100, 140], [88, 150], [182, 204], [306, 146], [306, 146]];
    let x, y;
    if (p < 0.08) { x = lerp(200, 88, ease(seg(p, 0, 0.08))); y = lerp(90, 150, ease(seg(p, 0, 0.08))); }
    else if (p < 0.24) { x = 88 + Math.sin(t * 6) * 4; y = 150; }
    else if (p < 0.36) { const k = ease(seg(p, 0.24, 0.3)); const k2 = ease(seg(p, 0.3, 0.36)); x = lerp(lerp(88, 182, k), 306, k2); y = lerp(lerp(150, 204, k), 146, k2); }
    else if (p < 0.8) { x = 296 + pingpong(t * 1.3) * 22; y = 150 - build * 6 + Math.sin(t * 9) * 3; }
    else { x = 300 + pingpong(t * 0.8) * 16; y = 152; }
    const heat = p < 0.08 ? 0 : p < 0.24 ? seg(p, 0.08, 0.22) : 1 - seg(p, 0.6, 0.8);
    c.save(); c.translate(x, y); c.rotate(-0.95);
    line(c, 0, 0, 30, 0, `rgb(${Math.round(lerp(150, 255, heat))},${Math.round(lerp(155, 80, heat))},${Math.round(lerp(165, 40, heat))})`, 4);
    rr(c, 30, -6, 90, 12, 5, '#6c7a89');
    c.restore();
    if (p > 0.24 && p < 0.8) circ(c, x, y + 3, 4, '#52b788');
  }
},
// ---------------------------------------------------------------- 13. Ceramic brush
{
  id: 'brush', cat: 'hand', dur: 12, thumb: 0.55,
  name: { ar: 'فرشاة السيراميك', en: 'Ceramic brush', fr: "Pinceau à céramique" },
  desc: {
    ar: 'فرشاة ناعمة لوضع طبقات عجينة السيراميك فوق الهيكل لإعطاء السن لونه الطبيعي.',
    en: 'A fine brush used to layer ceramic paste onto the framework to give the tooth its natural colour.',
    fr: "Un pinceau fin pour monter les couches de pâte céramique sur l'armature et donner à la dent sa teinte naturelle."
  },
  task: { ar: 'وضع طبقات السيراميك على الهيكل', en: 'layering ceramic onto a framework', fr: "monter la céramique sur une armature" },
  steps: [
    { at: 0.00, ar: 'طبقة معتمة تُخفي لون المعدن', en: 'An opaque layer hides the metal colour', fr: "Une couche d'opaque masque la couleur du métal" },
    { at: 0.30, ar: 'طبقة العاج (دنتين) تعطي اللون الأساسي', en: 'The dentine layer gives the main shade', fr: "La couche de dentine donne la teinte principale" },
    { at: 0.60, ar: 'طبقة المينا على الحافة للشفافية', en: 'An enamel layer at the edge adds translucency', fr: "Une couche d'émail au bord apporte la translucidité" },
    { at: 0.88, ar: 'يذهب التاج إلى فرن السيراميك', en: 'The crown goes to the ceramic furnace', fr: "La couronne part au four à céramique" }
  ],
  tip: { ar: 'اسحب الماء الزائد بمنديل ورقي لتصبح الطبقة متماسكة.', en: 'Blot excess water with a tissue to condense the layer.', fr: "Absorbez l'excès d'eau avec un papier pour condenser la couche." },
  anim(c, p, t) {
    table(c);
    rr(c, 24, 196, 170, 36, 6, '#e8f1f8', '#9aa8b8');
    const cols = ['#f5f1e3', '#e9cf9f', '#dfe9ef'];
    cols.forEach((col, i) => { c.beginPath(); c.ellipse(56 + i * 52, 212, 18, 8, 0, 0, TAU); c.fillStyle = col; c.fill(); c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 1; c.stroke(); });
    rr(c, 286, 196, 30, 36, 3, '#adb5bd');
    const cx = 301, cy = 172;
    crown(c, cx, cy, 0.95, '#9aa1a8', 'rgba(0,0,0,0.35)');
    const L = [seg(p, 0.08, 0.28), seg(p, 0.38, 0.58), seg(p, 0.68, 0.86)];
    c.save(); crownPath(c, cx, cy, 0.98); c.clip();
    if (L[0] > 0) { c.globalAlpha = L[0]; c.fillStyle = cols[0]; c.fillRect(cx - 30, cy - 30, 60, 60); }
    if (L[1] > 0) { c.globalAlpha = L[1]; c.fillStyle = '#ead2a5'; c.fillRect(cx - 30, cy - 30 + 14, 60, 60); }
    if (L[2] > 0) { c.globalAlpha = L[2] * 0.85; c.fillStyle = '#e4eef3'; c.fillRect(cx - 30, cy - 30, 60, 18); }
    c.restore();
    if (L[2] > 0) { c.save(); c.globalAlpha = L[2]; crown(c, cx, cy, 0.95, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.3)', 0.5); c.restore(); }
    // brush motion: dip → apply, for each layer
    let bx, by, col = null;
    const phase = Math.min(2, Math.floor(p / 0.3));
    const lp = (p - phase * 0.3) / 0.3;
    if (p >= 0.88) { bx = 200; by = 90; }
    else if (lp < 0.25) { const k = ease(lp / 0.25); bx = lerp(200, 56 + phase * 52, k); by = lerp(110, 204, k); }
    else { const k = ease(seg(lp, 0.25, 0.4)); bx = lerp(56 + phase * 52, cx - 8, k) + (lp > 0.4 ? pingpong(t * 1.6) * 16 : 0); by = lerp(204, cy - 4, k) + (lp > 0.4 ? Math.sin(t * 8) * 3 : 0); col = cols[phase]; }
    c.save(); c.translate(bx, by); c.rotate(-1.0);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6, -4, 14, -3); c.lineTo(14, 3); c.quadraticCurveTo(6, 4, 0, 0); c.fillStyle = '#5a3e2b'; c.fill();
    if (col) circ(c, 2, 0, 3, col);
    rr(c, 14, -3, 10, 6, 1, '#adb5bd'); rr(c, 24, -3, 96, 6, 3, '#1d3557');
    c.restore();
    if (p > 0.88) { const a = seg(p, 0.88, 0.95); c.save(); c.globalAlpha = a; txt(c, '→ 🔥', 230, 60, 22, '#e76f51', 'center', 'system-ui'); c.restore(); }
  }
},
// ---------------------------------------------------------------- 14. Bowl & spatula
{
  id: 'spatula', cat: 'hand', dur: 10, thumb: 0.6,
  name: { ar: 'الطاسة والملعقة', en: 'Mixing bowl & spatula', fr: "Bol et spatule" },
  desc: {
    ar: 'طاسة مطاطية مرنة وملعقة معدنية لخلط الجبس مع الماء يدوياً.',
    en: 'A flexible rubber bowl and a metal spatula for mixing plaster with water by hand.',
    fr: "Un bol en caoutchouc souple et une spatule métallique pour mélanger le plâtre et l'eau à la main."
  },
  task: { ar: 'خلط الجبس بالماء يدوياً', en: 'hand-mixing plaster with water', fr: "mélanger le plâtre et l'eau à la main" },
  steps: [
    { at: 0.00, ar: 'قِس كمية الماء', en: 'Measure the water', fr: "Mesurer l'eau" },
    { at: 0.18, ar: 'أضف البودرة ببطء إلى الماء', en: 'Add the powder slowly into the water', fr: "Ajouter lentement la poudre dans l'eau" },
    { at: 0.38, ar: 'اخلط بالملعقة حوالي دقيقة حتى يصبح ناعماً', en: 'Mix with the spatula about a minute until smooth', fr: "Mélanger à la spatule environ une minute, jusqu'à obtenir une pâte lisse" },
    { at: 0.85, ar: 'الخليط جاهز للصبّ على الهزّاز', en: 'The mix is ready to pour on the vibrator', fr: "Le mélange est prêt à couler sur le vibreur" }
  ],
  tip: { ar: 'ضع الماء أولاً ثم البودرة، وليس العكس، لتجنّب التكتّلات.', en: 'Water first, then powder, never the reverse, to avoid lumps.', fr: "D'abord l'eau, puis la poudre, jamais l'inverse, pour éviter les grumeaux." },
  anim(c, p, t) {
    table(c);
    // measuring cylinder
    const pour = ease(seg(p, 0.04, 0.12)) * (1 - ease(seg(p, 0.16, 0.2)));
    c.save(); c.translate(90, 150); c.rotate(pour * 1.3);
    rr(c, -14, -70, 28, 80, 4, 'rgba(220,235,245,0.6)', '#8996a5', 2);
    const wl = 1 - seg(p, 0.06, 0.16);
    rr(c, -12, 8 - 60 * wl, 24, 60 * wl, 2, 'rgba(90,170,255,0.6)');
    for (let i = 0; i < 5; i++) line(c, -14, -50 + i * 12, -6, -50 + i * 12, '#5c6b7a', 1);
    c.restore();
    // bowl
    const bx = 220, by = 168;
    c.beginPath(); c.moveTo(bx - 70, by); c.quadraticCurveTo(bx - 66, by + 64, bx, by + 64); c.quadraticCurveTo(bx + 66, by + 64, bx + 70, by); c.closePath();
    c.fillStyle = '#ffb4a2'; c.fill(); c.strokeStyle = '#e5989b'; c.lineWidth = 3; c.stroke();
    const water = seg(p, 0.06, 0.16), powder = seg(p, 0.18, 0.36), mix = seg(p, 0.38, 0.85);
    if (water > 0) {
      c.save(); c.beginPath(); c.ellipse(bx, by + 4, 62, 10, 0, 0, TAU); c.clip();
      c.fillStyle = mix > 0 ? `rgb(${Math.round(lerp(226, 242, mix))},${Math.round(lerp(220, 239, mix))},${Math.round(lerp(204, 230, mix))})` : powder > 0 ? `rgb(${Math.round(lerp(150, 226, powder))},${Math.round(lerp(200, 220, powder))},${Math.round(lerp(240, 204, powder))})` : '#96c8f0';
      c.fillRect(bx - 70, by - 10, 140, 30);
      if (powder > 0) for (let i = 0; i < Math.round(16 * (1 - mix)); i++) circ(c, bx - 50 + rnd(i) * 100, by + rnd(i + 3) * 10, 2.5, 'rgba(180,170,150,0.9)');
      c.restore();
    }
    // powder falling from scoop
    if (p > 0.18 && p < 0.36) {
      rr(c, 196, 60, 48, 20, 6, '#ced4da', '#8996a5');
      for (let i = 0; i < 18; i++) { const k = (t * 2 + rnd(i)) % 1; circ(c, 210 + rnd(i + 1) * 20, lerp(82, by, k), 1.6, '#d6cfbd'); }
    }
    // spatula stirring
    if (p > 0.36) {
      const a = mix > 0 && mix < 1 ? t * 5 : 0;
      const sx = bx + Math.cos(a) * 34, sy = by + 4 + Math.sin(a) * 6;
      line(c, sx, sy, sx + 50, sy - 90, '#6c7a89', 4);
      c.save(); c.translate(sx, sy); c.rotate(-1.06); rr(c, -4, -8, 26, 16, 6, '#adb5bd', '#6c7a89', 1); c.restore();
    }
    if (p > 0.88) sparkle(c, bx + 20, by - 2, 7, pingpong(t));
  }
},
// ---------------------------------------------------------------- 15. Articulator
{
  id: 'articulator', cat: 'hand', dur: 11, thumb: 0.3,
  name: { ar: 'المِفصل (أرتيكولاتور)', en: 'Articulator', fr: "Articulateur" },
  desc: {
    ar: 'جهاز يحاكي حركة الفك ليتأكد صانع الأسنان من أن الأسنان تُطبِق على بعضها بشكل صحيح.',
    en: 'Simulates jaw movement so the technician can check that the teeth bite together correctly.',
    fr: "Simule les mouvements de la mâchoire pour vérifier que les dents s'engrènent correctement."
  },
  task: { ar: 'فحص إطباق الأسنان', en: 'checking how the teeth bite together', fr: "vérifier l'occlusion des dents" },
  steps: [
    { at: 0.00, ar: 'ثبّت النموذجين العلوي والسفلي بالجبس', en: 'Mount the upper and lower models with plaster', fr: "Monter les modèles supérieur et inférieur avec du plâtre" },
    { at: 0.20, ar: 'حاكِ فتح الفم وإغلاقه', en: 'Simulate opening and closing', fr: "Simuler l'ouverture et la fermeture" },
    { at: 0.55, ar: 'حاكِ الحركات الأمامية والجانبية', en: 'Simulate forward and side movements', fr: "Simuler les mouvements de propulsion et de latéralité" },
    { at: 0.80, ar: 'ورق الإطباق يُظهر نقاط التلامس لتعديلها', en: 'Articulating paper marks the contacts to adjust', fr: "Le papier à articuler marque les contacts à ajuster" }
  ],
  tip: { ar: 'تأكد أن الدبوس الأمامي مضبوط على الصفر قبل التركيب.', en: 'Make sure the incisal pin is set to zero before mounting.', fr: "Vérifiez que la tige incisive est réglée sur zéro avant le montage." },
  anim(c, p, t) {
    table(c);
    rr(c, 70, 206, 250, 14, 4, '#c0c7cf', '#8996a5', 1.5);
    rr(c, 300, 112, 14, 100, 3, '#aab4bf', '#8996a5', 1.5);
    const mount = ease(seg(p, 0, 0.18));
    let ang = 0, shift = 0;
    if (p > 0.2 && p < 0.55) ang = 0.32 * pingpong((p - 0.2) / 0.35 * 2);
    if (p > 0.55 && p < 0.8) shift = Math.sin((p - 0.55) / 0.25 * TAU * 2) * 7;
    // lower model
    c.save(); c.globalAlpha = mount; c.translate(0, lerp(30, 0, mount));
    plasterModel(c, 175, 178, 1.0);
    c.restore();
    // upper arm + model
    c.save(); c.translate(307, 112); c.rotate(ang); c.translate(shift, 0);
    rr(c, -250, -8, 260, 14, 4, '#c0c7cf', '#8996a5', 1.5);
    rr(c, -236, 6, 6, 88, 2, '#8996a5');
    c.save(); c.globalAlpha = mount; c.translate(0, lerp(-30, 0, mount));
    plasterModel(c, -132, 34, 1.0, '#f1efe6', '#fbfaf5', true);
    c.restore();
    c.restore();
    circ(c, 307, 112, 9, '#6c7a89', '#2b3a55', 2);
    if (p > 0.8) {
      const a = seg(p, 0.8, 0.86);
      for (let i = 0; i < 5; i++) circ(c, 141 + i * 16 + (i % 2) * 3, 165, 3.5, `rgba(214,40,57,${a})`);
    }
  }
}
];
