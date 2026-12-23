/* engine.js — WebGL2:22,000 個字、一台攝影機、一點光暈 */
'use strict';
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
const pick = a => a[Math.floor(Math.random() * a.length)];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

const COUNT = 22000;
const LOVE = ['I love you', '我愛你', '愛してる', '사랑해', "Je t'aime", 'Te amo', 'Ich liebe dich', 'Ti amo', 'Eu te amo',
  'Я тебя люблю', 'Seni seviyorum', 'Σ\u2019αγαπώ', 'أحبك', 'אני אוהב אותך', 'मैं तुमसे प्यार करता हूँ', 'আমি তোমাকে ভালোবাসি',
  'ฉันรักเธอ', 'Anh yêu em', 'Aku cinta kamu', 'Saya cintakan awak', 'Mahal kita', 'Ik hou van jou', 'Jag älskar dig', 'Jeg elsker dig',
  'Jeg elsker deg', 'Minä rakastan sinua', 'Ég elska þig', 'Kocham cię', 'Miluji tě', 'Ľúbim ťa', 'Szeretlek', 'Te iubesc',
  'Обичам те', 'Волим те', 'Volim te', 'Ljubim te', 'Я тебе кохаю', 'Es tevi mīlu', 'Aš tave myliu', 'Ma armastan sind',
  'Maite zaitut', "T'estimo", 'Quérote', 'Rwy\u2019n dy garu di', 'Táim i ngrá leat', 'Inħobbok', 'Të dua', 'Nakupenda',
  'Ngiyakuthanda', 'Ek het jou lief', 'Aloha au iā ʻoe', 'Mi amas vin', 'Te amo tantum', 'დამაკვირდი', 'Ես քեզ սիրում եմ', 'دوستت دارم',
  'میں تم سے پیار کرتا ہوں', 'நான் உன்னை காதலிக்கிறேன்', 'ខ្ញុំស្រលាញ់អ្នក', 'ຂ້ອຍຮັກເຈົ້າ', 'Би чамд хайртай', 'Мен сені сүйемін', 'Men seni sevaman', 'Mwen renmen ou'];
LOVE[LOVE.indexOf('დამაკვირდი')] = 'მიყვარხარ';
LOVE.splice(LOVE.indexOf('Te amo tantum'), 1);
const RAMP = ".':-=+*?xoX%#&8@";

