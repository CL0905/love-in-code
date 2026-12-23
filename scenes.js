/* scenes.js — 每一幕都是一個函式。頁面下半部打出來的,就是這些函式的原始碼 */
'use strict';
const SCENES = [];

/* 找出剛好能用完 n 個字的字級 */
function fit(n, make) {
  let h = .015, list;
  for (let i = 0; i < 6; i++) { list = make(h); if (list.length <= n && list.length > n * .97) break; h *= Math.sqrt(list.length / (n * .985)); }
  return list.slice(0, n);
}
const rgb = (r, g, b) => [r / 255, g / 255, b / 255];
const css = (c, a = 1) => `rgba(${c.map(x => x * 255 | 0).join()},${a})`;

SCENES.push(function rose(E) {
  // 一朵花,42 片花瓣,每一片都寫滿「我愛你」
  const petals = [];
  for (let ring = 0; ring < 7; ring++) {
    const n = 3 + ring, f = ring / 6;      // 0 花心 → 1 最外層
    for (let i = 0; i < n; i++) petals.push({
      f, turn: (i / n) * TAU + ring * 2.4,
      size: lerp(.62, 1.42, f) * rand(1.06, .94),
      wide: lerp(.44, .98, f), wave: rand(TAU),
    });
  }

  // 花瓣的形狀。open = 0 是花苞,1 是盛開
  const petal = (P, open) => (s, t) => {
    const o = ease(0, 1, open * 1.5 - (1 - P.f) * .5);
    const a = lerp(.62, lerp(1.15, .50, P.f), o);
    const b = lerp(2.42, lerp(2.20, -.62, P.f), o);
    const L = lerp(1.25, P.size, o), d = b - a, x = s * 2 - 1;
    let r = L / d * (Math.sin(a + d * t) - Math.sin(a));
    let y = L / d * (Math.cos(a) - Math.cos(a + d * t));
    r += .05 + P.f * .13 * (1 - o * .6);
    const w = P.wide * Math.pow(t, .55) * Math.sqrt(1 - t ** 5 * .93);
    const turn = P.turn + clamp(x * w / (r + .06), -1.5, 1.5);
    y += Math.sin(x * 6 + P.wave) * .045 * t * t * o;   // 波浪
    y -= x * x * t * .10 * o;                            // 捲邊
    r *= 1 + .07 * x;                       // 一片疊著一片
    return [Math.sin(turn) * r, y, Math.cos(turn) * r];
  };

  // 花莖、葉子、花萼
  const bend = y => Math.sin(y * 1.15) * .13;
  const stem = (s, t) => {
    const y = -t * 2.9, a = s * TAU, r = .042 + .01 * t;
    return [bend(y) + Math.cos(a) * r, y + .06, Math.sin(a) * r];
  };
  const leaf = (at, turn, size) => (s, t) => {
    const x = (s * 2 - 1) * size * .27 * Math.sin(Math.PI * t ** .8);
    const r = t * size, y = at + Math.sin(t * 2.3) * size * .42 + x * x * 2;
    return [bend(at) + Math.sin(turn) * r + Math.cos(turn) * x, y,
      Math.cos(turn) * r - Math.sin(turn) * x];
  };
  const greens = [[stem, 1.4]];
  for (const l of [[-1.0, 1.35, .82], [-1.55, -1.5, .95], [-2.1, 1.9, .6]])
    greens.push([leaf(...l), 1.3]);
  for (let i = 0; i < 5; i++) greens.push([leaf(.0, i * TAU / 5, .3), 1.1]);

  // 把 22,000 句話,一行一行寫上去
  const words = fit(21600, h => [
    ...petals.flatMap(P => writeOn(petal(P, 1), h, E.words).map(q => ({ ...q, P }))),
    ...greens.flatMap(([g, k]) => writeOn(g, h * k, E.words).map(q => ({ ...q, g }))),
  ]);
  for (const q of words) {
    const glow = rand(1.15, .8), t = q.t;
    if (q.P) {
      const deep = mix3([.80, .10, .27], [.98, .30, .48], q.P.f);
      q.c = mix3(deep, [1, .66, .76], t ** 3 * .75).map(x => x * glow);
    } else q.c = [.13 * glow, .62 * glow, .40 * glow];
  }
  const bloom = open => words.map(q =>
    ({ ...place(q.P ? petal(q.P, open) : q.g, q), c: q.c, back: .3 }));

  const bud = bloom(0), full = bloom(1);
  const keys = [bud, bloom(.34), bloom(.67), full].map(k => E.shape(k, 4));
  const storm = E.shape(bud.map(q => {     // 還沒說出口的話,一片雜訊
    const h = .004 + .024 * rand() ** 5, k = rand(.9, .25);
    return { ...q, p: [rand(1.7, -1.7), q.p[1] * 1.15 + rand(.8, -.8) * rand(), rand(.8, -.8)],
      u: [h * E.words[q.w].aspect, 0, 0], v: [0, h, 0], back: 0,
      c: (q.c[1] > q.c[0] ? [.2, .95, .65] : [1, .32, .68]).map(x => x * k) };
  }), 4);

  // 挑一句話,等一下要靠近看
  const near = full.filter(q => { const n = norm(cross(q.u, q.v)); return Math.abs(n[1]) > .75 && len(q.p) > .8 && q.p[2] > .55; });
  const one = near[near.length >> 1] || full[9000];
  let n = norm(cross(one.u, one.v)); if (n[1] < 0) n = n.map(x => -x);
  const read = { eye: add(one.p, n, .30), at: one.p, up: norm(one.v) };

  let step = 0;
  return {
    dur: 27, shape: keys[3],
    enter() { step = 0; E.morph(storm, 1.2, .5); E.water = 0; },
    tick(t) {
      E.glitch = 1 - ease(2.2, 4.8, t);
      const go = (at, i, d) => { if (step === i && t > at) { step++; E.morph(i ? keys[i] : bud0, d); } };
      const bud0 = keys[0];
      go(1.4, 0, 3.0); go(5.0, 1, 1.7); go(6.7, 2, 1.7); go(8.4, 3, 2.2);
      const spin = t * .16;
      let cam = E.orbit(spin, .10, 3.5, [0, .42, 0]);
      cam = E.blend(cam, E.orbit(spin, .62, 3.3, [0, .25, 0]), ease(5, 10, t));
      cam = E.blend(cam, read, ease(11, 14.5, t));           // 靠近
      const drift = add(read.at, norm(one.u), (t - 16) * .035);
      if (t > 11) cam = E.blend(cam, { eye: add(drift, n, .30), at: drift, up: read.up }, ease(12, 14.5, t));
      E.cam = E.blend(cam, E.orbit(spin - 1, .40, 6.1, [0, -.78, 0]), ease(18.5, 23.5, t));
    },
  };
});

