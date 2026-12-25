// Procedural 3D Christmas Santa for MITS Map.
const CSS = `:host{all:initial}
.clip{position:fixed;right:0;bottom:var(--b,16px);z-index:40;overflow:visible;pointer-events:none;padding:4px 8px 0 24px;transform:translate3d(62%,16%,0);will-change:transform}
.box{width:min(270px,60vw,40vh);min-width:150px}
canvas{display:block;width:100%!important;height:auto!important;aspect-ratio:6/7}
i{position:absolute;top:-12px;color:#fff;font-style:normal;text-shadow:0 0 6px #9cf;animation:fall 3s linear infinite}
i:nth-of-type(3n){color:#ffd76a}@keyframes fall{to{transform:translate(-20px,380px) rotate(200deg)}}`;

function buildSanta(T) {
  const scene = new T.Scene();
  const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const red = mat(0xc8141e), white = mat(0xfafcff, { roughness: 0.92 }),
    skin = mat(0xf5bd9e), black = mat(0x211c23, { roughness: 0.3 }),
    green = mat(0x146b3a), pink = mat(0xee8472), iris = mat(0x456f9c),
    gold = mat(0xf6c453, { metalness: 0.45, roughness: 0.32, emissive: 0x5a3b00 });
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
  const body = group(santa);
  const torso = add(body, ball, red, [0, 1.52, 0], [1.02, 1.08, 0.84]);
  add(body, ring(0.88, 0.115), black, [0, 1.43, 0], [1.05, 0.92, 1], flat);
  add(body, new T.BoxGeometry(0.36, 0.3, 0.1), gold, [0, 1.43, 0.83]);
  add(body, new T.BoxGeometry(0.17, 0.13, 0.12), black, [0, 1.43, 0.84]);
  for (const y of [1.82, 1.62, 1.22]) add(body, ball, gold, [0, y, 0.79], [0.055, 0.055, 0.035]);
  add(body, ring(0.72, 0.13), white, [0, 0.74, 0], [1, 0.9, 1], flat);

  const head = group(body, [0, 2.77, 0.06]);
  add(head, ball, skin, [0, 0, 0], [0.68, 0.66, 0.62]);
  const eyes = [-1, 1].map((side) => {
    const eye = group(head, [side * 0.245, 0.11, 0.5]);
    add(eye, ball, white, [0, 0, 0.035], [0.15, 0.17, 0.085]);
    add(eye, ball, iris, [0, -0.005, 0.105], [0.098, 0.12, 0.044]);
    add(eye, ball, black, [0, -0.012, 0.143], [0.059, 0.079, 0.025]);
    add(eye, ball, white, [-0.03, 0.048, 0.164], [0.033, 0.036, 0.018]);
    add(eye, ball, white, [0.032, -0.044, 0.163], [0.014, 0.016, 0.012]);
    const brow = new T.CatmullRomCurve3([
      new T.Vector3(side * -0.15, 0.2, 0.52),
      new T.Vector3(side * -0.04, 0.25, 0.56),
      new T.Vector3(side * 0.09, 0.22, 0.53),
    ]);
    add(head, new T.TubeGeometry(brow, 12, 0.035, 8, false), white);
    add(head, ball, pink, [side * 0.43, -0.13, 0.43], [0.15, 0.1, 0.045]);
    return eye;
  });
  add(head, ball, pink, [0, -0.08, 0.62], [0.14, 0.12, 0.12]);

  const beard = group(head, [0, -0.015, 0]);
  for (const side of [-1, 1]) {
    add(beard, ball, white, [side * 0.18, -0.2, 0.51], [0.23, 0.14, 0.13], [0, 0, side * 0.24]);
  }
  const smile = group(head);
  const smileCurve = new T.CatmullRomCurve3([
    new T.Vector3(-0.2, -0.34, 0.68),
    new T.Vector3(0, -0.41, 0.72),
    new T.Vector3(0.2, -0.34, 0.68),
  ]);
  add(smile, new T.TubeGeometry(smileCurve, 16, 0.027, 8, false), black);
  add(smile, ball, pink, [0, -0.49, 0.7], [0.09, 0.035, 0.025]);
  [
    [-0.51, -0.3, 0.25, 0.22], [0.51, -0.3, 0.25, 0.22],
    [-0.42, -0.48, 0.38, 0.28], [0.42, -0.48, 0.38, 0.28],
    [-0.22, -0.61, 0.48, 0.31], [0.22, -0.61, 0.48, 0.31],
    [0, -0.72, 0.48, 0.29], [0, -0.88, 0.38, 0.2],
  ].forEach(([x, y, z, size]) => add(beard, ball, white, [x, y, z], [size, size, size]));

  const hat = group(head, [0, 0.43, -0.015]);
  add(hat, ring(0.53, 0.105), white, [0, 0, 0], [1, 1, 1], flat);
  add(hat, new T.CylinderGeometry(0.29, 0.5, 0.58, 32, 1), red, [0, 0.29, -0.015]);
  const hatTip = group(hat, [0, 0.55, -0.015]);
  add(hatTip, new T.ConeGeometry(0.3, 0.42, 32), red, [0, 0.18, 0]);
  add(hatTip, ball, white, [0, 0.4, 0], [0.17, 0.17, 0.17]);

  const upperArm = new T.CapsuleGeometry(0.17, 0.3, 6, 12);
  const lowerArm = new T.CapsuleGeometry(0.15, 0.28, 6, 12);
  const arm = (x) => {
    const pivot = group(body, [x, 1.96, 0]);
    add(pivot, ball, red, [0, -0.08, 0], [0.22, 0.23, 0.21]);
    add(pivot, upperArm, red, [0, -0.25, 0]);
    const elbow = group(pivot, [0, -0.46, 0]);
    add(elbow, ball, red, [0, 0, 0], [0.16, 0.16, 0.16]);
    add(elbow, lowerArm, red, [0, -0.18, 0]);
    add(elbow, ring(0.155, 0.055), white, [0, -0.36, 0], [1, 1, 1], flat);
    const hand = group(elbow, [0, -0.42, 0.02]);
    add(hand, ball, green, [0, -0.11, 0], [0.22, 0.23, 0.19]);
    for (let finger = -1; finger <= 1; finger++) {
      add(hand, ball, green, [finger * 0.1, -0.18, 0.12], [0.075, 0.095, 0.08]);
    }
    return { pivot, elbow, hand };
  };
  const upperLeg = new T.CapsuleGeometry(0.14, 0.2, 6, 12);
  const lowerLeg = new T.CapsuleGeometry(0.13, 0.14, 6, 12);
  const leg = (x) => {
    const pivot = group(body, [x, 1.08, 0]);
    add(pivot, upperLeg, red, [0, -0.23, 0]);
    const knee = group(pivot, [0, -0.45, 0]);
    add(knee, ball, red, [0, 0, 0], [0.15, 0.15, 0.15]);
    add(knee, lowerLeg, red, [0, -0.18, 0]);
    add(knee, ring(0.145, 0.05), white, [0, -0.31, 0], [1, 1, 1], flat);
    const foot = group(knee, [0, -0.36, 0.08]);
    add(foot, ball, black, [0, -0.1, 0], [0.23, 0.16, 0.3]);
    add(foot, ball, black, [0, -0.15, 0.12], [0.26, 0.12, 0.35]);
    add(foot, new T.BoxGeometry(0.09, 0.11, 0.035), gold, [0, -0.1, 0.42]);
    return { pivot, knee, foot };
  };
  const leftArm = arm(-0.79), rightArm = arm(0.79);
  const leftLeg = leg(-0.38), rightLeg = leg(0.38);
  const parts = {
    santa, body, torso, head, beard, smile, hat, hatTip, eyes,
    al: leftArm.pivot, ar: rightArm.pivot, el: leftArm.elbow, er: rightArm.elbow,
    leftHand: leftArm.hand, rightHand: rightArm.hand,
    ll: leftLeg.pivot, lr: rightLeg.pivot, kl: leftLeg.knee, kr: rightLeg.knee,
    leftFoot: leftLeg.foot, rightFoot: rightLeg.foot,
  };

  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#146b3a'; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = '#fff6d6'; x.textAlign = 'center'; x.shadowColor = '#ffc83d'; x.shadowBlur = 24;
  x.font = '800 210px Fraunces, Georgia, serif'; x.fillText('MERRY', 512, 225, 960);
  x.font = '800 140px Fraunces, Georgia, serif'; x.fillText('CHRISTMAS! 🎄', 512, 415, 960);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;

  const board = group(body, [0, 1.35, 1.2]);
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

let activeSanta = null;
let mountingSanta = null;
let mountGeneration = 0;
let activeBellStop = null;
let pendingBellContext = null;

function closeBellContext(context) {
  if (!context || context.state === 'closed') return;
  try {
    context.close().catch(() => {});
  } catch {
    // The context may already have closed during browser or page cleanup.
  }
}

function startJingleBells(context, resumePromise) {
  if (!context) return () => {};
  activeBellStop?.();

  let master;
  try {
    master = context.createGain();
    master.gain.value = 0.48;
    master.connect(context.destination);
  } catch {
    closeBellContext(context);
    return () => {};
  }

  let stopped = false;
  let scheduler = 0;
  let nextPhraseAt = 0;
  const oscillators = new Set();
  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(scheduler);
    scheduler = 0;
    const now = context.currentTime;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0.0001, now, 0.012);
    } catch {}
    oscillators.forEach((oscillator) => {
      try { oscillator.stop(now + 0.025); } catch {}
    });
    if (activeBellStop === stop) activeBellStop = null;
    closeBellContext(context);
  };

  const playChime = (frequency, at) => {
    if (stopped || context.state !== 'running') return;
    const fundamental = context.createOscillator();
    const overtone = context.createOscillator();
    const overtoneGain = context.createGain();
    const envelope = context.createGain();
    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(frequency, at);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(frequency * 2.76, at);
    overtoneGain.gain.value = 0.16;
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(0.022, at + 0.035);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 1.18);
    fundamental.connect(envelope);
    overtone.connect(overtoneGain);
    overtoneGain.connect(envelope);
    envelope.connect(master);
    oscillators.add(fundamental);
    oscillators.add(overtone);
    const dispose = () => {
      oscillators.delete(fundamental);
      oscillators.delete(overtone);
      fundamental.disconnect();
      overtone.disconnect();
      overtoneGain.disconnect();
      envelope.disconnect();
    };
    fundamental.addEventListener('ended', dispose, { once: true });
    fundamental.start(at);
    overtone.start(at);
    fundamental.stop(at + 1.22);
    overtone.stop(at + 1.22);
  };

  const phrases = [
    [[1046.5, 0], [1318.5, 0.62], [1568, 1.3], [1174.7, 1.95], [1396.9, 2.55]],
    [[1174.7, 0], [1396.9, 0.68], [1760, 1.37], [1318.5, 2.03], [1568, 2.62]],
    [[988, 0], [1244.5, 0.6], [1480, 1.28], [1174.7, 1.98], [1396.9, 2.58]],
  ];
  let phraseIndex = 0;
  const schedule = () => {
    if (stopped) return;
    const horizon = context.currentTime + 0.32;
    while (nextPhraseAt < horizon) {
      const phrase = phrases[phraseIndex % phrases.length];
      phraseIndex += 1;
      phrase.forEach(([frequency, offset]) => playChime(frequency, nextPhraseAt + offset));
      nextPhraseAt += 3.8;
    }
  };

  activeBellStop = stop;
  const ready = resumePromise || (context.state === 'running' ? Promise.resolve() : context.resume());
  Promise.resolve(ready).then(() => {
    if (stopped) return;
    if (context.state !== 'running') {
      stop();
      return;
    }
    nextPhraseAt = context.currentTime + 0.04;
    schedule();
    scheduler = window.setInterval(schedule, 160);
  }, stop);
  return stop;
}