function Engine(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const E = { gl, canvas, time: 0, aspect: 1, words: [], cols: 0, rows: 0, glitch: 0, beat: 1, fade: 1, drag: { yaw: 0, pitch: 0 }, water: 0, relief: .1 };

  /* ---------- 字型圖集 ---------- */
  const AT = 2048, atlas = document.createElement('canvas'); atlas.width = atlas.height = AT;
  const rects = new Float32Array(100 * 4);
  E.drawAtlas = () => {
    const c = atlas.getContext('2d'), S = 74; c.clearRect(0, 0, AT, AT); c.fillStyle = '#fff'; c.textBaseline = 'middle';
    let x = 4, y = 4; E.words.length = 0;
    const put = (txt, font, w0) => {
      c.font = font; const w = w0 || Math.ceil(c.measureText(txt).width) + 14;
      if (x + w > AT - 4) { x = 4; y += S + 4; }
      c.textAlign = 'center'; c.fillText(txt, x + w / 2, y + S / 2 + 2);
      const i = E.words.length; rects.set([x / AT, y / AT, w / AT, S / AT], i * 4);
      E.words.push({ txt, aspect: w / S }); x += w + 4;
    };
    LOVE.forEach(t => put(t, '600 52px "Cormorant Garamond",Georgia,"Times New Roman","Noto Serif TC","PingFang TC",serif'));
    [...RAMP].forEach(t => put(t, '700 76px Menlo,Consolas,"Roboto Mono",monospace', 46));
  };
  E.drawAtlas();

  const compile = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;precision highp int;\n' + s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); }
    return { p, u };
  };

  /* ---------- 文字 shader:A 形狀 → B 形狀 ---------- */
  const wordP = compile(`
    layout(location=0) in vec2 c; layout(location=1) in vec4 rnd;
    layout(location=2) in vec4 aP; layout(location=3) in vec3 aU; layout(location=4) in vec3 aV; layout(location=5) in vec4 aC;
    layout(location=6) in vec4 bP; layout(location=7) in vec3 bU; layout(location=8) in vec3 bV; layout(location=9) in vec4 bC;
    uniform mat4 vp; uniform vec3 eye; uniform vec4 rects[100]; uniform sampler2D scene;
    uniform float k,time,glitch,swirl,asp,beat,relief,paint; uniform int rampAt,rampN;
    out vec2 uv; out vec3 col; out float back;
    float h(float n){return fract(sin(n*91.7)*4375.85);}
    void cell(inout vec4 P,inout vec3 U,inout vec3 V,inout vec4 C){
      if(P.w>=0.) return;
      vec3 t=textureLod(scene,vec2(P.x/asp,P.y)*.5+.5,0.).rgb*paint; float l=clamp(max(t.r,max(t.g,t.b)),0.,1.);
      P.w=float(rampAt)+floor(pow(l,.75)*float(rampN)*.999); C=vec4(t,.26);
      P.z+=l*relief; if(l<.022){U*=0.;V*=0.;}
    }
    void main(){
      vec4 P=aP,Q=bP,C=aC,D=bC; vec3 U=aU,V=aV,X=bU,Y=bV; cell(P,U,V,C); cell(Q,X,Y,D);
      float m=clamp(k*1.7-rnd.x*.7,0.,1.); m=m*m*(3.-2.*m); float arc=sin(m*3.14159);
      vec3 p=mix(P.xyz,Q.xyz,m); vec3 u=mix(U,X,m),v=mix(V,Y,m); col=mix(C.rgb,D.rgb,m); back=mix(C.a,D.a,m);
      float an=rnd.y*6.283+time*.6+p.y*1.5;
      p+=arc*swirl*vec3(cos(an)*(.35+rnd.z),(rnd.w-.5)*1.1,sin(an)*(.35+rnd.z));
      if(swirl>0.){back*=1.-arc; col*=1.+arc*.7;}
      p*=beat; u*=beat; v*=beat;
      if(glitch>0.){ float row=floor(p.y*22.),tk=floor(time*14.); float g=step(1.-glitch*.8,h(row+tk*7.));
        p.x+=g*(h(row*3.+tk)-.5)*1.6*glitch; u*=1.+g*1.2*glitch; col=mix(col,col*vec3(1.2,.8,1.3),g*glitch); }
      p+=.004*vec3(sin(time*1.3+rnd.x*40.),cos(time*1.1+rnd.y*40.),0.)*step(0.,min(aP.w,bP.w));
      vec3 n=normalize(cross(u,v)+1e-9); vec3 vd=normalize(eye-p); float f=dot(n,vd);
      bool flat_=m>.5?bP.w<0.:aP.w<0.;
      if(!flat_){ vec3 L=normalize(vec3(.45,.85,.55)); if(f<0.)n=-n;
        float sh=.40+.62*max(dot(n,L),0.)+.22*pow(1.-abs(f),2.); col*=sh; }
      vec4 r=rects[int((m<.5?P.w:Q.w)+.5)]; vec2 q=c*.5+.5; if(f<0.&&!flat_)q.x=1.-q.x; q.y=1.-q.y;
      uv=r.xy+q*r.zw; gl_Position=vp*vec4(p+u*c.x+v*c.y,1.);
    }`, `
    in vec2 uv; in vec3 col; in float back; uniform sampler2D atlas; uniform float fade; out vec4 o;
    void main(){ float a=texture(atlas,uv).a; if(back<.12&&a<.3)discard; o=vec4(col*(back+a*1.15)*fade,1.); }`);

  /* ---------- 火花 shader:每顆火花的軌跡都是公式 ---------- */
  const sparkP = compile(`
    layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c;
    uniform mat4 vp; uniform float time,lag,px,mirror; out vec4 v;
    void main(){ float t=time-lag-a.w, q=t/b.w; gl_PointSize=0.; gl_Position=vec4(9.,9.,9.,1.); v=vec4(0.);
      if(t<0.||q>1.)return; float drag=1.6; vec3 p=a.xyz+b.xyz*(1.-exp(-drag*t))/drag; p.y-=.11*t*t*c.w;
      float al=pow(1.-q,1.3)*(1.-lag*3.2); al*=.25+.75*smoothstep(0.,.22,t+lag); if(q>.55)al*=.55+.45*sin(time*38.+a.w*999.+b.x*77.);
      if(mirror>-5.){ if(p.y<mirror)return; p.y=mirror-(p.y-mirror)*.72; p.x+=sin(p.y*70.+time*3.)*.018; al*=.33; }
      gl_Position=vp*vec4(p,1.); gl_PointSize=clamp(px*c.w*(1.-lag*2.)/gl_Position.w,1.5,px*.45); v=vec4(c.rgb,al); }`, `
    in vec4 v; uniform float fade; out vec4 o;
    void main(){ float d=length(gl_PointCoord-.5)*2.; float g=smoothstep(1.,0.,d); o=vec4((v.rgb*g+vec3(1.)*pow(g,5.)*.3)*v.a*fade,1.); }`);

  const quadVS = `layout(location=0) in vec2 c; out vec2 q; void main(){q=c*.5+.5;gl_Position=vec4(c,0.,1.);}`;
  const blurP = compile(quadVS, `in vec2 q; uniform sampler2D t; uniform vec2 d; uniform float cut; out vec4 o;
    void main(){ vec3 s=texture(t,q).rgb*.227; s+=(texture(t,q+d*1.38).rgb+texture(t,q-d*1.38).rgb)*.316; s+=(texture(t,q+d*3.23).rgb+texture(t,q-d*3.23).rgb)*.07; o=vec4(max(s-cut,0.),1.); }`);
  const postP = compile(quadVS, `in vec2 q; uniform sampler2D t,b1,b2; uniform float glitch,time,flash; out vec4 o;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
    void main(){ vec2 e=vec2(.006*glitch,0.); vec3 c=vec3(texture(t,q+e).r,texture(t,q).g,texture(t,q-e).b);
      c+=texture(b1,q).rgb*.62+texture(b2,q).rgb*.75; vec2 z=q-.5; c*=1.-dot(z,z)*.75;
      c+=(h(q+fract(time))-.5)*.025; c+=flash*vec3(1.,.85,.92); c=c/(1.+max(c-.75,0.)*.45); o=vec4(c+vec3(.012,.008,.02),1.); }`);

  /* ---------- 緩衝區 ---------- */
  const buf = (d, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, use); return b; };
  const quad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const seeds = buf(Float32Array.from({ length: COUNT * 4 }, Math.random));
  const wordVAO = gl.createVertexArray(), quadVAO = gl.createVertexArray(), sparkVAO = gl.createVertexArray();
  gl.bindVertexArray(quadVAO); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(wordVAO); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, seeds); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
  const bindShape = (s, base) => {
    gl.bindVertexArray(wordVAO); gl.bindBuffer(gl.ARRAY_BUFFER, s.buf);
    [[4, gl.FLOAT, 0], [3, gl.FLOAT, 16], [3, gl.FLOAT, 28], [4, gl.UNSIGNED_BYTE, 40]].forEach(([n, t, o], i) => {
      gl.enableVertexAttribArray(base + i); gl.vertexAttribPointer(base + i, n, t, t !== gl.FLOAT, 44, o); gl.vertexAttribDivisor(base + i, 1);
    });
  };
  /* 把 [{p,u,v,c,w,back}] 變成 GPU 看得懂的形狀;不夠 22,000 個就補星塵 */
  E.shape = (list, dust = 3) => {
    const d = new ArrayBuffer(COUNT * 44), f = new Float32Array(d), b = new Uint8Array(d);
    for (let i = 0; i < COUNT; i++) {
      let q = list[i];
      if (!q) {
        const r = dust * (1 + rand(1.6)), a = rand(TAU), z = rand(1, -1), s = Math.sqrt(1 - z * z), h = dust ? rand(.014, .005) : 0, w = Math.floor(rand(LOVE.length));
        q = { p: [r * s * Math.cos(a), r * z, r * s * Math.sin(a)], u: [h * E.words[w].aspect, 0, 0], v: [0, h, 0], c: pick([[.5, .35, .6], [.7, .4, .55], [.35, .45, .7]]), w, back: 0 };
      }
      f.set([...q.p, q.w, ...q.u, ...q.v], i * 11);
      for (let j = 0; j < 3; j++) b[i * 44 + 40 + j] = clamp(q.c[j]) * 255;
      b[i * 44 + 43] = clamp(q.back) * 255;
    }
    return { buf: buf(d), del() { gl.deleteBuffer(this.buf); } };
  };
  let A, B, mk = 1, m0 = 0, mdur = 1, swirl = 0;
  E.morph = (to, dur = 1, sw = 0) => { if (!to || to === B) return; A = B || to; B = to; bindShape(A, 2); bindShape(B, 6); m0 = E.time; mdur = dur; swirl = sw; };
  E.jump = to => { A = B = to; bindShape(A, 2); bindShape(B, 6); m0 = -99; };

  /* ---------- 火花 ---------- */
  const SN = 6000, sd = new Float32Array(SN * 12).fill(-99), sbuf = buf(sd, gl.DYNAMIC_DRAW); let si = 0;
  gl.bindVertexArray(sparkVAO); gl.bindBuffer(gl.ARRAY_BUFFER, sbuf);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); }
  E.spark = (p, v, life, c, size = 1, delay = 0) => { sd.set([p[0], p[1], p[2], E.time + delay, v[0], v[1], v[2], life, c[0], c[1], c[2], size], si * 12); si = (si + 1) % SN; E.dirty = true; };
  E.clearSparks = () => { sd.fill(-99); E.dirty = true; };

  /* ---------- 貼圖與畫布 ---------- */
  const tex = (min, mag) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const atlasT = tex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  E.uploadAtlas = () => { gl.bindTexture(gl.TEXTURE_2D, atlasT); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas); gl.generateMipmap(gl.TEXTURE_2D); };
  E.uploadAtlas();
  const sceneT = tex(gl.LINEAR, gl.LINEAR), sc = document.createElement('canvas');
  E.ctx = sc.getContext('2d', { willReadFrequently: true }); E.painter = null; E.paint = 1;
  const targets = [0, 1, 2, 3, 4].map(() => ({ t: tex(gl.LINEAR, gl.LINEAR), f: gl.createFramebuffer(), w: 1, h: 1 })), depth = gl.createRenderbuffer();
  let scale = 1, cw = 0, ch = 0;
  E.resize = (w, h) => {
    if (w) { cw = w; ch = h; } if (!cw || !ch) return;
    const dpr = Math.min(devicePixelRatio || 1, 2.5) * scale, W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    canvas.width = W; canvas.height = H; const old = E.aspect; E.aspect = cw / ch;
    targets.forEach((t, i) => { const d = [1, 4, 4, 10, 10][i]; t.w = Math.max(1, Math.round(W / d)); t.h = Math.max(1, Math.round(H / d));
      gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, t.w, t.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0);
      if (!i) { gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); } });
    if (!E.grid || Math.abs(old - E.aspect) > .001) {
      const cells = 18500; E.cols = Math.round(Math.sqrt(cells * E.aspect / .62)); E.rows = Math.floor(cells / E.cols);
      sc.width = E.cols * 2; sc.height = E.rows * 2; const list = [], x = E.aspect / E.cols, y = 1 / E.rows;
      for (let r = 0; r < E.rows; r++) for (let c = 0; c < E.cols; c++) list.push({ p: [(c * 2 + 1) * x - E.aspect, 1 - (r * 2 + 1) * y, 0], u: [x, 0, 0], v: [0, y, 0], c: [0, 0, 0], w: -1, back: .4 });
      const g = E.shape(list, 0), prev = E.grid; E.grid = g;
      if (prev) { if (A === prev) { A = g; bindShape(A, 2); } if (B === prev) { B = g; bindShape(B, 6); } prev.del(); }
    }
  };
  E.degrade = () => { if (scale > .5) { scale *= .8; E.resize(); } };

  /* ---------- 攝影機 ---------- */
  const FOV = 40 * Math.PI / 180, FL = 1 / Math.tan(FOV / 2);
  E.flat = { eye: [0, 0, FL], at: [0, 0, 0], up: [0, 1, 0] };
  E.cam = E.flat;
  E.orbit = (yaw, pitch, d, at = [0, 0, 0]) => { d *= Math.max(1, .8 / E.aspect); return { eye: add(at, [Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d]), at, up: [0, 1, 0] }; };
  E.blend = (a, b, k) => ({ eye: mix3(a.eye, b.eye, k), at: mix3(a.at, b.at, k), up: norm(mix3(a.up, b.up, k)) });
  let basis;
  const view = () => {
    const c = E.cam, o = sub(c.eye, c.at), d = len(o); let z = norm(o), x = norm(cross(c.up, z)), y = cross(z, x);
    const { yaw, pitch } = E.drag; z = norm(add(add(z, x, Math.sin(yaw)), y, Math.sin(pitch))); if (Math.cos(yaw) < 0) z = norm(add(z, o, -2 * dot(z, norm(o)) / d));
    x = norm(cross(y, z)); y = cross(z, x); const e = add(c.at, z, d); basis = { x, y, z, e, d };
    const n = .02, f = 60, q = (f + n) / (n - f), r = 2 * f * n / (n - f), sx = FL / E.aspect;
    const T = [-dot(x, e), -dot(y, e), -dot(z, e)];
    return new Float32Array([x[0] * sx, y[0] * FL, z[0] * q, -z[0], x[1] * sx, y[1] * FL, z[1] * q, -z[1], x[2] * sx, y[2] * FL, z[2] * q, -z[2], T[0] * sx, T[1] * FL, T[2] * q + r, -T[2]]);
  };
  /* 螢幕座標(-1..1)→ 世界座標 */
  E.pickPoint = (nx, ny) => { const b = basis, s = b.d / FL; return add(add(E.cam.at, b.x, nx * s * E.aspect), b.y, ny * s); };
  E.flash = 0; let odd = false;

  E.render = dt => {
    const vp = view(), T = targets; mk = clamp((E.time - m0) / mdur); E.mk = mk;
    if (E.painter && (A === E.grid || B === E.grid) && (odd = !odd)) {
      const c = E.ctx, s = sc.height / 1000; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, sc.width, sc.height);
      c.setTransform(s * sc.width / sc.height / E.aspect, 0, 0, s, sc.width / 2, 0); c.lineCap = c.lineJoin = 'round'; E.painter(c);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sceneT); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sc); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, T[0].f); gl.viewport(0, 0, T[0].w, T[0].h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let { p, u } = wordP; gl.useProgram(p); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sceneT);
    gl.uniform1i(u.atlas, 0); gl.uniform1i(u.scene, 1); gl.uniform4fv(u.rects, rects); gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform3fv(u.eye, basis.e);
    gl.uniform1i(u.rampAt, LOVE.length); gl.uniform1i(u.rampN, RAMP.length);
    for (const [k, v] of Object.entries({ k: mk, time: E.time, glitch: E.glitch, swirl: mk < 1 ? swirl : 0, asp: E.aspect, beat: E.beat, relief: E.relief, paint: E.paint, fade: E.fade })) gl.uniform1f(u[k], v);
    gl.bindVertexArray(wordVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, COUNT);

    if (E.dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, sbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sd); E.dirty = false; }
    ({ p, u } = sparkP); gl.useProgram(p); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(sparkVAO);
    gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform1f(u.time, E.time); gl.uniform1f(u.px, T[0].h * .05); gl.uniform1f(u.fade, E.fade);
    for (const mir of E.water ? [-9, E.water] : [-9]) { gl.uniform1f(u.mirror, mir); for (let l = 0; l < (mir > -5 ? 2 : 7); l++) { gl.uniform1f(u.lag, l * .03); gl.drawArrays(gl.POINTS, 0, SN); } }
    gl.disable(gl.BLEND); gl.depthMask(true);

    ({ p, u } = blurP); gl.useProgram(p); gl.bindVertexArray(quadVAO); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.t, 0);
    const pass = (s, d, x, y, cut) => { gl.bindFramebuffer(gl.FRAMEBUFFER, T[d].f); gl.viewport(0, 0, T[d].w, T[d].h); gl.bindTexture(gl.TEXTURE_2D, T[s].t); gl.uniform2f(u.d, x / T[d].w, y / T[d].h); gl.uniform1f(u.cut, cut); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    pass(0, 1, .4, 0, .12); pass(1, 2, 1, 0, 0); pass(2, 1, 0, 1, 0); pass(1, 3, .5, 0, 0); pass(3, 4, 1.4, 0, 0); pass(4, 3, 0, 1.4, 0);
    ({ p, u } = postP); gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    [0, 1, 3].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, T[t].t); });
    gl.uniform1i(u.t, 0); gl.uniform1i(u.b1, 1); gl.uniform1i(u.b2, 2); gl.uniform1f(u.glitch, E.glitch); gl.uniform1f(u.time, E.time % 10); gl.uniform1f(u.flash, E.flash);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); E.flash *= Math.exp(-dt * 6);
  };
  return E;
}