SCENES.push(function cat(E) {
  // 用平滑曲線畫東西
  const curve = (pts, closed = true) => {
    const p = [], n = pts.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const g = k => pts[closed ? (k + n) % n : clamp(k, 0, n - 1)];
      const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
      for (let k = 0; k < 10; k++) {
        const t = k / 10, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t
          + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t
          + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
        p.push([f(0), f(1)]);
      }
    }
    return p;
  };
  const mirror = h => [...h, ...h.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  const line = (c, p, n = p.length) => {
    c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(p[i][0], p[i][1]);
  };
  const oval = (c, x, y, a, b, col, r = 0) => {
    c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill();
  };

  // 貓的頭、身體、和整個輪廓
  const head = curve(mirror([[0, -142], [78, -140], [118, -196], [160, -236],
    [186, -180], [200, -84], [218, 6], [190, 88], [104, 140], [0, 152]]));
  const body = curve(mirror([[0, 510], [92, 530], [142, 610], [180, 730],
    [196, 850], [172, 925], [92, 944], [0, 940]]));
  const whole = curve(mirror([[0, 238], [78, 240], [118, 184], [160, 144],
    [186, 200], [200, 296], [218, 386], [190, 468], [128, 522], [150, 620],
    [182, 730], [198, 850], [172, 925], [92, 944], [0, 944]]));

  // 窗外,是下一幕的橋
  const WIN = { x: -205, y: 235, s: .36 };
  const room = (c, t) => {
    const g = c.createLinearGradient(0, 0, 0, 1000);
    g.addColorStop(0, '#1d1030'); g.addColorStop(.75, '#341a35'); g.addColorStop(1, '#4a2430');
    c.fillStyle = g; c.fillRect(-900, 0, 1800, 1000);
    c.save(); c.beginPath(); c.rect(WIN.x - 165, WIN.y - 180, 330, 360); c.clip();
    c.translate(WIN.x, WIN.y); c.scale(WIN.s, WIN.s); c.translate(0, -500);
    paintNight(c, t, {}); c.restore();
    c.strokeStyle = '#8a5a4a'; c.lineWidth = 15;
    c.strokeRect(WIN.x - 165, WIN.y - 180, 330, 360);
    c.globalAlpha = 1 - ease(16.2, 17.6, t);
    c.lineWidth = 7; c.beginPath(); c.moveTo(WIN.x, WIN.y - 180); c.lineTo(WIN.x, WIN.y + 180);
    c.moveTo(WIN.x - 165, WIN.y); c.lineTo(WIN.x + 165, WIN.y); c.stroke(); c.globalAlpha = 1;
    c.fillStyle = '#5b3027'; c.fillRect(-900, 915, 1800, 85);
    // 一串小燈
    for (let i = 0; i < 17; i++) {
      const x = -420 + i * 53, y = 52 + Math.sin(i * .78) * 26;
      const on = .55 + .45 * Math.sin(t * 2.4 + i * 1.9);
      const col = pick2(['#ffcf6b', '#ff7fa8', '#8fd7ff', '#ffe9b8'], i);
      c.globalAlpha = .28 * on; oval(c, x, y, 27, 27, col);
      c.globalAlpha = .45 + .55 * on; oval(c, x, y, 9, 11, col); c.globalAlpha = 1;
    }
    // 剛剛那朵花,插在瓶子裡
    c.strokeStyle = '#3c9b67'; c.lineWidth = 8; c.beginPath();
    c.moveTo(306, 800); c.quadraticCurveTo(318, 690, 300, 590); c.stroke();
    oval(c, 336, 700, 34, 11, '#3c9b67', -.5);
    for (let r = 4; r >= 0; r--) for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + r * .7 + Math.sin(t * .8) * .05, d = r * 11;
      oval(c, 300 + Math.cos(a) * d, 562 + Math.sin(a) * d * .8, 25, 19,
        ['#8f1237', '#c22a55', '#e8527c', '#f77fa0', '#ffadc2'][r], a);
    }
    c.fillStyle = 'rgba(140,190,225,.55)'; c.beginPath();
    c.moveTo(280, 775); c.lineTo(332, 775); c.lineTo(350, 920); c.lineTo(262, 920); c.fill();
  };
  const pick2 = (a, i) => a[i % a.length];

  const FUR = '#f0a75f', DARK = '#c26f32', CREAM = '#fff0dc', INK = '#2a1420';
  const cat = (c, t) => {
    const breath = Math.sin(t * 2.1) * 4;
    // 尾巴
    const tail = curve([[130, 890], [225, 905], [272, 840 + Math.sin(t * 1.7) * 14],
      [250 + Math.sin(t * 1.7) * 26, 745], [278 + Math.sin(t * 1.7) * 44, 690]], false);
    c.strokeStyle = DARK; c.lineWidth = 58; line(c, tail); c.stroke();
    c.strokeStyle = FUR; c.lineWidth = 46; line(c, tail); c.stroke();
    // 身體
    c.fillStyle = FUR; line(c, body); c.fill();
    c.save(); line(c, body); c.clip();
    c.strokeStyle = DARK; c.lineWidth = 13;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      c.beginPath(); c.moveTo(s * 215, 650 + i * 58);
      c.quadraticCurveTo(s * 160, 650 + i * 58, s * 122, 676 + i * 58); c.stroke();
    }
    oval(c, 0, 690 + breath, 92, 160, CREAM); c.restore();
    for (const s of [-1, 1]) {                       // 前腳
      oval(c, s * 50, 830, 43, 104, CREAM); oval(c, s * 52, 922, 54, 27, '#fffaf0');
      c.strokeStyle = '#cf9a72'; c.lineWidth = 4;
      for (const k of [-14, 14]) { c.beginPath(); c.moveTo(s * 52 + k, 918); c.lineTo(s * 52 + k, 940); c.stroke(); }
      c.beginPath(); c.moveTo(0, 790); c.lineTo(0, 925); c.stroke();
    }
    // 頭
    const tilt = Math.sin(t * .9) * .025 + .13 * ease(9.2, 9.9, t) * (1 - ease(11.6, 12.4, t));
    c.save(); c.translate(0, 380 + breath * .7); c.rotate(tilt);
    c.fillStyle = FUR; line(c, head); c.fill();
    c.strokeStyle = DARK; c.lineWidth = 5; c.stroke();
    for (const s of [-1, 1]) {
      const tw = Math.max(0, Math.sin(t * 1.3 + s)) ** 12 * 10;
      c.fillStyle = '#f59aa6'; c.beginPath(); c.moveTo(s * 104, -146);
      c.lineTo(s * (152 + tw), -206); c.lineTo(s * 172, -128); c.fill();
      c.strokeStyle = DARK; c.lineWidth = 12;
      for (const y of [22, 58]) { c.beginPath(); c.moveTo(s * 212, y - 12); c.lineTo(s * 164, y); c.stroke(); }
    }
    c.lineWidth = 14;
    for (const x of [-42, 0, 42]) { c.beginPath(); c.moveTo(x, -138); c.lineTo(x * .8, x ? -92 : -80); c.stroke(); }
    oval(c, 0, 78, 100, 66, CREAM);

    // 眼睛:醒來、眨眼、看見你
    const meow = ease(10.3, 10.5, t) * (1 - ease(11.2, 11.5, t));
    const blink = [8.3, 9.0, 13.2].reduce((v, b) => Math.max(v, 1 - Math.abs(t - b) / .13), 0);
    const open = ease(6.3, 7.1, t) * (1 - clamp(blink)) * (1 - meow);
    const look = [Math.sin(t * .7) * 5 - 12 * ease(12.4, 13, t), -7 * ease(12.4, 13, t)];
    for (const s of [-1, 1]) {
      const x = s * 88, y = 2;
      if (open < .12) {
        c.strokeStyle = INK; c.lineWidth = 10; c.beginPath();
        c.arc(x, meow > .5 ? y + 22 : y - 12, 34, meow > .5 ? Math.PI * 1.12 : .3, meow > .5 ? Math.PI * 1.88 : Math.PI - .3); c.stroke();
        continue;
      }
      c.save(); c.beginPath(); c.ellipse(x, y, 53, 60 * open, 0, 0, TAU); c.clip();
      oval(c, x, y, 53, 60, INK);
      const g = c.createLinearGradient(0, y - 50, 0, y + 55);
      g.addColorStop(0, '#0c3b46'); g.addColorStop(.55, '#25a58f'); g.addColorStop(1, '#b6ffd2');
      oval(c, x + look[0] * .5, y + look[1] * .5, 45, 52, g);
      oval(c, x + look[0], y + look[1], 27, 35, '#080510');
      oval(c, x - 15 + look[0], y - 21 + look[1], 15, 17, '#ffffff');
      oval(c, x + 15 + look[0], y + 17 + look[1], 8, 8, '#e8fff8'); c.restore();
    }
    for (const s of [-1, 1]) { c.globalAlpha = .5; oval(c, s * 146, 66, 30, 17, '#ff7f92'); c.globalAlpha = 1; }
    oval(c, 0, 50, 15, 10, '#e8607a');
    c.strokeStyle = INK; c.lineWidth = 6; c.beginPath();
    c.arc(-17, 68, 17, 0, 2.6); c.moveTo(34, 68); c.arc(17, 68, 17, 0, Math.PI); c.stroke();
    if (meow > 0) oval(c, 0, 94, 17, 22 * meow, '#c23a55');
    c.strokeStyle = 'rgba(255,245,230,.85)'; c.lineWidth = 4;
    for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { c.beginPath(); c.moveTo(s * 112, 74 + k * 13); c.lineTo(s * 250, 66 + k * 32); c.stroke(); }
    c.restore();
    // 紅色蝴蝶結
    for (const s of [-1, 1]) { c.fillStyle = '#e02a48'; c.beginPath(); c.moveTo(0, 546); c.quadraticCurveTo(s * 40, 500, s * 86, 512); c.quadraticCurveTo(s * 72, 548, s * 86, 588); c.quadraticCurveTo(s * 40, 590, 0, 546); c.fill(); }
    oval(c, 0, 546, 18, 20, '#ff6b80');
  };

  const heart = (c, x, y, s, a) => {
    c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = a; c.fillStyle = '#ff6f96'; c.beginPath();
    c.moveTo(0, 30); c.bezierCurveTo(-52, -4, -26, -42, 0, -14); c.bezierCurveTo(26, -42, 52, -4, 0, 30); c.fill(); c.restore();
  };
  const love = []; let last = 0, now = 0, start = 0;

  const paint = c => {
    const t = now, z = ease(14.4, 18, t);
    if (z > 0) {                                     // 走向窗外
      const s = Math.exp(Math.log(1 / WIN.s) * z), k = (s - 1) / (1 / WIN.s - 1);
      c.translate(0, 500); c.scale(s, s); c.translate(-WIN.x * k, -lerp(500, WIN.y, k));
    }
    const r = ease(4.3, 6.8, t) * 1300;              // 房間亮起來
    if (r) { c.save(); c.beginPath(); c.arc(300, 562, r, 0, TAU); c.clip(); room(c, t); c.restore(); }
    const up = ease(2.5, 5.0, t);                    // 從腳開始,慢慢出現
    c.save(); c.beginPath(); c.rect(-900, 1000 - up * 900, 1800, 900); c.clip();
    c.globalAlpha = 1 - ease(.25, .7, z); if (up) cat(c, t); c.restore();
    if (t < 5) {                                     // 一筆畫出輪廓
      const i = Math.floor(ease(.5, 3.2, t) * whole.length);
      if (i > 1) { c.strokeStyle = `rgba(255,238,205,${1 - ease(3.6, 5, t)})`; c.lineWidth = 7; line(c, whole, i); if (i >= whole.length) c.closePath(); c.stroke(); }
      if (i > 1 && i < whole.length) { const [x, y] = whole[i - 1];
        for (let k = 0; k < 2; k++) E.spark([x / 500, 1 - y / 500, .1], [rand(.3, -.3), rand(.3, -.2), 0], rand(.8, .3), [1, .8, .5], rand(.9, .3)); }
    }
    for (const h of love) { const q = (t - h.t) / 2.6; if (q > 0 && q < 1) heart(c, h.x + Math.sin(q * 7 + h.x) * 18, h.y - q * 210, h.s * ease(0, .15, q), 1 - q * q); }
  };
  const purr = (t, n = 7) => { for (let i = 0; i < n; i++) love.push({ t: t + i * .16, x: rand(210, -210), y: rand(260, 200), s: rand(1.3, .6) }); };

  return {
    dur: 18, shape: E.grid,
    enter() { love.length = 0; last = 0; E.water = 0; now = 0; E.painter = paint; E.paint = .8; E.morph(E.grid, 2.4, 1.1); },
    tick(t) {
      now = t; E.painter = paint; E.paint = lerp(.8, 1.05, ease(15, 18, t));
      E.cam = E.blend(E.cam, E.flat, ease(0, 1.6, t));
      if (last < 10.4 && t >= 10.4) { purr(t); E.sound('meow'); }
      last = t;
    },
    tap() { if (now > 6 && now < 14) { purr(now, 5); E.sound('meow'); } },
  };
});

