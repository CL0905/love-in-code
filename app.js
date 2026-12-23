/* app.js — 播放、打字、音樂、告白 */
'use strict';
const $ = s => document.querySelector(s);

/* ===== 想改內容,改這裡;或是用 make.html 產生專屬連結 ===== */
const CONFIG = {
  to: '', from: '',
  say: '我喜歡你。',
  ask: '你願意和我在一起嗎?',
  yes: '那從今天開始,就是我們了。',
};
for (const [k, v] of new URLSearchParams(location.hash.slice(1))) if (k in CONFIG && v) CONFIG[k] = v.slice(0, 60);

const N = LOVE.length;
const CAPTIONS = {
  rose: [[.8, '有一句話,我一直不知道怎麼開口。'], [5, `怕一種語言不夠,所以我用了 ${N} 種。`], [9.6, '寫了兩萬多次,寫成一朵花。'], [14.4, '靠近一點看,每個字都是同一句。'], [20, '這朵花,是給你的。']],
  cat: [[1, '然後我畫了一隻貓。'], [6.8, '牠比我勇敢。'], [10.2, '想你的時候,牠會直接叫出來。'], [13.2, '牠說:別寫了,去找人吧。']],
  bridge: [[1, '所以我出門了。'], [5, '橋很長,不過你在另一頭。'], [10.4, '走到這裡,就不想再往回走了。']],
  fireworks: [[1, '煙火只有幾秒鐘。'], [6, '我更想要的,是散場以後,'], [10.4, '還能跟你一起慢慢走回家。']],
  mobius: [[1.5, '這是莫比烏斯環。'], [5, '它只有一個面,沒有盡頭。'], [9.5, '不管從哪裡開始走,'], [14, '走著走著,都會回到你身邊。']],
  heart: [],
};
const NAMES = ['rose', 'cat', 'bridge', 'fireworks', 'mobius', 'heart'];
const SOURCE = NAMES.map((n, i) => { const l = SCENES[i].toString().split('\n'); return (n === 'bridge' ? paintNight + '\n\n' : '') + l.join('\n') + '\n' + n + '(engine);'; });

/* ---------- 程式碼編輯器 ---------- */
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const RE = /(\/\/.*$|\/\*.*?\*\/)|('(?:\\.|[^'\\])*'?|`[^`]*`?)|\b(const|let|function|return|for|of|if|else|while|continue|new|await|true|false|null|import|from)\b|\b(\d*\.?\d+)\b|([A-Za-z_$][\w$]*)(?=\()/g;
const paintLine = s => { let o = '', i = 0; for (const m of s.matchAll(RE)) { o += esc(s.slice(i, m.index)); o += `<span class="${m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : m[4] ? 'n' : 'f'}">${esc(m[0])}</span>`; i = m.index + m[0].length; } return o + esc(s.slice(i)); };
const codeEl = $('#code');
const typer = {
  open(src) { this.lines = src.split('\n'); this.src = src; this.row = -1; this.col = 0; this.at = 0; codeEl.textContent = ''; this.line(); },
  line() { if (this.el) { this.el.classList.remove('cur'); } this.row++; this.col = 0; const d = document.createElement('div'); d.className = 'ln cur'; d.dataset.n = this.row + 1; d.innerHTML = '<code></code>'; codeEl.append(d); while (codeEl.children.length > 46) codeEl.firstChild.remove(); this.el = d; $('#pos').textContent = 'Ln ' + (this.row + 1); },
  to(n) { n = Math.min(this.src.length, Math.floor(n)); let k = n - this.at; if (k <= 0) return; this.at = n;
    while (k > 0) { const L = this.lines[this.row], left = L.length - this.col; if (k <= left) { this.col += k; k = 0; } else { this.el.firstChild.innerHTML = paintLine(L); k -= left + 1; this.line(); } }
    this.el.firstChild.innerHTML = paintLine(this.lines[this.row].slice(0, this.col)); },
};

