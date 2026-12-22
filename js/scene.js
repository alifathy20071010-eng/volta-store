/* ============================================================
   VOLTA — 3D stage
   One WebGL context. Scroll orbits the lamp, drag spins it,
   finish / light / tilt are live.
   ============================================================ */
(function () {
  'use strict';

  var FINISHES = [
    { id: 'ink',    name: 'Ink',    color: 0x0b0d10, metal: 0.28, rough: 0.52, swatch: '#0b0d10' },
    { id: 'bone',   name: 'Bone',   color: 0xd7cfbd, metal: 0.06, rough: 0.62, swatch: '#d7cfbd' },
    { id: 'brass',  name: 'Brass',  color: 0xb8873f, metal: 0.92, rough: 0.32, swatch: '#b8873f' },
    { id: 'cobalt', name: 'Cobalt', color: 0x17305e, metal: 0.34, rough: 0.46, swatch: '#17305e' },
    { id: 'oxide',  name: 'Oxide',  color: 0x63261d, metal: 0.22, rough: 0.55, swatch: '#63261d' }
  ];
  window.FINISHES = FINISHES;

  var canvas = document.getElementById('gl');
  var stage  = document.getElementById('stage');
  var fallback = document.getElementById('glFallback');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    fail(); return;
  }
  if (!renderer || !renderer.getContext()) { fail(); return; }

  function fail() {
    if (canvas) canvas.style.display = 'none';
    if (fallback) fallback.hidden = false;
    document.body.classList.add('no-webgl');
  }

  var isPhone = window.matchMedia('(max-width: 860px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPhone ? 1.6 : 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearAlpha(0);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(isPhone ? 42 : 34, 1, 0.01, 40);

  /* ---------- studio environment (procedural, no HDR file) ---------- */
  (function buildEnv() {
    var env = new THREE.Scene();
    var c = document.createElement('canvas');
    c.width = c.height = 512;
    var g = c.getContext('2d');
    var grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, '#3a3a3c');
    grd.addColorStop(0.45, '#161617');
    grd.addColorStop(1, '#070707');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    var dome = new THREE.Mesh(
      new THREE.SphereGeometry(8, 32, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
    );
    env.add(dome);

    function panel(w, h, x, y, z, ry, rx, intensity, col) {
      var m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(intensity), side: THREE.DoubleSide })
      );
      m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0);
      env.add(m);
    }
    panel(4, 4, 0, 4.6, 0, 0, Math.PI / 2, 1.5, 0xfff3e2);   // softbox above
    panel(2.4, 5, -4.4, 1.6, 1.2, Math.PI / 2.4, 0, 0.9, 0xdfe8ff);
    panel(1.6, 4, 4.2, 1.2, -1.6, -Math.PI / 2.2, 0, 1.2, 0xffd7b0);
    panel(6, 1.2, 0, -2.6, 3.4, 0, 0, 0.5, 0x808a99);

    var pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    var rt = pmrem.fromScene(env, 0.04);
    scene.environment = rt.texture;
    pmrem.dispose();
  })();

  /* ---------- lights ---------- */
  var key = new THREE.SpotLight(0xfff2e2, 2.6, 9, 0.80, 0.9, 2);
  key.position.set(1.5, 2.6, 1.7);
  key.target.position.set(0.08, 0.22, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(isPhone ? 1024 : 2048, isPhone ? 1024 : 2048);
  key.shadow.bias = -0.0006;
  key.shadow.radius = 3;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 7;
  scene.add(key, key.target);

  var rim = new THREE.DirectionalLight(0xa8c0ff, 0.75);
  rim.position.set(-1.8, 1.1, -1.7);
  scene.add(rim);

  var fill = new THREE.HemisphereLight(0x8fa4bd, 0x080706, 0.35);
  scene.add(fill);

  /* ---------- materials ---------- */
  function bodyMat(f) {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(f.color),
      metalness: f.metal,
      roughness: f.rough,
      envMapIntensity: 1.0
    });
  }
  var finishIndex = 0;
  var matBody = bodyMat(FINISHES[0]);
  var matJoint = bodyMat(FINISHES[0]);
  matJoint.roughness = 0.30;
  var matInner = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a8, emissiveIntensity: 1.0, metalness: 0.1, roughness: 0.6, side: THREE.BackSide });
  var matBulb = new THREE.MeshStandardMaterial({ color: 0xfff4e2, emissive: 0xffd9a8, emissiveIntensity: 2.2, roughness: 0.4 });

  /* ---------- model ---------- */
  var lamp = new THREE.Group();
  scene.add(lamp);

  function cylBetween(a, b, r, mat, radial) {
    var dir = new THREE.Vector3().subVectors(b, a);
    var len = dir.length();
    var geo = new THREE.CylinderGeometry(r, r, len, radial || 28, 1);
    var m = new THREE.Mesh(geo, mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function ball(p, r, mat) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), mat);
    m.position.copy(p); m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  var P0 = new THREE.Vector3(0, 0.462, 0);         // top of column
  var P1 = new THREE.Vector3(0.205, 0.678, 0);     // elbow
  var P2 = new THREE.Vector3(0.392, 0.548, 0);     // head joint

  // base
  var base = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.116, 0.019, 64), matBody);
  base.position.y = 0.0095; base.castShadow = true; base.receiveShadow = true; lamp.add(base);
  var baseTop = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.070, 0.007, 48), matJoint);
  baseTop.position.y = 0.0225; baseTop.castShadow = true; lamp.add(baseTop);

  // column
  var column = new THREE.Mesh(new THREE.CylinderGeometry(0.0102, 0.0118, 0.442, 32), matBody);
  column.position.y = 0.241; column.castShadow = true; column.receiveShadow = true; lamp.add(column);
  var collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.024, 32), matJoint);
  collar.position.y = 0.462; collar.castShadow = true; lamp.add(collar);

  lamp.add(cylBetween(P0, P1, 0.0084, matBody));
  lamp.add(ball(P1, 0.0142, matJoint));
  lamp.add(cylBetween(P1, P2, 0.0074, matBody));
  lamp.add(ball(P2, 0.0128, matJoint));

  // head
  var head = new THREE.Group();
  head.position.copy(P2);
  lamp.add(head);

  var SHADE_R_TOP = 0.028, SHADE_R_BOT = 0.082, SHADE_H = 0.108;
  var shade = new THREE.Mesh(new THREE.CylinderGeometry(SHADE_R_TOP, SHADE_R_BOT, SHADE_H, 64, 1, true), matBody);
  shade.position.y = -SHADE_H / 2;
  shade.castShadow = true; shade.receiveShadow = true;
  head.add(shade);

  var inner = new THREE.Mesh(new THREE.CylinderGeometry(SHADE_R_TOP - 0.002, SHADE_R_BOT - 0.003, SHADE_H - 0.004, 48, 1, true), matInner);
  inner.position.y = -SHADE_H / 2;
  head.add(inner);

  var bezel = new THREE.Mesh(new THREE.TorusGeometry(SHADE_R_BOT - 0.001, 0.0032, 12, 64), matJoint);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = -SHADE_H + 0.001;
  bezel.castShadow = true;
  head.add(bezel);

  var cap = new THREE.Mesh(new THREE.SphereGeometry(SHADE_R_TOP, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), matBody);
  cap.position.y = 0.001; cap.castShadow = true;
  head.add(cap);

  var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.0245, 24, 18), matBulb);
  bulb.position.y = -SHADE_H + 0.012;
  head.add(bulb);

  // light that comes out of the shade
  var lampLight = new THREE.SpotLight(0xffcf9e, 0, 4.5, 0.62, 0.9, 2);
  lampLight.position.set(0, -SHADE_H + 0.004, 0);
  var lampTarget = new THREE.Object3D();
  lampTarget.position.set(0, -1.2, 0);
  head.add(lampLight, lampTarget);
  lampLight.target = lampTarget;

  // warm spill from the shade: what makes "on" read as on
  var spill = new THREE.PointLight(0xffcf9e, 0, 2.4, 2);
  spill.position.set(0, -SHADE_H + 0.024, 0);
  head.add(spill);

  // visible beam
  var beamCanvas = document.createElement('canvas');
  beamCanvas.width = 64; beamCanvas.height = 256;
  var bg2 = beamCanvas.getContext('2d');
  var bgrd = bg2.createLinearGradient(0, 0, 0, 256);
  bgrd.addColorStop(0, 'rgba(255,214,168,1)');
  bgrd.addColorStop(0.30, 'rgba(255,205,155,.5)');
  bgrd.addColorStop(1, 'rgba(255,200,150,0)');
  bg2.fillStyle = bgrd; bg2.fillRect(0, 0, 64, 256);
  bg2.globalCompositeOperation = 'destination-in';
  var hgrd = bg2.createLinearGradient(0, 0, 64, 0);
  hgrd.addColorStop(0, 'rgba(0,0,0,0)');
  hgrd.addColorStop(0.5, 'rgba(0,0,0,1)');
  hgrd.addColorStop(1, 'rgba(0,0,0,0)');
  bg2.fillStyle = hgrd; bg2.fillRect(0, 0, 64, 256);
  var beamTex = new THREE.CanvasTexture(beamCanvas);
  var beamMat = new THREE.MeshBasicMaterial({
    color: 0xffcf9e, map: beamTex, alphaMap: beamTex, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.40, 0.95, 40, 1, true), beamMat);
  beam.position.y = -SHADE_H - 0.475;
  head.add(beam);

  // shadow catcher
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.42 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ground pool of light (soft radial, sits just above the floor)
  var poolCanvas = document.createElement('canvas');
  poolCanvas.width = poolCanvas.height = 256;
  var pg = poolCanvas.getContext('2d');
  var pgr = pg.createRadialGradient(128, 128, 0, 128, 128, 128);
  pgr.addColorStop(0, 'rgba(255,205,150,.55)');
  pgr.addColorStop(0.55, 'rgba(255,190,130,.12)');
  pgr.addColorStop(1, 'rgba(255,190,130,0)');
  pg.fillStyle = pgr; pg.fillRect(0, 0, 256, 256);
  var poolTex = new THREE.CanvasTexture(poolCanvas);
  var pool = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.001;
  scene.add(pool);

  lamp.position.set(0, 0, 0);

  /* ---------- state ---------- */
  var state = {
    scroll: 0,
    yaw: -0.32, pitch: 0.10,
    targetYaw: -0.32, targetPitch: 0.10,
    velYaw: 0, velPitch: 0,
    tilt: 52, targetTilt: 52,
    light: true,
    dragging: false,
    lastX: 0, lastY: 0, lastT: 0,
    moved: 0
  };

  var camBase = { x: 0.60, y: 0.54, z: 1.30 };
  var lookAt = new THREE.Vector3(0.10, 0.355, 0);
  var camTarget = new THREE.Vector3();

  function resize() {
    var w = canvas.clientWidth || window.innerWidth;
    var h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    var aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect < 0.85 ? 54 : 34;
    camera.updateProjectionMatrix();
    if (aspect < 0.85) {
      // portrait: push the lamp into the lower half, under the headline
      camera.setViewOffset(w, h, 0, -h * 0.185, w, h);
    } else {
      // landscape: sit the lamp in the right two thirds
      camera.setViewOffset(w, h, -w * 0.105, 0, w, h);
    }
  }
  window.addEventListener('resize', resize, { passive: true });

  /* ---------- pointer drag ---------- */
  function down(e) {
    state.dragging = true; state.moved = 0;
    state.lastX = e.clientX; state.lastY = e.clientY; state.lastT = performance.now();
    state.velYaw = state.velPitch = 0;
    canvas.classList.add('is-drag');
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
  }
  function move(e) {
    if (!state.dragging) return;
    var dx = e.clientX - state.lastX;
    var dy = e.clientY - state.lastY;
    state.moved += Math.abs(dx) + Math.abs(dy);
    state.targetYaw += dx * 0.0085;
    state.targetPitch = Math.max(-0.42, Math.min(0.62, state.targetPitch + dy * 0.0042));
    var now = performance.now();
    var dt = Math.max(16, now - state.lastT) / 1000;
    state.velYaw = (dx * 0.0085) / dt;
    state.velPitch = (dy * 0.0042) / dt;
    state.lastX = e.clientX; state.lastY = e.clientY; state.lastT = now;
    if (state.moved > 8) hideHint();
  }
  function up(e) {
    if (!state.dragging) return;
    state.dragging = false;
    canvas.classList.remove('is-drag');
    if (performance.now() - state.lastT > 90) { state.velYaw = 0; state.velPitch = 0; }
  }
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  // don't let a drag end up selecting text elsewhere
  canvas.addEventListener('dragstart', function (e) { e.preventDefault(); });

  var hint = document.getElementById('dragHint');
  var hintHidden = false;
  function hideHint() { if (!hintHidden && hint) { hintHidden = true; hint.classList.add('is-off'); } }

  /* ---------- public controls ---------- */
  function setFinish(i) {
    if (i < 0 || i >= FINISHES.length) return;
    finishIndex = i;
    var f = FINISHES[i];
    matBody.color.setHex(f.color); matBody.metalness = f.metal; matBody.roughness = f.rough;
    matJoint.color.setHex(f.color); matJoint.metalness = Math.min(1, f.metal + 0.1); matJoint.roughness = Math.max(0.08, f.rough - 0.08);
    document.dispatchEvent(new CustomEvent('volta:finish', { detail: { index: i, finish: f } }));
  }
  function setLight(on) {
    state.light = !!on;
    matInner.emissiveIntensity = on ? 1.5 : 0.02;
    matBulb.emissiveIntensity = on ? 3.4 : 0.03;
    document.dispatchEvent(new CustomEvent('volta:light', { detail: { on: state.light } }));
  }
  function setTilt(v) { state.targetTilt = Math.max(0, Math.min(100, v)); }

  window.VOLTA = {
    setFinish: setFinish,
    setLight: setLight,
    setTilt: setTilt,
    finishes: FINISHES,
    get finish() { return finishIndex; },
    capture: capture
  };

  /* ---------- capture a still (used for the shop cards) ---------- */
  function capture(index, opts) {
    opts = opts || {};
    var prevFinish = finishIndex;
    var cw = canvas.clientWidth, ch = canvas.clientHeight;
    setFinish(index);
    var oldPos = camera.position.clone(), oldLook = lookAt.clone();

    // render stills in a fixed square, independent of the live viewport
    camera.clearViewOffset();
    camera.aspect = 1; camera.fov = 32; camera.updateProjectionMatrix();
    renderer.setSize(900, 900, false);

    var ang = opts.angle != null ? opts.angle : -0.55;
    var dist = opts.dist || 1.35;
    var look = opts.look || [0.18, 0.34, 0];
    var cy = opts.camY != null ? opts.camY : 0.52;
    camera.position.set(Math.sin(ang) * dist + (opts.camX || 0), cy, Math.cos(ang) * dist);
    camera.lookAt(look[0], look[1], look[2]);

    floor.visible = false; pool.visible = false;
    renderer.render(scene, camera);
    var url = renderer.domElement.toDataURL('image/png');
    floor.visible = true; pool.visible = true;

    renderer.setSize(cw, ch, false);
    resize();
    camera.position.copy(oldPos);
    lookAt.copy(oldLook);
    setFinish(prevFinish);
    return url;
  }

  /* ---------- scroll progress ---------- */
  var acts = [].slice.call(document.querySelectorAll('.act'));
  var railFill = document.getElementById('railFill');
  var railN = document.querySelector('.rail__n');
  var dock = document.getElementById('dock');
  var curAct = 1;

  function setAct(n) {
    if (n === curAct) return;
    curAct = n;
    acts.forEach(function (a) { a.classList.toggle('is-on', +a.dataset.act === n); });
    if (railN) railN.textContent = '0' + n + ' / 03';
  }

  function readScroll() {
    var r = stage.getBoundingClientRect();
    var span = r.height - window.innerHeight;
    var p = span > 0 ? (-r.top) / span : 0;
    state.scroll = Math.max(0, Math.min(1, p));
  }

  /* ---------- loop ---------- */
  var visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
    }, { threshold: 0 }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () { visible = !document.hidden; });

  var t0 = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    if (!visible) return;
    var dt = Math.min(0.05, (now - t0) / 1000); t0 = now;

    readScroll();
    var p = state.scroll;

    // acts + dock
    setAct(p < 0.30 ? 1 : p < 0.62 ? 2 : 3);
    if (dock) dock.classList.toggle('is-on', p > 0.16);
    if (railFill) railFill.style.transform = 'scaleY(' + p.toFixed(4) + ')';

    // inertia
    if (!state.dragging) {
      state.targetYaw += state.velYaw * dt * 6;
      state.targetPitch = Math.max(-0.42, Math.min(0.62, state.targetPitch + state.velPitch * dt * 6));
      state.velYaw *= Math.pow(0.0025, dt);
      state.velPitch *= Math.pow(0.0025, dt);
      if (Math.abs(state.velYaw) < 0.0004) state.velYaw = 0;
      if (Math.abs(state.velPitch) < 0.0004) state.velPitch = 0;
    }
    var ease = 1 - Math.pow(0.001, dt);
    state.yaw += (state.targetYaw - state.yaw) * ease;
    state.pitch += (state.targetPitch - state.pitch) * ease;
    state.tilt += (state.targetTilt - state.tilt) * ease;

    // camera orbit: scroll adds a slow sweep, drag adds to it
    var sweep = reduced ? 0 : p * 0.85;
    var ang = -0.34 + sweep + state.yaw;
    var dist = camBase.z - p * 0.13;
    var height = camBase.y - p * 0.10 + state.pitch * 0.55;
    camTarget.set(Math.sin(ang) * dist, height, Math.cos(ang) * dist);
    camera.position.lerp(camTarget, 1 - Math.pow(0.0001, dt));
    lookAt.y = 0.355 + p * 0.02;
    camera.lookAt(lookAt);

    // shade tilt: 0 = pointing down-forward, 100 = nearly straight down
    var tiltRad = THREE.MathUtils.degToRad(28 + (state.tilt / 100) * 62);
    head.rotation.z = -tiltRad + Math.PI * 0.5 - 0.35;
    head.rotation.x = 0;

    // light behaviour
    var on = state.light;
    lampLight.intensity += ((on ? 2.6 : 0) - lampLight.intensity) * (1 - Math.pow(0.002, dt));
    spill.intensity += ((on ? 2.3 : 0) - spill.intensity) * (1 - Math.pow(0.002, dt));
    beamMat.opacity += ((on ? 0.085 : 0) - beamMat.opacity) * (1 - Math.pow(0.004, dt));
    pool.material.opacity += ((on ? 0.9 : 0) - pool.material.opacity) * (1 - Math.pow(0.004, dt));
    var tiltFromVert = Math.PI - head.rotation.z;
    pool.position.x = P2.x + Math.sin(tiltFromVert) * 0.42;
    pool.position.z = 0;

    renderer.render(scene, camera);
  }

  resize();
  setFinish(0);
  setLight(true);
  requestAnimationFrame(tick);

  // expose a couple of helpers for testing
  window.VOLTA._state = state;
  window.VOLTA._captureReady = true;
})();