/* 夜晚、月亮、橋、和水面。第二幕的窗外與第三、四幕共用 */
const still = document.createElement('canvas');
function mirrorOf(cv) {
  if (still.width !== cv.width || still.height !== cv.height) { still.width = cv.width; still.height = cv.height; }
  still.getContext('2d', { willReadFrequently: true }).drawImage(cv, 0, 0); return still;
}
function paintNight(c, t, { walk = 0, glow = 0, tint = '255,180,210' }) {
  const sky = c.createLinearGradient(0, 0, 0, 680);
  sky.addColorStop(0, '#0a1030'); sky.addColorStop(.5, '#2a1f5c'); sky.addColorStop(.85, '#7a3568'); sky.addColorStop(1, '#d5705f');
  c.fillStyle = sky; c.fillRect(-900, 0, 1800, 682);
  for (let i = 0; i < 90; i++) {                     // 星星
    const x = ((i * 397.3) % 1500) - 750, y = (i * i * 13.7) % 430;
    c.globalAlpha = .35 + .6 * Math.abs(Math.sin(t * .9 + i * 2.1)); c.fillStyle = '#fff'; c.fillRect(x, y, 6, 6);
  }
  c.globalAlpha = .13; c.fillStyle = '#ffe9c4'; for (const r of [150, 105]) { c.beginPath(); c.arc(-235, 170, r, 0, TAU); c.fill(); }
  c.globalAlpha = 1; c.beginPath(); c.arc(-235, 170, 62, 0, TAU); c.fill();
  for (let i = 0; i < 46; i++) {                     // 對岸的城市
    const x = -900 + i * 40, h = 36 + ((i * 61) % 97) * (.5 + .5 * Math.abs(Math.sin(i * .31)));
    c.fillStyle = '#1b1438'; c.fillRect(x, 672 - h, 37, h + 10);
    for (let k = 0; k < 5; k++) if ((i * 7 + k * 5) % 3) { c.fillStyle = (i + k) % 4 ? '#ffc46e' : '#9fd8ff'; c.globalAlpha = .75; if (k * 20 < h - 14) c.fillRect(x + 7 + (k % 2) * 15, 680 - h + k * 20, 8, 8); c.globalAlpha = 1; }
  }
  if (glow > 0) { const g = c.createRadialGradient(0, 330, 0, 0, 330, 700); g.addColorStop(0, `rgba(${tint},${.34 * glow})`); g.addColorStop(1, `rgba(${tint},0)`); c.fillStyle = g; c.fillRect(-900, 0, 1800, 682); }

  const deck = x => 640 - 26 * (1 - (x / 420) ** 2) * (Math.abs(x) < 420);
  const T = 235, top = 300;                          // 橋塔
  const cable = x => { const a = Math.abs(x); return a < T ? top + 268 * (1 - (a / T) ** 2) : top + (deck(x) - top) * Math.min(1, (a - T) / 330) ** .75; };
  c.strokeStyle = '#b98a9c'; c.lineWidth = 3; for (let x = -720; x <= 720; x += 34) { c.beginPath(); c.moveTo(x, cable(x)); c.lineTo(x, deck(x)); c.stroke(); }
  c.strokeStyle = '#ffd9b0'; c.lineWidth = 7; c.beginPath(); for (let x = -900; x <= 900; x += 12) c.lineTo(x, cable(x)); c.stroke();
  for (const s of [-1, 1]) { c.fillStyle = '#e0687a'; c.fillRect(s * T - 21, top - 12, 12, 400); c.fillRect(s * T + 9, top - 12, 12, 400); for (const y of [top, 400, 500]) c.fillRect(s * T - 21, y, 42, 11); }
  c.strokeStyle = '#f08a80'; c.lineWidth = 15; c.beginPath(); for (let x = -900; x <= 900; x += 20) c.lineTo(x, deck(x) + 8); c.stroke();
  for (let i = 0; i < 43; i++) { const x = -714 + i * 34, on = .6 + .4 * Math.sin(t * 3 - i * .5); c.globalAlpha = on; c.fillStyle = '#fff1b8'; c.beginPath(); c.arc(x, cable(x), 6.5, 0, TAU); c.fill(); if (i % 2) { c.fillStyle = '#ffc873'; c.beginPath(); c.arc(x, deck(x) + 8, 5, 0, TAU); c.fill(); } } c.globalAlpha = 1;

  // 兩個人,從橋的兩端走向彼此
  const person = (x, col, scarf, dir) => {
    const y = deck(x), st = walk < 1 ? Math.sin(t * 8) * 9 : 0;
    c.strokeStyle = '#2b1a3a'; c.lineWidth = 9; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x, y - 34); c.lineTo(x + k * st + k * 4, y); c.stroke(); }
    c.fillStyle = col; c.beginPath(); c.moveTo(x - 9, y - 72); c.lineTo(x + 9, y - 72); c.lineTo(x + 17, y - 24); c.lineTo(x - 17, y - 24); c.fill();
    c.strokeStyle = scarf; c.lineWidth = 9; c.beginPath(); c.moveTo(x - 9, y - 72); c.lineTo(x + 9, y - 72); c.lineTo(x - dir * 24, y - 62 + Math.sin(t * 5) * 4); c.stroke();
    if (walk >= 1) { c.strokeStyle = col; c.lineWidth = 8; c.beginPath(); c.moveTo(x + dir * 9, y - 60); c.lineTo(dir * -1, y - 42); c.stroke(); }
    c.fillStyle = '#ffe0c8'; c.beginPath(); c.arc(x, y - 89, 14, 0, TAU); c.fill();
    c.fillStyle = '#4a2a3a'; c.beginPath(); c.arc(x, y - 92, 15, Math.PI, 0); c.fill();
  };
  if (walk > 0) {
    const d = lerp(430, 27, Math.min(1, walk)); person(-d, '#8fc7ff', '#ffe08a', 1); person(d, '#ffa9c6', '#ffffff', -1);
    const k = -d - 74, y = deck(k), hop = walk < 1 ? Math.abs(Math.sin(t * 9)) * 6 : 0;        // 貓也跟來了
    c.fillStyle = c.strokeStyle = '#ffab5e'; c.beginPath(); c.ellipse(k, y - 17 - hop, 21, 12, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(k + 21, y - 28 - hop, 11, 0, TAU); c.fill();
    c.lineWidth = 6; c.beginPath(); c.moveTo(k - 19, y - 19); c.quadraticCurveTo(k - 40, y - 26, k - 35, y - 50 + Math.sin(t * 4) * 5); c.stroke();
  }
  // 水面:把天空倒過來,再輕輕搖晃
  const m = c.getTransform(), cv = mirrorOf(c.canvas), H = Math.round((1000 - 680) * m.d), y0 = m.f + 680 * m.d;
  c.fillStyle = '#140f33'; c.fillRect(-900, 680, 1800, 700);
  if (m.a > .1 && y0 < cv.height && m.d * 1000 > 60) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .62;
    for (let i = 0; i < H; i++) {
      const sy = y0 - 2 - i * 1.55, wob = Math.sin(i * .55 + t * 2.6) * (1 + i * .05) + Math.sin(i * .21 - t * 1.4) * 1.5;
      if (sy > 1 && y0 + i < cv.height) c.drawImage(cv, 0, sy, cv.width, 1.6, wob, y0 + i, cv.width, 1.2);
    }
    c.restore();
  }
}