/* ---------- 音樂:全部即時合成 ---------- */
const audio = {
  on: true, ctx: null,
  start() {
    const AC = window.AudioContext || window.webkitAudioContext; if (this.ctx || !AC) return;
    const c = this.ctx = new AC(); c.resume(); this.out = c.createGain(); this.out.gain.value = this.on ? .85 : 0;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    const ir = c.createBuffer(2, c.sampleRate * 3, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = rand(1, -1) * (1 - i / d.length) ** 3; }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const g = c.createGain(); g.gain.value = .32; this.rev.connect(g).connect(this.out);
    this.beat = 0; this.next = c.currentTime + .3; setInterval(() => this.plan(), 120);
  },
  note(m, at, vol, dur = 2.4) {
    const c = this.ctx, f = 440 * 2 ** ((m - 69) / 12), g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .008); g.gain.exponentialRampToValueAtTime(.0004, at + dur);
    for (const [k, v] of [[1, 1], [2, .28], [3, .09], [4.01, .04]]) { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = f * k; a.gain.value = v; o.connect(a).connect(g); o.start(at); o.stop(at + dur); }
    g.connect(this.out); g.connect(this.rev);
  },
  plan() {
    const c = this.ctx; if (document.hidden || c.state !== 'running') { this.next = Math.max(this.next, c.currentTime + .1); return; }
    const CH = [[41, 57, 60, 64, 67], [43, 59, 62, 64, 67], [40, 55, 59, 62, 67], [45, 57, 60, 64, 71], [38, 57, 60, 65, 69], [43, 55, 59, 65, 69], [48, 55, 60, 64, 71], [48, 55, 60, 64, 67]];
    const MEL = { 0: 76, 3: 79, 6: 84, 8: 83, 11: 79, 16: 79, 19: 76, 22: 74, 24: 76, 32: 77, 35: 76, 38: 74, 40: 74, 43: 79, 46: 77, 48: 76, 54: 72 };
    while (this.next < c.currentTime + .6) {
      const b = this.beat, i = b % 8, ch = CH[(b >> 3) % 8], T = this.next + rand(.012);
      if (!i) this.note(ch[0], T, .15, 4);
      this.note(ch[[1, 2, 3, 4, 3, 2, 3, 4][i]] + (b % 128 > 95 ? 12 : 0), T, .045 + (i ? 0 : .02));
      const m = MEL[b % 64]; if (b >= 32 && m) this.note(m, T, .085, 3);
      this.beat++; this.next += .33;
    }
  },
  fx(kind) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, g = c.createGain(); g.connect(this.out); g.connect(this.rev);
    if (kind === 'chime') return [72, 76, 79, 84, 88].forEach((m, i) => this.note(m, t + i * .09, .07, 3));
    if (kind === 'boom') {
      if (t - (this.lb || 0) < .12) return; this.lb = t; const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 1.2, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) { const q = i / d.length; d[i] = rand(1, -1) * ((1 - q) ** 7 + (Math.random() < .004 ? .5 * (1 - q) : 0)); }
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(260, t + .7); g.gain.value = .22; n.buffer = b; n.connect(f).connect(g); n.start(); return;
    }
    const o = c.createOscillator(); o.connect(g); g.gain.setValueAtTime(0, t);
    if (kind === 'rise') { o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(1300, t + .7); g.gain.linearRampToValueAtTime(.008, t + .2); g.gain.linearRampToValueAtTime(0, t + .75); o.start(); o.stop(t + .8); }
    if (kind === 'meow') { o.type = 'triangle'; o.frequency.setValueAtTime(620, t); o.frequency.linearRampToValueAtTime(980, t + .16); o.frequency.exponentialRampToValueAtTime(560, t + .55); g.gain.linearRampToValueAtTime(.09, t + .07); g.gain.linearRampToValueAtTime(.06, t + .3); g.gain.linearRampToValueAtTime(0, t + .58); o.start(); o.stop(t + .6); }
  },
};
$('#sound').onclick = e => { audio.on = !audio.on; e.currentTarget.setAttribute('aria-pressed', audio.on); if (audio.ctx) audio.out.gain.setTargetAtTime(audio.on ? .85 : 0, audio.ctx.currentTime, .1); };

