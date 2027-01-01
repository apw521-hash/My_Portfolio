/* Gate pass yard: an isometric scene in which one truck works through the seven
   statuses, with a card saying what is recorded at each. The flat SVG plan in the
   page stays as the fallback (no WebGL, no network). With reduced motion the
   truck does not drive: it jumps from step to step when asked. */
(function () {
  'use strict';

  var figure = document.querySelector('.yard');
  if (!figure || !window.matchMedia) return;

  var STEPS = [
    { name: 'New', who: 'Security', time: '08:02', note: 'The truck arrives and a gate pass is opened.',
      data: ['Vehicle number, driver, client', 'Checklist created'] },
    { name: 'Gate In', who: 'Security', time: '08:09', note: 'Inspected at the gate, then let in with a printed ticket.',
      data: ['Checklist answers', 'Signature and photo', 'Gate In time, ticket with QR code'] },
    { name: 'Registration', who: 'Dock admin', time: '08:15', note: 'Waiting in parking until a dock is given.',
      data: ['Dock number', 'Dock marked as used'] },
    { name: 'Dock In', who: 'Checker', time: '08:31', note: 'The checker scans the ticket at the dock.',
      data: ['Dock In time', 'Load start'] },
    { name: 'Dock Out', who: 'Checker', time: '09:24', note: 'Loading is finished and the truck pulls away.',
      data: ['Load end, Dock Out time', 'Photos', 'Dock freed'] },
    { name: 'Document', who: 'Dock admin', time: '09:33', note: 'Paperwork is completed at the office.',
      data: ['Document reference', 'Inspection document submitted'] },
    { name: 'Gate Out', who: 'Security', time: '09:41', note: 'The truck leaves the site.',
      data: ['Gate Out time', 'PDF and photos filed', 'Link written back to the record'] }
  ];
  /* Where each step happens, and the drive that leads to it: [x, z] on the ground.
     A leg may have a reversing part, for backing into the dock. */
  var STOPS = [[-31, 15], [-22, 15], [0, 10], [2, 0.6], [-3, 5], [-14, 5], [-22, 5]];
  var LEGS = [
    [{ p: [[-31, 15], [-22, 15]] }],
    [{ p: [[-22, 15], [-9, 15], [-5, 10], [0, 10]] }],
    [{ p: [[0, 10], [6, 10], [8, 8.5], [6, 7.2], [2, 7.2]] }, { p: [[2, 7.2], [2, 0.6]], back: true }],
    [{ p: [[2, 0.6], [2, 3.4], [0.5, 5], [-3, 5]] }],
    [{ p: [[-3, 5], [-14, 5]] }],
    [{ p: [[-14, 5], [-22, 5]] }]
  ];
  var EXIT = [{ p: [[-22, 5], [-35, 5]] }];
  var HOLD = 3.6, SPEED = 9;   // seconds at a stop, ground units per second

  import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js')
    .then(start)
    .catch(function () { /* keep the flat plan */ });

  function start(THREE) {
    var canvas = document.createElement('canvas');
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true }); }
    catch (e) { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    var scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x66707a, 2.1));
    var sun = new THREE.DirectionalLight(0xffffff, 1.3);
    sun.position.set(-20, 40, 25);
    scene.add(sun);

    var mats = {};
    function mat(c) { return mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c })); }
    function box(w, h, d, c, x, y, z, parent) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
      m.position.set(x, y + h / 2, z);
      (parent || scene).add(m);
      return m;
    }

    var GRASS = 0x4f9b63, ROAD = 0x454a54, LINE = 0xdfe3e8, WALL = 0xeef1f6,
        NAVY = 0x333973, YELLOW = 0xf2c200, GLASS = 0x4a6fa5;

    /* ground, road, markings */
    box(62, 0.6, 38, GRASS, -5, -0.62, 2.5);
    box(56, 0.1, 31, ROAD, -6, -0.08, 2.5);
    box(6, 0.1, 4.4, ROAD, -34, -0.08, 5);
    box(6, 0.1, 4.4, ROAD, -34, -0.08, 15);
    for (var s = -7.5; s <= 7.5; s += 3.75) box(0.14, 0.03, 4.4, LINE, s, 0.02, 10);
    box(15.14, 0.03, 0.14, LINE, 0, 0.02, 7.8);
    for (var x = -20; x < 18; x += 3) box(1.4, 0.03, 0.14, LINE, x, 0.02, 12.6);

    /* warehouse with six docks */
    box(28, 5, 8, WALL, 3, 0, -8);
    box(28.4, 0.35, 8.4, 0xc9d2e4, 3, 5, -8);
    for (var r = -8; r <= 14; r += 4) box(2.4, 0.2, 3.4, GLASS, r, 5.35, -8);
    for (var d = 0; d < 6; d++) {
      var dx = -8 + d * 5;
      box(3.4, 3.4, 0.2, 0x2b2f3a, dx, 0, -3.95);
      box(4, 0.4, 1, NAVY, dx, 3.5, -3.6);
    }

    /* office */
    box(6, 3, 5, WALL, -17, 0, -3.5);
    box(6.4, 0.4, 5.4, NAVY, -17, 3, -3.5);
    for (var w = -19; w <= -15; w += 2) box(1.1, 1.1, 0.1, GLASS, w, 1, -0.95);

    /* gate: house between the lanes, canopy over both, two barriers */
    box(3, 2.6, 3.4, WALL, -24.5, 0, 10);
    box(3.4, 0.35, 3.8, NAVY, -24.5, 2.6, 10);
    [2.2, 10, 18].forEach(function (z) { box(0.4, 6, 0.4, 0xc9d2e4, -27, 0, z); });
    box(4.5, 0.4, 17, NAVY, -27, 6, 10).material = new THREE.MeshLambertMaterial({ color: NAVY, transparent: true, opacity: 0.3, depthWrite: false });
    var barIn = barrier(-19.5, 12.4, 1), barOut = barrier(-19.5, 7.6, -1);
    function barrier(x, z, dir) {
      box(0.6, 1.3, 0.6, NAVY, x, 0, z);
      var arm = new THREE.Group();
      arm.position.set(x, 1.15, z);
      box(0.18, 0.18, 4.6, YELLOW, 0, 0, dir * 2.3, arm);
      arm.userData.dir = dir;
      scene.add(arm);
      return arm;
    }

    /* trees round the edge */
    var leaf = new THREE.IcosahedronGeometry(1.05, 0);
    function tree(x, z) {
      box(0.3, 1, 0.3, 0x7a5a3a, x, 0, z);
      var m = new THREE.Mesh(leaf, mat(0x2f7a4a));
      m.position.set(x, 1.8, z);
      scene.add(m);
    }
    for (var t = -32; t <= 24; t += 4) { tree(t, -15); if (t > -30) tree(t + 1, 20); }
    for (var u = -11; u <= 17; u += 4) tree(24, u);

    /* trucks: the model points along +x */
    function truck(cab, load) {
      var g = new THREE.Group();
      box(4.4, 2, 2.2, load, -0.9, 0.7, 0, g);
      box(1.6, 1.8, 2.2, cab, 2.25, 0.55, 0, g);
      box(0.1, 0.6, 1.9, GLASS, 3.08, 1.55, 0, g);
      box(6.1, 0.35, 1.7, 0x2b2f3a, 0, 0.4, 0, g);
      [-2.5, -1.2, 2.2].forEach(function (wx) {
        [-1, 1].forEach(function (wz) { box(0.9, 0.9, 0.4, 0x15171c, wx, 0, wz, g); });
      });
      scene.add(g);
      return g;
    }
    [[-8, -0.1], [12, -0.1]].forEach(function (p) { var g = truck(0xc8443a, 0xeef1f6); g.position.set(p[0], 0, p[1] + 0.7); g.rotation.y = -Math.PI / 2; });
    var hero = truck(0xc4265e, 0xffd447);

    /* camera: isometric, framed on the ground */
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 300);
    camera.position.set(-5 + 40, 38, 2.5 + 40);
    camera.lookAt(-5, 0, 2.5);
    camera.updateMatrixWorld();

    /* page elements over the canvas */
    var stage = el('div', 'yard3d__stage');
    var card = el('div', 'yard3d__card');
    card.setAttribute('aria-live', 'polite');
    var bar = el('div', 'yard3d__bar');
    var root = el('div', 'yard3d');
    stage.appendChild(canvas);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Isometric yard with a gate, parking, loading docks and an office. A truck moves through the seven gate pass steps.');

    var pins = STOPS.map(function (p, i) {
      var b = button('yard3d__pin', String(i + 1), function () { jump(i); });
      b.setAttribute('aria-label', 'Step ' + (i + 1) + ', ' + STEPS[i].name);
      stage.appendChild(b);
      return b;
    });
    var playBtn = button('yard3d__btn', 'Pause', function () { playing = !playing; sync(); });
    bar.appendChild(button('yard3d__btn', 'Previous', function () { jump((step + 6) % 7); }));
    bar.appendChild(playBtn);
    bar.appendChild(button('yard3d__btn', 'Next', function () { jump((step + 1) % 7); }));
    root.appendChild(stage);
    root.appendChild(bar);
    root.appendChild(card);

    function el(tag, cls) { var n = document.createElement(tag); n.className = cls; return n; }
    function button(cls, text, fn) {
      var b = el('button', cls);
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', fn);
      return b;
    }

    /* driving */
    function lengths(legs) {
      var list = [], total = 0;
      legs.forEach(function (part) {
        for (var i = 1; i < part.p.length; i++) {
          var a = part.p[i - 1], b = part.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          list.push({ a: a, b: b, l: l, back: part.back });
          total += l;
        }
      });
      return { segments: list, total: total };
    }
    function place(legs, done, snap) {
      var path = lengths(legs), left = done, seg = path.segments[path.segments.length - 1], f = 1;
      for (var i = 0; i < path.segments.length; i++) {
        var q = path.segments[i];
        if (left <= q.l) { seg = q; f = left / q.l; break; }
        left -= q.l;
      }
      var dx = seg.b[0] - seg.a[0], dz = seg.b[1] - seg.a[1];
      hero.position.set(seg.a[0] + dx * f, 0, seg.a[1] + dz * f);
      var aim = Math.atan2(-dz, dx) + (seg.back ? Math.PI : 0);
      var turn = Math.atan2(Math.sin(aim - hero.rotation.y), Math.cos(aim - hero.rotation.y));
      hero.rotation.y += turn * (snap ? 1 : 0.16);
      return done >= path.total;
    }

    var calm = matchMedia('(prefers-reduced-motion: reduce)');
    var playing = !calm.matches, visible = true;
    var step = 0, moving = false, legs = null, done = 0, clock = 0, last = 0;

    /* the dashboard beside the yard: the rest of the site stays put, our truck moves */
    var MINUTES = [0, 7, 13, 29, 82, 91, 99];
    function set(key, value) {
      var n = document.querySelector('.dash [data-k="' + key + '"]');
      if (!n || n.textContent === String(value)) return;
      n.textContent = value;
      var box = n.closest('.dash__tile, tr');
      box.classList.remove('is-bump');
      void box.offsetWidth;   // restart the highlight
      box.classList.add('is-bump');
    }
    function dashboard(i) {
      var waiting = 5 + (i === 1 || i === 2 ? 1 : 0), dockin = 3 + (i === 3 ? 1 : 0),
          dockout = 1 + (i === 4 ? 1 : 0), doc = 1 + (i === 5 ? 1 : 0), inside = i >= 1 && i <= 5 ? 1 : 0;
      set('total', 42);
      set('out', 31 + (i === 6 ? 1 : 0));
      set('parking', waiting + '%');
      set('slots', waiting + ' of 100 slots');
      set('gatein', waiting);
      set('dockin', dockin);
      set('dockout', dockout);
      set('doc', 'and ' + doc + ' in Document');
      set('yard', 10 + inside);
      set('stage', STEPS[i].name);
      set('wait', MINUTES[i] < 60 ? MINUTES[i] + ' m' : Math.floor(MINUTES[i] / 60) + ' h ' + MINUTES[i] % 60 + ' m');
    }

    function show(i) {
      dashboard(i);
      var info = STEPS[i];
      card.innerHTML = '<p class="yard3d__head"><b>' + (i + 1) + '</b><strong>' + info.name + '</strong><span>' + info.who + ' · ' + info.time + '</span></p>' +
        '<p>' + info.note + '</p><ul>' + info.data.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
      card.classList.add('is-on');
      pins.forEach(function (p, n) { p.classList.toggle('is-on', n === i); });
    }

    function jump(i) {
      step = i; moving = false; clock = 0;
      var leg = i ? LEGS[i - 1] : LEGS[0];
      place(leg, i ? 1e9 : 0, true);
      show(i);
      draw();
    }

    function advance() {
      moving = true; done = 0;
      legs = step < 6 ? LEGS[step] : EXIT;
      card.classList.remove('is-on');
      pins.forEach(function (p) { p.classList.remove('is-on'); });
    }

    function draw() {
      var x = hero.position.x, z = hero.position.z;
      lift(barIn, z > 11 && x > -25 && x < -12);
      lift(barOut, z < 9 && x < -15);
      renderer.render(scene, camera);
    }
    function lift(arm, up) {
      var goal = up ? -arm.userData.dir * 1.35 : 0;
      arm.rotation.x += (goal - arm.rotation.x) * (moving ? 0.15 : 1);
    }

    function tick(ms) {
      var dt = Math.min((ms - last) / 1000, 0.5);
      last = ms;
      if (moving) {
        done += dt * SPEED;
        if (place(legs, done)) {
          moving = false; clock = 0;
          if (step === 6) { step = 0; place(LEGS[0], 0, true); } else step++;
          show(step);
        }
      } else if ((clock += dt) >= HOLD) advance();
      draw();
    }

    function sync() {
      playBtn.textContent = playing ? 'Pause' : 'Play';
      var go = playing && visible && !document.hidden;
      if (go) last = performance.now();
      renderer.setAnimationLoop(go ? tick : null);
      if (!go) draw();
    }

    function layout() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      var v = new THREE.Vector3(), lo = [1e9, 1e9], hi = [-1e9, -1e9];
      [[-36, -15.5], [26, -15.5], [-36, 21], [26, 21]].forEach(function (c) {
        [0, 6.5].forEach(function (y) {
          v.set(c[0], y, c[1]).applyMatrix4(camera.matrixWorldInverse);
          lo = [Math.min(lo[0], v.x), Math.min(lo[1], v.y)];
          hi = [Math.max(hi[0], v.x), Math.max(hi[1], v.y)];
        });
      });
      var span = Math.max(hi[0] - lo[0], (hi[1] - lo[1]) * w / h) * 0.94;
      var cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2;
      camera.left = cx - span / 2; camera.right = cx + span / 2;
      camera.top = cy + span * h / w / 2; camera.bottom = cy - span * h / w / 2;
      camera.updateProjectionMatrix();
      pins.forEach(function (pin, i) {
        v.set(STOPS[i][0], 4.2, STOPS[i][1]).project(camera);
        pin.style.left = (v.x + 1) / 2 * 100 + '%';
        pin.style.top = (1 - v.y) / 2 * 100 + '%';
      });
      draw();
    }

    figure.insertBefore(root, figure.firstChild);
    figure.classList.add('is-3d');
    layout();
    jump(0);
    sync();

    new ResizeObserver(layout).observe(stage);
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; sync(); }).observe(stage);
    document.addEventListener('visibilitychange', sync);
  }
})();