SCENES.push(function bridge(E) {
  // 我從這一端,你從那一端
  let now = 0, met = false;
  const walk = t => clamp((t - 1.5) / 8.5, .001, 1);

  const paint = c => {
    const near = ease(5.5, 10.5, now) * (1 - ease(12.6, 14.5, now));
    const zoom = lerp(1, 2.05, near);                // 鏡頭慢慢靠近
    c.translate(0, lerp(500, 540, near)); c.scale(zoom, zoom); c.translate(0, -lerp(500, 575, near));
    paintNight(c, now, { walk: walk(now) });
    const h = ease(10.2, 10.9, now) * (1 - ease(13.5, 14.4, now));                 // 相遇的時候
    if (h > 0) {
      const s = h * (1.25 + .13 * Math.sin(now * 6));
      c.translate(0, 486 - h * 14); c.scale(s, s); c.fillStyle = '#ff5f8c'; c.beginPath();
      c.moveTo(0, 26); c.bezierCurveTo(-46, -4, -23, -38, 0, -12);
      c.bezierCurveTo(23, -38, 46, -4, 0, 26); c.fill();
    }
  };

  return {
    dur: 14.5, shape: E.grid,
    enter() { met = false; now = 0; E.painter = paint; E.paint = 1.05; E.morph(E.grid, 2, .8); E.water = 0; },
    tick(t) {
      now = t; E.painter = paint; E.cam = E.blend(E.cam, E.flat, ease(0, 1.4, t));
      if (!met && t > 10.3) {                        // 心動,是有火花的
        met = true; E.sound('chime');
        for (let i = 0; i < 90; i++) {
          const a = rand(TAU), v = rand(.8, .1);
          E.spark([0, .12, .1], [Math.cos(a) * v, Math.sin(a) * v, 0], rand(1.9, .8), pick([[1, .5, .7], [1, .85, .6]]), .5);
        }
      }
    },
  };
});