/* ---------- 開場 ---------- */
const INTRO = `// ${CONFIG.to ? CONFIG.to + ',' : ''}這段程式是寫給你的

import { 花, 貓, 橋, 煙火 } from '心裡'

const you = '${CONFIG.to || '正在看的你'}'
const me  = '${CONFIG.from || '寫這段程式的人'}'

function 想說的話() {
  // 用講的會緊張
  // 所以先寫成程式
}

while (you.在看) {
  想說的話()
}

// 準備好了,就按下面`;
let intro = 0, introT = 0;

/* ---------- 播放 ---------- */
let E, scenes = [], cur = -1, T = 0, raf = 0, prev = 0, playing = false, capI = -1, typed = 0, answered = false;
const tabs = $('#tabs');
NAMES.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n + '.js'; b.onclick = () => playing ? go(i) : 0; tabs.append(b); });

const caption = s => { const c = $('#caption'); c.classList.remove('on'); clearTimeout(caption.t); if (s) caption.t = setTimeout(() => { c.textContent = s; c.classList.add('on'); }, 380); };
function go(i) {
  cur = i; T = 0; capI = -1; caption(''); letter.stop(); E.glitch = 0; E.beat = 1; E.drag.yaw = E.drag.pitch = 0;
  [...tabs.children].forEach((b, j) => { b.classList.toggle('on', j === i); if (j === i) tabs.scrollTo({ left: b.offsetLeft - 60, behavior: 'smooth' }); });
  typer.open(SOURCE[i]); $('#hud').classList.toggle('on', !i); scenes[i].enter(); $('#state').textContent = '執行中 ' + NAMES[i] + '()';
  if (NAMES[i] === 'heart') letter.start();
}
const letter = {
  stop() { this.q = []; const l = $('#letter'); l.classList.remove('on'); l.textContent = ''; answered = false; },
  start() {
    const total = SOURCE.reduce((n, s) => n + s.split('\n').length, 0);
    this.q = [[3.2, () => caption(CONFIG.to ? CONFIG.to + '。' : '其實,')], [6, () => caption(`這 ${total} 行程式,只算出一個答案。`)], [10.2, () => caption(CONFIG.say)], [14.2, () => this.ask()]];
  },
  tick(t) { while (this.q && this.q.length && t > this.q[0][0]) this.q.shift()[1](); },
  buttons(list) { const l = $('#letter'), d = document.createElement('div'); d.className = 'ask'; l.textContent = ''; for (const [c, s, f] of list) { const b = document.createElement('button'); b.type = 'button'; b.className = c; b.textContent = s; b.onclick = f; d.append(b); } l.append(d); l.classList.add('on'); },
  ask() {
    caption(CONFIG.ask);
    this.buttons([['yes', '我願意', () => {
      if (answered) return; answered = true; scenes[5].yes(); $('#letter').classList.remove('on'); caption(CONFIG.yes); $('#state').textContent = '執行成功';
      typer.open(SOURCE[5]); typer.lines = ["> heart(engine)", "'我願意'", '', '// 程式執行完畢,沒有錯誤', '// 接下來的,我們一起寫']; typer.src = typer.lines.join('\n'); codeEl.textContent = ''; typer.row = -1; typer.line(); typer.at = 0; typed = T;
      setTimeout(() => { if (answered) { this.buttons([['again', '從頭再看一次', () => go(0)]]); if (CONFIG.from) caption(CONFIG.yes + ' ——' + CONFIG.from); } }, 9000);
    }], ['later', '讓我想想', () => { caption('好,慢慢想。這朵花會一直開著。'); this.buttons([['yes', '我想好了', () => this.ask()], ['again', '再看一次', () => go(0)]]); }]]);
  },
};