export function stopSantaBells() {
  activeBellStop?.();
  closeBellContext(pendingBellContext);
  pendingBellContext = null;
}

function disposeScene(scene) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  scene.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) {
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value?.isTexture) textures.add(value);
        }
      }
    }
  });
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

async function createSanta(generation, preparedAudio, audioPrimingPromise, bellContext, bellResumePromise) {
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  const T = await import('three');
  if (generation !== mountGeneration) {
    closeBellContext(bellContext);
    if (pendingBellContext === bellContext) pendingBellContext = null;
    return () => {};
  }
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  await document.fonts?.load('800 100px Fraunces').catch(() => {});
  if (generation !== mountGeneration) {
    renderer.dispose();
    renderer.forceContextLoss();
    closeBellContext(bellContext);
    if (pendingBellContext === bellContext) pendingBellContext = null;
    return () => {};
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const flakes = Array.from({ length: 16 }, (_, n) => `<i style="left:${(n * 37) % 95}%;font-size:${8 + (n % 4) * 3}px;animation-delay:-${(n % 8) * 0.4}s">${n % 3 ? '❄' : '✦'}</i>`).join('');
  root.innerHTML = `<style>${CSS}</style><div class="clip">${flakes}<div class="box"></div></div>`;
  root.querySelectorAll('i').forEach((flake) => flake.setAttribute('aria-hidden', 'true'));
  const clip = root.querySelector('.clip');
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Santa dancing, then holding a MERRY CHRISTMAS! 🎄 sign');
  root.querySelector('.box').append(canvas);

  const s = buildSanta(T);
  s.board.scale.setScalar(0.001);
  s.board.visible = false;
  const camera = new T.PerspectiveCamera(30, 6 / 7, 0.1, 50);
  camera.position.set(0, 2.7, 10); camera.lookAt(0, 2.15, 0);

  let raf = 0;
  let exitTimer = 0;
  let disposed = false;
  let startedAt = 0;
  let last = 0;
  let boardSpeed = 0;
  let boardSize = 0.001;
  let leftArmState = -0.18;
  let rightArmState = 0.18;
  let leftElbowState = 0.12;
  let rightElbowState = 0.12;
  let leftWristState = 0;
  let rightWristState = 0;
  const peekDuration = 850;
  const walkInDuration = 1600;
  const greetDuration = 2100;
  const twirlDuration = 3200;
  const revealDuration = 650;
  const boardHoldDuration = 3500;
  const goodbyeDuration = 900;
  const walkOffDuration = 2700;
  const walkInStart = peekDuration;
  const greetStart = walkInStart + walkInDuration;
  const twirlStart = greetStart + greetDuration;
  const revealStart = twirlStart + twirlDuration;
  const holdStart = revealStart + revealDuration;
  const normalGoodbyeStart = holdStart + boardHoldDuration;
  let goodbyeStart = normalGoodbyeStart;
  let walkOffStart = goodbyeStart + goodbyeDuration;
  let finishAt = walkOffStart + walkOffDuration;
  const clamp01 = (value) => Math.max(0, Math.min(1, value));
  const smooth = (value) => {
    const t = clamp01(value);
    return t * t * (3 - 2 * t);
  };
  const mix = (from, to, amount) => from + (to - from) * amount;
  const audio = preparedAudio || new Audio('/audio/santa-greeting.mp3');
  audio.preload = 'auto';
  audio.controls = false;
  let audioAttempted = false;
  let audioStatus = 'idle';
  let audioStartElapsed = 0;
  let audioHardEnd = Infinity;
  let audioPendingTimer = 0;
  let cleanup;

  const updateTimeline = () => {
    walkOffStart = goodbyeStart + goodbyeDuration;
    finishAt = walkOffStart + walkOffDuration;
  };
  const releaseAudio = () => {
    window.clearTimeout(audioPendingTimer);
    audioPendingTimer = 0;
    audio.pause();
    audio.currentTime = 0;
    audio.removeAttribute('src');
    audio.load();
  };
  const finishAudio = (elapsed) => {
    if (audioStatus !== 'playing' && audioStatus !== 'pending') return;
    audioStatus = 'ended';
    audioHardEnd = Infinity;
    window.clearTimeout(audioPendingTimer);
    audioPendingTimer = 0;
    goodbyeStart = Math.max(normalGoodbyeStart, elapsed + 120);
    updateTimeline();
  };
  const failAudio = () => {
    if (audioStatus !== 'pending' && audioStatus !== 'playing') return;
    audioStatus = 'failed';
    goodbyeStart = normalGoodbyeStart;
    updateTimeline();
    releaseAudio();
  };
  const onAudioEnded = () => finishAudio(performance.now() - startedAt);
  const onAudioError = () => failAudio();
  const onAudioMetadata = () => {
    if (audioStatus === 'playing' && Number.isFinite(audio.duration) && audio.duration > 0) {
      audioHardEnd = audioStartElapsed + audio.duration * 1000 + 1000;
    }
  };
  const seekAudioToStart = () => new Promise((resolve, reject) => {
    let seekTimer = 0;
    const finishSeek = (error) => {
      window.clearTimeout(seekTimer);
      audio.removeEventListener('seeked', onSeeked);
      audio.removeEventListener('error', onSeekError);
      if (error) reject(error);
      else resolve();
    };
    const onSeeked = () => {
      if (audio.currentTime <= 0.08 && audio.readyState >= 2) finishSeek();
      else finishSeek(new Error('Santa greeting audio did not seek to the beginning.'));
    };
    const onSeekError = () => finishSeek(new Error('Santa greeting audio could not seek.'));

    try {
      audio.currentTime = 0;
      if (audio.currentTime <= 0.025 && audio.readyState >= 2) {
        finishSeek();
        return;
      }
      audio.addEventListener('seeked', onSeeked);
      audio.addEventListener('error', onSeekError);
      seekTimer = window.setTimeout(() => {
        finishSeek(new Error('Santa greeting audio seek timed out.'));
      }, 1800);
    } catch (error) {
      finishSeek(error);
    }
  });
  const startAudio = (elapsed) => {
    if (audioAttempted || disposed) return;
    audioAttempted = true;
    audioStatus = 'pending';
    goodbyeStart = Infinity;
    updateTimeline();
    audioPendingTimer = window.setTimeout(() => {
      if (audioStatus === 'pending') failAudio();
    }, 2500);
    if (!audioPrimingPromise) {
      failAudio();
      return;
    }
    Promise.resolve(audioPrimingPromise).then(async () => {
      if (audioStatus !== 'pending' || disposed) return;
      const isPlaying = () => !audio.paused && !audio.ended && audio.readyState >= 2;
      if (!isPlaying()) {
        failAudio();
        return;
      }
      try {
        await seekAudioToStart();
      } catch {
        failAudio();
        return;
      }
      if (audioStatus !== 'pending' || disposed || !isPlaying() || audio.currentTime > 0.08) {
        failAudio();
        return;
      }
      audio.loop = false;
      audioStatus = 'playing';
      audioStartElapsed = performance.now() - startedAt;
      window.clearTimeout(audioPendingTimer);
      audioPendingTimer = 0;
      onAudioMetadata();
      audio.muted = false;
    }, () => {
      if (audioStatus === 'pending') failAudio();
    });
  };

  audio.addEventListener('ended', onAudioEnded);
  audio.addEventListener('error', onAudioError);
  audio.addEventListener('loadedmetadata', onAudioMetadata);
  if (!preparedAudio) audio.load();

  const place = () => {
    const r = document.querySelector('.map-fab')?.getBoundingClientRect();
    clip.style.setProperty('--b', `${r && r.height ? Math.max(12, innerHeight - r.top + 6) : 16}px`);
  };
  const resizeObserver = new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    if (!width || disposed) return;
    renderer.setSize(width, width * 7 / 6, false);
    renderer.render(s.scene, camera);
  });

  const draw = (now) => {
    if (disposed) return;
    const elapsed = now - startedAt;
    if (audioStatus === 'playing' && elapsed >= audioHardEnd) finishAudio(elapsed);
    if (elapsed >= finishAt) {
      clip.style.transform = 'translate3d(138%,0,0)';
      renderer.render(s.scene, camera);
      stopBellPlayback();
      raf = 0;
      exitTimer = window.setTimeout(() => {
        cleanup();
        document.dispatchEvent(new Event('mits:santa-finished'));
      }, 120);
      return;
    }

    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    let tx = 0;
    let ty = 0;
    let walkStep = 0;
    let leftArm = -0.18;
    let rightArm = 0.18;
    let leftElbow = 0.12;
    let rightElbow = 0.12;
    let leftKnee = 0;
    let rightKnee = 0;
    let bounce = 0;
    let compression = 0;
    let headTilt = 0;
    let headTurn = 0;
    let bodyLean = 0;
    let turn = 0;
    let leftWrist = 0;
    let rightWrist = 0;

    if (elapsed < walkInStart) {
      const progress = elapsed / peekDuration;
      tx = mix(62, 54, smooth(progress));
      ty = mix(16, 12, smooth(progress));
      s.santa.position.x = -0.95 + 0.08 * Math.sin(elapsed / 150);
      s.santa.scale.setScalar(mix(0.9, 0.94, smooth(progress)));
      headTilt = -0.15 + 0.06 * Math.sin(elapsed / 180);
      headTurn = 0.16 * Math.sin(elapsed / 230);
      bounce = -0.06 + 0.025 * Math.sin(elapsed / 120);
    } else if (elapsed < greetStart) {
      const progress = (elapsed - walkInStart) / walkInDuration;
      tx = mix(54, 0, smooth(progress));
      ty = mix(12, 0, smooth(progress));
      const step = Math.sin(progress * Math.PI * 4);
      walkStep = step * 0.48;
      leftArm = -0.18 - step * 0.18;
      rightArm = 0.18 + step * 0.18;
      leftKnee = Math.max(0, step) * 0.5;
      rightKnee = Math.max(0, -step) * 0.5;
      bounce = Math.abs(step) * 0.09;
      compression = -Math.abs(step) * 0.025;
      s.santa.position.x = mix(-0.95, 0, smooth(progress));
      s.santa.scale.setScalar(mix(0.94, 1, smooth(progress)));
      bodyLean = step * 0.025;
      turn = mix(0, -0.34, smooth(progress));
    } else if (elapsed < twirlStart) {
      const progress = (elapsed - greetStart) / greetDuration;
      const twoHanded = progress < 0.42;
      leftArm = twoHanded ? -2.15 : -0.2;
      rightArm = twoHanded ? 2.15 : 2.6 + Math.sin(elapsed / 90) * 0.08;
      leftElbow = twoHanded ? -0.25 : 0.08;
      rightElbow = twoHanded ? 0.25 : 0.42;
      leftWrist = Math.sin(elapsed / 100) * (twoHanded ? 0.28 : 0.32);
      rightWrist = Math.sin(elapsed / 90) * 0.34;
      headTilt = 0.08 * Math.sin(progress * Math.PI * 2);
      headTurn = 0.22 * Math.sin(progress * Math.PI * 2.5);
      bounce = Math.max(0, Math.sin(progress * Math.PI * 4)) * 0.045;
      turn = mix(-0.34, 0, smooth(progress / 0.2));
    } else if (elapsed < revealStart) {
      const progress = (elapsed - twirlStart) / twirlDuration;
      const spinProgress = clamp01((progress - 0.2) / 0.8);
      const dance = smooth(spinProgress);
      leftArm = -2.35;
      rightArm = 2.35;
      leftElbow = -0.16 + Math.sin(progress * Math.PI * 2) * 0.12;
      rightElbow = 0.16 - Math.sin(progress * Math.PI * 2) * 0.12;
      turn = Math.PI * 4 * dance;
      const tinyHop = Math.sin(Math.PI * clamp01(progress / 0.17));
      const hopProgress = clamp01((progress - 0.58) / 0.22);
      bounce = tinyHop * 0.15 + Math.sin(Math.PI * hopProgress) * 0.2;
      compression = -tinyHop * 0.035 - Math.sin(Math.PI * hopProgress) * 0.045;
      if (progress > 0.17 && progress < 0.23) compression = 0.055 * Math.sin(Math.PI * (progress - 0.17) / 0.06);
      bodyLean = Math.sin(progress * Math.PI * 2) * 0.045;
      walkStep = Math.sin(progress * Math.PI * 4) * 0.16;
      headTilt = Math.sin(progress * Math.PI * 2) * 0.09;
    } else if (elapsed < walkOffStart) {
      const proud = elapsed < goodbyeStart;
      const goodbyeProgress = clamp01((elapsed - goodbyeStart) / goodbyeDuration);
      const landingTime = (elapsed - revealStart) / 1000;
      leftArm = proud ? -1.05 : -0.15;
      rightArm = proud ? 1.05 : 2.65 + Math.sin(elapsed / 100) * 0.08;
      leftElbow = proud ? -0.2 : 0.08;
      rightElbow = proud ? 0.2 : 0.42;
      if (!proud) rightWrist = Math.sin(elapsed / 90) * 0.36;
      bodyLean = proud ? -0.035 : -0.025 * (1 - goodbyeProgress);
      headTilt = proud ? 0.025 : 0.06 * Math.sin(goodbyeProgress * Math.PI);
      bounce = proud ? 0.015 * Math.sin(elapsed / 260) : 0.025;
      if (landingTime >= 0 && landingTime < 0.42) {
        bounce += Math.abs(Math.sin(landingTime * 25)) * Math.exp(-landingTime * 8) * 0.075;
        compression += Math.exp(-landingTime * 8) * 0.055;
      }
    } else {
      const progress = clamp01((elapsed - walkOffStart) / walkOffDuration);
      const step = Math.sin(progress * Math.PI * 10);
      tx = 138 * smooth(progress);
      walkStep = step * 0.5;
      leftKnee = Math.max(0, step) * 0.56;
      rightKnee = Math.max(0, -step) * 0.56;
      bounce = Math.abs(step) * 0.09;
      compression = -Math.abs(step) * 0.03;
      leftArm = -0.18 - step * 0.2;
      rightArm = 0.18 + step * 0.2;
      leftElbow = 0.14 + Math.max(0, step) * 0.12;
      rightElbow = 0.14 + Math.max(0, -step) * 0.12;
      turn = mix(0, Math.PI / 2, smooth(progress));
      bodyLean = -0.02 + Math.abs(step) * 0.018;
      s.santa.position.x = 0;
    }

    clip.style.transform = `translate3d(${tx}%,${ty}%,0)`;
    s.santa.position.y = bounce;
    s.santa.rotation.y = turn;
    s.santa.rotation.z = bodyLean;
    s.body.position.y = Math.sin(now / 430) * 0.012 + Math.abs(walkStep) * 0.02;
    s.body.rotation.z = bodyLean * 0.7 + Math.sin(now / 510) * 0.014;
    const breath = Math.sin(now / 760) * 0.008;
    s.torso.scale.set(1.02 * (1 - breath * 0.4 - compression * 0.4), 1.08 * (1 + breath + compression), 0.84 * (1 - breath * 0.4));
    s.head.rotation.z = headTilt;
    s.head.rotation.y = headTurn - turn * 0.025;
    s.beard.rotation.x = -walkStep * 0.035 + bounce * 0.08;
    s.beard.rotation.z = -bodyLean * 0.25 + Math.sin(now / 460) * 0.018;
    s.smile.scale.y = 1 + (elapsed >= revealStart ? 0.055 : 0.025) + Math.sin(now / 700) * 0.012;
    s.hat.rotation.z = -0.025 + headTilt * 0.18 + Math.sin(now / 370) * 0.018;
    const hatFollow = -0.1 + walkStep * 0.13 + bodyLean * 0.45 + Math.sin(now / 290) * 0.025;
    s.hatTip.rotation.z += (hatFollow - s.hatTip.rotation.z) * Math.min(dt * 5, 1);
    const poseBlend = 1 - Math.exp(-dt * 9);
    leftArmState += (leftArm - leftArmState) * poseBlend;
    rightArmState += (rightArm - rightArmState) * poseBlend;
    leftElbowState += (leftElbow - leftElbowState) * poseBlend;
    rightElbowState += (rightElbow - rightElbowState) * poseBlend;
    leftWristState += (leftWrist - leftWristState) * poseBlend;
    rightWristState += (rightWrist - rightWristState) * poseBlend;
    s.al.rotation.z = leftArmState;
    s.ar.rotation.z = rightArmState;
    s.el.rotation.z = leftElbowState;
    s.er.rotation.z = rightElbowState;
    s.leftHand.rotation.z = leftWristState;
    s.rightHand.rotation.z = rightWristState;
    s.ll.rotation.x = walkStep;
    s.lr.rotation.x = -walkStep;
    s.kl.rotation.x = leftKnee;
    s.kr.rotation.x = rightKnee;
    s.leftFoot.rotation.x = -leftKnee * 0.45;
    s.rightFoot.rotation.x = -rightKnee * 0.45;
    s.ll.rotation.z = elapsed >= twirlStart && elapsed < revealStart ? 0.16 : 0;
    s.lr.rotation.z = 0;

    const blinkTimes = [430, 2220, 3970, 6410, 9340, 11180, 12440, 13950];
    let blink = 0;
    for (const at of blinkTimes) {
      const progress = (elapsed - at) / 150;
      if (progress >= 0 && progress <= 1) blink = Math.max(blink, Math.sin(Math.PI * progress));
    }
    const winkProgress = (elapsed - 10050) / 220;
    const wink = winkProgress >= 0 && winkProgress <= 1 ? Math.sin(Math.PI * winkProgress) : 0;
    s.eyes.forEach((eye, index) => {
      eye.scale.y = 1 - Math.max(blink, index === 1 ? wink : 0) * 0.94;
    });

    let boardTarget = elapsed >= revealStart && elapsed < goodbyeStart ? 1 : 0;
    if (elapsed >= goodbyeStart && elapsed < walkOffStart) {
      boardTarget = 1 - smooth((elapsed - goodbyeStart) / goodbyeDuration);
    } else if (elapsed >= goodbyeStart) {
      boardTarget = 0;
    }
    boardSpeed += ((boardTarget - boardSize) * 150 - boardSpeed * 13) * dt;
    boardSize += boardSpeed * dt;
    s.board.scale.setScalar(Math.max(boardSize, 0.001));
    s.board.visible = elapsed >= revealStart && boardSize > 0.02;
    if (!audioAttempted && elapsed >= twirlStart) {
    startAudio(elapsed);
    }
    s.lights.forEach((material, index) => {
      material.emissiveIntensity = 0.7 + 0.6 * Math.sin(now / 250 + index * 1.7);
    });
    renderer.render(s.scene, camera);
    raf = requestAnimationFrame(draw);
  };

  cleanup = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(exitTimer);
    stopBellPlayback();
    audioStatus = 'stopped';
    audio.removeEventListener('ended', onAudioEnded);
    audio.removeEventListener('error', onAudioError);
    audio.removeEventListener('loadedmetadata', onAudioMetadata);
    releaseAudio();
    resizeObserver.disconnect();
    removeEventListener('resize', place);
    disposeScene(s.scene);
    renderer.dispose();
    renderer.forceContextLoss();
    host.remove();
    if (activeSanta?.cleanup === cleanup) activeSanta = null;
  };

  resizeObserver.observe(canvas);
  place();
  addEventListener('resize', place);
  clip.style.transform = 'translate3d(62%,16%,0)';
  document.body.append(host);
  startedAt = last = performance.now();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stopBellPlayback = reducedMotion ? () => {} : startJingleBells(bellContext, bellResumePromise);
  if (pendingBellContext === bellContext) pendingBellContext = null;
  if (reducedMotion) {
    closeBellContext(bellContext);
    exitTimer = window.setTimeout(() => {
      cleanup();
      document.dispatchEvent(new Event('mits:santa-finished'));
    }, 0);
  } else {
    raf = requestAnimationFrame(draw);
  }
  activeSanta = { cleanup };
  return cleanup;
}

export async function mountSanta(audio, audioPrimingPromise, bellContext, bellResumePromise) {
  if (activeSanta) return activeSanta.cleanup;
  if (!mountingSanta) {
    const generation = ++mountGeneration;
    pendingBellContext = bellContext;
    const pending = createSanta(generation, audio, audioPrimingPromise, bellContext, bellResumePromise);
    const guarded = pending.then((cleanup) => {
      if (pendingBellContext === bellContext) pendingBellContext = null;
      return cleanup;
    }, (error) => {
      if (pendingBellContext === bellContext) {
        closeBellContext(bellContext);
        pendingBellContext = null;
      }
      throw error;
    });
    const tracked = guarded.finally(() => {
      if (mountingSanta === tracked) mountingSanta = null;
    });
    mountingSanta = tracked;
  }
  return mountingSanta;
}

export function unmountSanta() {
  mountGeneration++;
  mountingSanta = null;
  activeSanta?.cleanup();
  stopSantaBells();
}