SCENES.push(function fireworks(E) {
  // 每一顆火花,都只是一條公式
  const COLORS = [[1, .32, .55], [1, .72, .30], [.42, .75, 1], [.72, .48, 1], [1, .92, .78], [.35, 1, .75]];
  let now = 0, glow = 0, next = 0, tint = '255,180,210', queue = [];

  const shapes = {
    ball(i, n) {                                     // 菊
      const z = 1 - 2 * (i + .5) / n, a = i * 2.39996, s = Math.sqrt(1 - z * z), v = rand(1.05, .9);
      return [Math.cos(a) * s * v, Math.sin(a) * s * v, z * v];
    },
    heart(i, n) {                                    // 心
      const a = i / n * TAU, s = i % 3 ? 1 : .62;
      return [16 * Math.sin(a) ** 3 / 15 * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15 * s, 0];
    },
    ring(i, n) { const a = i / n * TAU, b = i % 2 ? .5 : 1; return [Math.cos(a) * b, Math.sin(a) * b * .8, Math.sin(a) * .5]; },
    willow() { const a = rand(TAU), v = rand(.75, .1); return [Math.cos(a) * v, Math.sin(a) * v + .2, rand(.4, -.4)]; },
  };

  const burst = (x, y, kind = 'ball', size = 1, color = pick(COLORS)) => {
    const n = kind === 'ball' ? 210 : 170, c2 = pick(COLORS);
    for (let i = 0; i < n; i++) {
      const v = shapes[kind](i, n).map(k => k * size);
      const life = kind === 'willow' ? rand(3.3, 2.2) : rand(2.2, 1.5);
      const c = kind === 'willow' ? [1, .75, .38] : i % 4 ? color : c2;
      E.spark([x, y, 0], v, life, c, kind === 'willow' ? .75 : .62);
    }
    glow = 1; tint = color.map(k => k * 255 | 0).join(); E.sound('boom');
  };

  const launch = (x, y, kind, size, color) => {      // 升空,然後綻放
    for (let i = 0; i < 26; i++) E.spark([x + rand(.008, -.008), lerp(-.3, y, i / 26), 0], [0, .1, 0], .5, [1, .85, .6], .32, i / 26 * .75);
    queue.push({ at: E.time + .8, go: () => burst(x, y, kind, size, color) }); E.sound('rise');
  };
  E.launch = launch; E.burst = burst;
  E.pump = () => { queue = queue.filter(q => E.time < q.at || (q.go(), false)); };

  const paint = c => { glow *= .965; paintNight(c, now + 14.5, { walk: 1, glow, tint }); };

  return {
    dur: 17, shape: E.grid,
    enter() { next = 0; now = 0; queue = []; E.paint = 1.05; E.water = -.36; E.painter = paint; E.morph(E.grid, 1.6, .6); },
    tick(t) {
      now = t; E.painter = paint; E.cam = E.blend(E.cam, E.flat, ease(0, 1.4, t));
      const w = Math.min(E.aspect, 1.3) * .72;
      if (t > next && t < 14.5) {
        const finale = t > 10.5;
        launch(rand(w, -w), rand(.72, .22), pick(['ball', 'ball', 'willow', 'ring']), rand(.85, .5));
        next = t + (finale ? .26 : rand(.95, .55));
        if (t > 4 && t < 5 || finale && Math.random() < .25) launch(0, .42, 'heart', .95, COLORS[0]);
      }
    },
  };
});