let slow = 0, frames = 0;
function frame(ms) {
  raf = requestAnimationFrame(frame); const raw = (ms - prev) / 1000; prev = ms; const dt = clamp(raw, 0, .05);
  if (!playing) { if (typer.at < INTRO.length) { introT += dt; typer.to(introT * 26); if (typer.at > INTRO.length * .55) $('#run').classList.add('on'); } else $('#run').classList.add('on'); return; }
  step(dt);
  frames++; slow += raw > .03 && raw < .3 ? 1 : 0; if (frames === 60) { if (slow > 32) E.degrade(); frames = slow = 0; }
}
function step(dt) {
  T += dt; E.time += dt; const s = scenes[cur];
  if (!dragging) { E.drag.yaw *= Math.exp(-dt * 1.4); E.drag.pitch *= Math.exp(-dt * 1.4); }
  s.tick(T); E.pump(); E.render(dt);
  const d = s.dur === Infinity ? 14 : s.dur - 1.5, src = typer.src.length;
  typer.to(answered ? (T - typed) * 14 : src * clamp(T / d));
  $('#bar').style.transform = `scaleX(${clamp(T / (s.dur === Infinity ? 14 : s.dur))})`;
  const cs = CAPTIONS[NAMES[cur]]; if (cs[capI + 1] && T > cs[capI + 1][0]) caption(cs[++capI][1]);
  if (!cur) { const k = ease(.5, 9, T); $('#count').textContent = Math.round(COUNT * k).toLocaleString(); $('#langs').textContent = Math.round(N * ease(.5, 6, T)); }
  letter.tick(T); if (T >= s.dur) go(cur + 1);
}

/* ---------- 手指:拖曳轉動、點一下放火花 ---------- */
let dragging = false, px = 0, py = 0, moved = 0; const stage = $('#stage');
stage.addEventListener('pointerdown', e => { if (e.target.closest('button') || !playing) return; dragging = true; moved = 0; px = e.clientX; py = e.clientY; stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; moved += Math.abs(dx) + Math.abs(dy); const flat = cur > 0 && cur < 4, m = flat ? .3 : 1.3; E.drag.yaw = clamp(E.drag.yaw - dx * .006, -m, m); E.drag.pitch = clamp(E.drag.pitch + dy * .005, -m * .6, m * .6); });
const release = e => { if (!dragging) return; dragging = false; if (moved > 10 || e.type === 'pointercancel') return;
  const r = stage.getBoundingClientRect(), p = E.pickPoint((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
  const d = len(sub(E.cam.eye, E.cam.at)) / 2.75;
  if (cur === 3) E.burst(p[0], p[1], pick(['ball', 'heart', 'ring']), .6);
  else { if (scenes[cur].tap) scenes[cur].tap(); for (let i = 0; i < 40; i++) { const a = rand(TAU), v = rand(.7, .1) * d; E.spark(p, [Math.cos(a) * v, Math.sin(a) * v, rand(.2, -.2) * d], rand(1.3, .5), pick([[1, .5, .7], [1, .8, .5], [.7, .6, 1]]), .5 * d); } } };
stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
document.addEventListener('visibilitychange', () => { if (audio.ctx) document.hidden ? audio.ctx.suspend() : audio.ctx.resume(); });

function build() {
  E = Engine($('#gl')); if (!E) return false;
  E.sound = k => audio.fx(k); const r = stage.getBoundingClientRect(); E.resize(r.width, r.height);
  scenes = SCENES.map(f => f(E)); E.jump(E.shape([], 3)); return true;
}
typer.open(INTRO); $('#pos').textContent = 'UTF-8';
try { if (!build()) throw Error('no webgl2'); } catch (err) { console.error(err); E = null; }
new ResizeObserver(() => { const r = stage.getBoundingClientRect(); if (E && r.width && r.height) { E.resize(r.width, r.height); } }).observe(stage);
$('#gl').addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 300); });
$('#run').onclick = () => {
  if (playing) return; if (!E) { $('#state').textContent = '這個瀏覽器不支援 WebGL2,請改用 Safari 或 Chrome 開啟'; return; }
  audio.start(); document.body.classList.remove('intro'); playing = true; go(0);
};
raf = requestAnimationFrame(t => { prev = t; frame(t); });
