// 3D Christmas Santa for MITS Map. Needs `three`. To remove: delete this file and its <script> tag.
const CSS = `:host{all:initial}
.clip{position:fixed;right:0;bottom:var(--b,88px);z-index:40;overflow:hidden;pointer-events:none;padding:4px 8px 0 24px}
.box{width:min(270px,60vw,40vh);min-width:150px;transform:translateX(115%);transition:width .9s}
.in .box{transform:none;transition:transform 2.2s cubic-bezier(.2,.8,.3,1),width .9s}
.compact .box{width:108px;min-width:0}
canvas{display:block;width:100%!important;height:auto!important;aspect-ratio:6/7}
.bar{display:flex;justify-content:flex-end;gap:6px}
button{pointer-events:auto;width:32px;height:32px;border-radius:50%;border:2px solid #f6c453;background:#146b3a;color:#fff;font:700 17px/1 system-ui;cursor:pointer}
button:focus-visible{outline:3px solid #fff}
i{position:absolute;top:-12px;color:#fff;font-style:normal;text-shadow:0 0 6px #9cf;animation:fall 3s linear infinite}
i:nth-of-type(3n){color:#ffd76a}@keyframes fall{to{transform:translate(-20px,380px) rotate(200deg)}}
.compact i{display:none}`;

const KEY = 'mits-santa';
const store = {
  get() { try { return sessionStorage.getItem(KEY); } catch { return null; } },
  set(v) { try { sessionStorage.setItem(KEY, v); } catch {} },
};