SCENES.push(function mobius(E) {
  // 只有一個面的環。沿著它一直走,會回到原點
  const R = 1, half = .36;
  const band = (s, t) => {
    const u = s * TAU, v = (t * 2 - 1) * half;
    const r = R + v * Math.cos(u / 2);               // 轉半圈就好
    return [r * Math.cos(u), v * Math.sin(u / 2), r * Math.sin(u)];
  };

  const words = fit(12500, h => writeOn(band, h, E.words)).map(q => {
    const a = q.s * TAU, g = rand(1.15, .8);
    const c = [.70 + .30 * Math.cos(a), .46 + .20 * Math.cos(a - 2.8), .82 + .18 * Math.cos(a - 3.4)];
    return { ...place(band, q), c: c.map(x => x * g), back: .26 };
  });

  // 剩下的字,變成環外面的星河
  while (words.length < 21000) {
    const k = rand() ** .7, r = 1.75 + k * 3.2, a = rand(TAU) + r * 1.4, arm = Math.floor(rand(3)) * TAU / 3;
    const b = a * .18 + arm + r * 1.4, h = rand(.013, .005), w = Math.floor(rand(LOVE.length));
    words.push({ p: [Math.cos(b) * r, rand(.12, -.12) * (2.2 - k), Math.sin(b) * r],
      u: [-Math.sin(b) * h * E.words[w].aspect, 0, Math.cos(b) * h * E.words[w].aspect], v: [0, h, 0], w,
      c: mix3([1, .55, .70], [.40, .45, 1], k), back: 0 });
  }
  const shape = E.shape(words, 5);

  // 在環上的位置(走兩圈,才算走完)
  const walk = u => {
    const v = half * .0, p = band(u / TAU % 1, .5 + v), q = band((u + .06) / TAU % 1, .5);
    const n = [Math.cos(u) * -Math.sin(u / 2), Math.cos(u / 2), Math.sin(u) * -Math.sin(u / 2)];
    return { p, q, n };
  };

  return {
    dur: 19, shape,
    enter() { E.morph(shape, 3, .9); E.water = 0; },
    tick(t) {
      const spin = t * .30, u = t * .78;
      const far = E.orbit(spin + .5, .58, 4.35);
      const { p, q, n } = walk(u);                   // 沿著環往前走
      const ride = { eye: add(p, n, .19), at: add(band((u + .5) / TAU % 1, .5), walk(u + .5).n, .03), up: n };
      const inside = ease(6.6, 9, t) * (1 - ease(13.6, 16, t));
      E.cam = E.blend(E.cam, E.blend(far, ride, inside), t < 2 ? ease(0, 2, t) : 1);
      const a = walk(t * 1.7), side = Math.floor(t * 1.7 / TAU) % 2 ? -1 : 1;
      if (t > 2) for (let i = 0; i < 2; i++)         // 一顆不停往前的星
        E.spark(add(a.p, a.n, .035 * side), [rand(.1, -.1), rand(.1, -.1), rand(.1, -.1)], rand(1.5, .5), [1, .82, .55], rand(.75, .25));
    },
  };
});