/* 把字一行一行「寫」在任何曲面上。surface(s,t) → [x,y,z],s、t ∈ 0..1 */
function writeOn(surface, h, words) {
  const out = [], e = .002; let t = 0;
  while (t < 1) {
    const T = Math.min(t, 1 - e), dt = h / Math.max(.05, len(sub(surface(.5, T + e), surface(.5, T))) / e), mid = t + dt / 2;
    if (mid >= 1) break;
    let L = 0, prev = surface(0, mid); for (let i = 1; i <= 12; i++) { const q = surface(i / 12, mid); L += len(sub(q, prev)); prev = q; }
    const row = []; let w = 0; while (w < L || !row.length) { const i = Math.floor(Math.random() * LOVE.length); row.push(i); w += h * words[i].aspect; }
    if (row.length > 1 && w - L > h * words[row[row.length - 1]].aspect / 2) w -= h * words[row.pop()].aspect;
    let s = 0; for (const i of row) { const ds = h * words[i].aspect / w; out.push({ s: s + ds / 2, t: mid, ds, dt, w: i }); s += ds; }
    t += dt;
  }
  return out;
}
/* 某個字在曲面上的位置與方向 */
function place(surface, q) {
  const e = .004, a = clamp(q.s, e, 1 - e), b = clamp(q.t, e, 1 - e), d = 1 / (2 * e);
  const S = sub(surface(a + e, b), surface(a - e, b)), T = sub(surface(a, b + e), surface(a, b - e));
  return { p: surface(q.s, q.t), u: S.map(x => x * d * q.ds / 2), v: T.map(x => x * d * q.dt / 2), w: q.w };
}