function buildSanta(T) {
  const scene = new T.Scene();
  const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const red = mat(0xc8141e), white = mat(0xfafcff, { roughness: 0.9 }), skin = mat(0xf5b896),
    black = mat(0x17171d, { roughness: 0.3 }), green = mat(0x146b3a), pink = mat(0xee8472),
    gold = mat(0xf6c453, { metalness: 0.5, roughness: 0.3, emissive: 0x5a3b00 });
  const ball = new T.SphereGeometry(1, 28, 20);
  const add = (p, g, m, pos = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => {
    const o = new T.Mesh(g, m);
    o.position.set(...pos); o.scale.set(...s); o.rotation.set(...r); p.add(o);
    return o;
  };
  const group = (p, pos = [0, 0, 0]) => { const g = new T.Group(); g.position.set(...pos); p.add(g); return g; };
  const ring = (R, r, arc) => new T.TorusGeometry(R, r, 14, 40, arc);
  const flat = [Math.PI / 2, 0, 0];

  const santa = group(scene);
  add(santa, ball, red, [0, 1.6, 0], [0.92, 0.9, 0.78]);
  add(santa, ring(0.86, 0.11), black, [0, 1.45, 0], [1.05, 0.9, 1], flat);
  add(santa, new T.BoxGeometry(0.36, 0.3, 0.1), gold, [0, 1.45, 0.82]);
  add(santa, new T.BoxGeometry(0.17, 0.13, 0.12), black, [0, 1.45, 0.83]);
  add(santa, ring(0.64, 0.13), white, [0, 0.98, 0], [1, 0.88, 1], flat);

  const head = group(santa, [0, 2.8, 0.05]);
  add(head, ball, skin, [0, 0, 0], [0.64, 0.62, 0.6]);
  const open = group(head), happy = group(head);
  for (const x of [-0.22, 0.22]) {
    add(open, ball, black, [x, 0.08, 0.56], [0.08, 0.1, 0.06]);
    add(open, ball, white, [x + 0.03, 0.12, 0.62], [0.025, 0.025, 0.02]);
    add(happy, ring(0.1, 0.028, Math.PI), black, [x, 0.06, 0.59]);
    add(head, ball, pink, [x * 1.7, -0.1, 0.47], [0.11, 0.09, 0.08]);
    add(head, ball, white, [x * 0.8, -0.24, 0.6], [0.24, 0.11, 0.12], [0, 0, x]);
  }
  add(head, ball, pink, [0, -0.11, 0.66], [0.13, 0.12, 0.11]);
  [[-0.5, -0.22, 0.24, 0.22], [0.5, -0.22, 0.24, 0.22], [-0.34, -0.44, 0.38, 0.27], [0.34, -0.44, 0.38, 0.27],
    [0, -0.55, 0.4, 0.33], [0, -0.78, 0.36, 0.22]].forEach(([x, y, z, s]) => add(head, ball, white, [x, y, z], [s, s, s]));
  add(head, new T.ConeGeometry(0.6, 0.95, 32), red, [0.1, 0.8, -0.05], [1, 1, 1], [0, 0, -0.28]);
  add(head, ring(0.57, 0.13), white, [0, 0.4, 0], [1, 1, 1], [Math.PI / 2 - 0.1, 0, 0]);
  add(head, ball, white, [0.34, 1.26, -0.05], [0.18, 0.18, 0.18]);

  const limb = new T.CapsuleGeometry(0.2, 0.7, 8, 16);
  const arm = (x) => {
    const g = group(santa, [x, 2.05, 0]);
    add(g, limb, red, [0, -0.45, 0]);
    add(g, ring(0.2, 0.08), white, [0, -0.85, 0], [1, 1, 1], flat);
    add(g, ball, green, [0, -1.05, 0], [0.21, 0.23, 0.2]);
    return g;
  };
  const leg = (x) => {
    const g = group(santa, [x, 1.05, 0]);
    add(g, limb, red, [0, -0.35, 0], [1.1, 0.8, 1.1]);
    add(g, ring(0.21, 0.08), white, [0, -0.7, 0], [1, 1, 1], flat);
    add(g, ball, black, [0, -0.87, 0.14], [0.29, 0.19, 0.42]);
    return g;
  };
  const parts = { santa, open, happy, al: arm(-0.78), ar: arm(0.78), ll: leg(-0.36), lr: leg(0.36) };

  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#146b3a'; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = '#fff6d6'; x.textAlign = 'center'; x.shadowColor = '#ffc83d'; x.shadowBlur = 24;
  x.font = '800 210px Fraunces, Georgia, serif'; x.fillText('MERRY', 512, 225, 960);
  x.font = '800 140px Fraunces, Georgia, serif'; x.fillText('CHRISTMAS! 🎄', 512, 415, 960);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;

  const board = group(santa, [0, 1.35, 1.2]);
  add(board, new T.BoxGeometry(2.9, 1.5, 0.12), gold);
  add(board, new T.PlaneGeometry(2.72, 1.34), new T.MeshBasicMaterial({ map: tex }), [0, 0, 0.065]);
  const lights = [0xffd54a, 0xff4d4d, 0x4ade80, 0x60c8ff].map((k) => mat(k, { emissive: k }));
  for (let n = 0; n < 11; n++) for (const y of [-0.73, 0.73]) add(board, ball, lights[n % 4], [-1.35 + n * 0.27, y, 0.11], [0.055, 0.055, 0.055]);
  for (const s of [-1, 1]) {
    add(board, ball, green, [s * 1.45, 0, 0.1], [0.2, 0.2, 0.2]);
    add(board, ball, red, [s * 1.3, -0.95, 0], [0.17, 0.17, 0.17]);
    add(board, new T.OctahedronGeometry(0.16), gold, [s * 1.45, 0.82, 0.05]);
  }

  scene.add(new T.HemisphereLight(0xffffff, 0x445577, 2));
  const sun = new T.DirectionalLight(0xfff1dc, 2.2); sun.position.set(-3, 5, 6); scene.add(sun);
  const rim = new T.DirectionalLight(0x99bbff, 1.5); rim.position.set(4, 3, -4); scene.add(rim);
  return { scene, board, lights, ...parts };
}

// arm spread, lifted leg, body tilt, hop height, board size
const POSES = {
  walk: [0.5, 0.5, 0, 0, 0, 0], ballet: [2.6, 2.6, 0.9, 0, 0.3, 0], spin: [2.6, 2.6, 0.9, 0, 0.3, 0],
  pose: [2.7, 1.5, 1.3, 0.2, 0.1, 0], reach: [-0.3, -0.3, 0, 0, 0, 0], hold: [1.15, 1.15, 0, 0, 0, 1],
};

async function mount() {
  if (store.get() === 'closed') return;
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  let T, renderer;
  try {
    T = await import('three');
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    await document.fonts?.load('800 100px Fraunces').catch(() => {});
  } catch (e) { console.warn('Santa skipped:', e); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const flakes = Array.from({ length: 16 }, (_, n) => `<i style="left:${(n * 37) % 95}%;font-size:${8 + (n % 4) * 3}px;animation-delay:-${(n % 8) * 0.4}s">${n % 3 ? '❄' : '✦'}</i>`).join('');
  root.innerHTML = `<style>${CSS}</style><div class="clip">${flakes}<div class="box"><div class="bar"><button class="re" aria-label="Replay Santa">↻</button><button class="x" aria-label="Close Santa">×</button></div></div></div>`;
  const clip = root.querySelector('.clip');
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Santa dancing, then holding a MERRY CHRISTMAS! 🎄 sign');
  root.querySelector('.box').append(canvas);
  document.body.append(host);

  const s = buildSanta(T);
  const camera = new T.PerspectiveCamera(30, 6 / 7, 0.1, 50);
  camera.position.set(0, 2.7, 10); camera.lookAt(0, 2.15, 0);

  let phase = 'walk', since = 0, raf = 0, last = 0, speed = 0, size = 0, timers = [];
  const cur = [...POSES.walk];
  const draw = (now) => {
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05); last = now;
    const t = (now - since) / 1000, goal = POSES[phase], k = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < 5; i++) cur[i] += (goal[i] - cur[i]) * k;
    speed += ((goal[5] - size) * 170 - speed * 13) * dt; size += speed * dt; // springy board pop
    const step = phase === 'walk' && t < 2.2 ? Math.sin(t * 11) : 0;
    s.al.rotation.z = -cur[0]; s.ar.rotation.z = cur[1];
    s.lr.rotation.set(-step * 0.5, 0, cur[2]); s.ll.rotation.x = step * 0.5;
    s.santa.rotation.z = cur[3] + step * 0.08;
    s.santa.position.y = cur[4] + Math.abs(step) * 0.18;
    const p = Math.min(t / 1.5, 1);
    s.santa.rotation.y = phase === 'spin' ? Math.PI * 2 * p * p * (3 - 2 * p) : -0.12;
    s.board.scale.setScalar(Math.max(size, 0.001)); s.board.visible = size > 0.02;
    s.happy.visible = phase === 'hold'; s.open.visible = !s.happy.visible;
    s.lights.forEach((m, i) => { m.emissiveIntensity = 0.7 + 0.6 * Math.sin(now / 250 + i * 1.7); });
    renderer.render(s.scene, camera);
  };
  const loop = (now) => { draw(now); raf = requestAnimationFrame(loop); };
  const stop = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); };
  const set = (p, cls) => { phase = p; since = performance.now(); if (cls) clip.className = `clip ${cls}`; };
  const still = () => { set('hold'); cur.splice(0, 6, ...POSES.hold); size = 1; speed = 0; draw(since); };
  const rest = () => { stop(); clip.className = 'clip in compact'; still(); };
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const play = () => {
    stop(); size = speed = 0; cur.splice(0, 6, ...POSES.walk);
    clip.className = 'clip'; void clip.offsetWidth;
    set('walk', 'in'); last = since; raf = requestAnimationFrame(loop);
    [[2400, 'ballet'], [3200, 'spin'], [4800, 'pose'], [6200, 'reach'], [6800, 'hold']].forEach(([ms, p]) => at(ms, () => set(p)));
    at(12000, () => { clip.className = 'clip in compact'; });
    at(13000, () => cancelAnimationFrame(raf)); // stop rendering once he is parked
    store.set('played');
  };

  const place = () => {
    const r = document.querySelector('.map-fab')?.getBoundingClientRect();
    clip.style.setProperty('--b', `${r && r.height ? Math.max(12, innerHeight - r.top + 6) : 16}px`);
  };
  const ro = new ResizeObserver(([e]) => { const w = e.contentRect.width; if (w) { renderer.setSize(w, w * 7 / 6, false); renderer.render(s.scene, camera); } });
  ro.observe(canvas);
  place(); addEventListener('resize', place);
  root.querySelector('.x').onclick = () => {
    stop(); ro.disconnect(); removeEventListener('resize', place);
    renderer.dispose(); renderer.forceContextLoss(); host.remove(); store.set('closed');
  };
  const replay = root.querySelector('.re');
  replay.onclick = play;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { replay.hidden = true; rest(); }
  else if (store.get() === 'played') rest();
  else play();
}

if (document.readyState === 'complete') mount();
else addEventListener('load', mount, { once: true });