SCENES.push(function heart(E) {
  // 走了這麼遠,其實只是想把心交給你
  const surface = (s, t) => {
    const a = s * TAU, b = Math.acos(1 - 2 * clamp(t, .0005, .9995)), k = Math.sin(b);
    const x = 16 * Math.sin(a) ** 3;
    const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    return [x * k / 17, (y * k + 1.5) / 17, Math.cos(b) * .46];
  };
  const words = fit(15000, h => writeOn(surface, h, E.words)).map(q => {
    const p = place(surface, q), g = rand(1.15, .78);
    const c = mix3([.86, .10, .30], [1, .48, .62], clamp(p.p[1] * .5 + .5));
    return { ...p, c: c.map(x => x * g), back: .32 };
  });
  while (words.length < 21000) {                     // 花瓣雨
    const a = rand(TAU), r = rand(2.3, 1.3), h = rand(.012, .006), w = Math.floor(rand(LOVE.length));
    words.push({ p: [Math.cos(a) * r, rand(2.4, -2.4), Math.sin(a) * r],
      u: [h * E.words[w].aspect, rand(h, -h), 0], v: [0, h, 0], w, c: [.75, .35, .48], back: 0 });
  }
  const shape = E.shape(words, 5);

  // 你按下「我願意」之後,所有的字會變成這兩個字
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 400; c.height = 200;
  g.font = '700 184px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('我們', 200, 104);
  const px = g.getImageData(0, 0, 400, 200).data, ink = [];
  for (let i = 0; i < 80000; i++) if (px[i * 4 + 3] > 120) ink.push([i % 400, i / 400 | 0]);
  const short = LOVE.map((_, i) => i).filter(i => E.words[i].aspect < 3.4);
  const us = E.shape(Array.from({ length: 21000 }, () => {
    const [x, y] = pick(ink), h = rand(.0075, .0045), w = pick(short);
    return { p: [(x + rand() - 200) / 235, .12 - (y + rand() - 100) / 235, rand(.09, -.09)],
      u: [h * E.words[w].aspect, 0, 0], v: [0, h, 0], w, back: 0,
      c: mix3([1, .35, .55], [1, .80, .62], x / 400) };
  }), 5);

  let yes = 0, next = 0;
  return {
    dur: Infinity, shape,
    enter() { yes = 0; E.water = 0; E.morph(shape, 3, 1); },
    yes() { yes = E.time; next = 0; E.flash = .7; E.morph(us, 3.2, 1.3); E.sound('chime'); },
    tick(t) {
      const beat = t * 1.15 % 1;                     // 撲通、撲通
      const thump = Math.exp(-beat * 9) + .6 * Math.exp(-Math.abs(beat - .26) * 14);
      E.beat = 1 + thump * (yes ? .012 : .045);
      const cam = yes ? E.orbit(Math.sin(t * .5) * .22, .03, 2.9) : E.orbit(Math.sin(t * .45) * .55, .08, 4.1, [0, -.05, 0]);
      E.cam = E.blend(E.cam, cam, t < 3 ? ease(0, 3, t) : .06);
      if (yes && E.time - yes > next && next < 40) {
        const w = Math.min(E.aspect, 1.3) * .8;
        E.burst(rand(w, -w), rand(.95, -.6), pick(['ball', 'heart', 'ring', 'willow']), rand(.8, .4)); next += next < 9 ? .45 : 1.6;
      }
    },
  };
});
