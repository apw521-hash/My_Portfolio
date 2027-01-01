/* Home hero: photographs run through a pipeline. Each one is broken into tiles,
   streamed through four stages (Record, Automate, Build, Decide) and rebuilt as
   the next. The <img> elements in the page are the content and the fallback:
   reduced motion, no WebGL or no network leaves the first photograph showing. */
(function () {
  'use strict';

  var stage = document.querySelector('.lab');
  if (!stage || !window.matchMedia) return;

  var frame = stage.querySelector('.lab__frame');
  var shots = [].slice.call(frame.querySelectorAll('img'));
  var steps = [].slice.call(stage.querySelectorAll('.lab__steps li'));
  var meta = stage.querySelector('.lab__meta');
  var pause = stage.querySelector('.lab__pause');
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (calm.matches || shots.length < 2) return;

  var MOVE = 3.4;   // seconds spent travelling through the pipeline
  var HOLD = 3.8;   // seconds the finished photograph stays
  var BLEED = 1.16; // canvas is this much larger than the frame, so tiles can spill

  import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js')
    .then(start)
    .catch(function () { /* keep the still photograph */ });

  function start(THREE) {
    var canvas = document.createElement('canvas');
    canvas.className = 'lab__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true }); }
    catch (e) { return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);

    var cols = frame.clientWidth < 420 ? 128 : 192;
    var rows = cols * 3 / 4;
    var count = cols * rows;

    var grid = new Float32Array(count * 3);
    var seed = new Float32Array(count * 3);
    var from = new Float32Array(count * 3);
    var to = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      grid[i * 3] = ((i % cols) + 0.5) / cols * 2 - 1;
      grid[i * 3 + 1] = 1 - (Math.floor(i / cols) + 0.5) / rows * 2;
      seed[i * 3] = Math.random();
      seed[i * 3 + 1] = Math.random();
      seed[i * 3 + 2] = Math.random();
    }

    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(grid, 3));
    geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
    geometry.setAttribute('from', new THREE.BufferAttribute(from, 3));
    geometry.setAttribute('to', new THREE.BufferAttribute(to, 3));

    var uniforms = {
      progress: { value: 0 },
      time: { value: 0 },
      cell: { value: 4 },
      bleed: { value: BLEED }
    };

    var material = new THREE.ShaderMaterial({
      uniforms: uniforms,
      transparent: true,
      depthTest: false,
      vertexShader: [
        'attribute vec3 seed, from, to;',
        'uniform float progress, time, cell, bleed;',
        'varying vec3 vColor; varying float vLoose;',
        'void main(){',
        // columns on the left leave first, so the photo peels away like a scan
        '  float delay = (position.x * 0.5 + 0.5) * 0.22 + seed.z * 0.06;',
        '  float p = clamp((progress - delay) / 0.72, 0.0, 1.0);',
        '  float loose = smoothstep(0.0, 0.34, p) * (1.0 - smoothstep(0.66, 1.0, p));',
        // the pipeline: strands that spread out and pinch together at four stages
        '  float x = fract(seed.x + time * 0.16) * 2.0 - 1.0;',
        '  float lane = floor(seed.y * 5.0) / 4.0 - 0.5;',
        '  float spread = 0.07 + abs(cos(6.28318 * x)) * 0.95;',
        '  float y = lane * spread + (seed.z - 0.5) * 0.07 * spread + sin(x * 5.0 + time + lane * 6.0) * 0.03;',
        '  vec2 pos = mix(position.xy, vec2(x, y), loose);',
        '  vColor = mix(from, to, step(0.5, p));',
        '  vLoose = loose;',
        '  gl_Position = vec4(pos / bleed, 0.0, 1.0);',
        '  gl_PointSize = mix(cell * 1.06, cell * (0.55 + seed.y * 0.7), loose);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vColor; varying float vLoose;',
        'void main(){',
        '  if (vLoose > 0.5 && length(gl_PointCoord - 0.5) > 0.5) discard;',
        '  gl_FragColor = vec4(vColor, 1.0 - vLoose * 0.15);',
        '}'
      ].join('\n')
    });

    var points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    var scene = new THREE.Scene();
    scene.add(points);
    var camera = new THREE.Camera();

    /* One colour per tile, cropped exactly as object-fit: cover crops the <img>. */
    var sampler = document.createElement('canvas');
    sampler.width = cols;
    sampler.height = rows;
    var ctx = sampler.getContext('2d', { willReadFrequently: true });
    var cache = [];

    function colours(n) {
      if (cache[n]) return Promise.resolve(cache[n]);
      var copy = new Image();
      copy.src = shots[n].currentSrc || shots[n].src;
      return copy.decode().then(function () {
        var s = Math.max(cols / copy.naturalWidth, rows / copy.naturalHeight);
        var w = copy.naturalWidth * s, h = copy.naturalHeight * s;
        ctx.drawImage(copy, (cols - w) / 2, (rows - h) / 2, w, h);
        var data = ctx.getImageData(0, 0, cols, rows).data;
        var out = new Float32Array(count * 3);
        for (var i = 0; i < count; i++) {
          out[i * 3] = data[i * 4] / 255;
          out[i * 3 + 1] = data[i * 4 + 1] / 255;
          out[i * 3 + 2] = data[i * 4 + 2] / 255;
        }
        return (cache[n] = out);
      });
    }

    function resize() {
      var w = frame.clientWidth * BLEED, h = frame.clientHeight * BLEED;
      renderer.setSize(w, h, false);
      uniforms.cell.value = frame.clientWidth / cols * dpr;
    }

    var current = 0;       // photograph on show, or being built
    var t = 0;             // seconds into the current move + hold
    var ready = false;
    var paused = false;
    var visible = true;
    var last = 0;
    var lit = -1;

    function light(n) {
      if (n === lit) return;
      lit = n;
      steps.forEach(function (li, i) { li.classList.toggle('is-on', i === n); });
    }

    function settle(done) {
      stage.classList.toggle('is-moving', !done);
      shots.forEach(function (img, i) { img.classList.toggle('is-on', done && i === current); });
    }

    function load(next, prev) {
      ready = false;
      shots[next].loading = 'eager';
      return Promise.all([colours(prev), colours(next)]).then(function (c) {
        from.set(c[0]);
        to.set(c[1]);
        geometry.attributes.from.needsUpdate = true;
        geometry.attributes.to.needsUpdate = true;
        current = next;
        meta.textContent = shots[next].getAttribute('data-meta') || '';
        ready = true;
      });
    }

    function advance() {
      var prev = current;
      t = 0;
      load((prev + 1) % shots.length, prev).then(run).catch(function () {});
    }

    function tick(ms) {
      var dt = Math.min((ms - last) / 1000, 1);   // keeps real time on slow devices
      last = ms;
      if (!ready) return;
      var moving = t < MOVE;
      if (moving || !paused) t += dt;
      var p = Math.min(t / MOVE, 1);
      settle(p >= 1);
      light(p >= 1 ? 3 : Math.min(3, Math.floor(p * 4)));
      uniforms.progress.value = p;
      uniforms.time.value += dt;
      renderer.render(scene, camera);
      if (t >= MOVE + HOLD) advance();
      else if (paused && p >= 1) renderer.setAnimationLoop(null);
    }

    function run() {
      var go = visible && !document.hidden && !(paused && t >= MOVE);
      if (go) last = performance.now();
      renderer.setAnimationLoop(go ? tick : null);
    }

    load(0, 0).then(function () {
      // open mid-pipeline, so the first photograph assembles on arrival
      t = MOVE * 0.4;
      frame.appendChild(canvas);
      resize();
      stage.classList.add('is-live');
      pause.hidden = false;
      run();

      pause.addEventListener('click', function () {
        paused = !paused;
        pause.setAttribute('aria-pressed', String(paused));
        pause.textContent = paused ? 'Play' : 'Pause';
        run();
      });
      frame.addEventListener('click', function () { if (ready && t >= MOVE) advance(); });
      window.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', run);
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; run(); }).observe(frame);
      calm.addEventListener('change', function () {
        if (!calm.matches) return;
        renderer.setAnimationLoop(null);
        settle(true);
        canvas.remove();
        pause.hidden = true;
      });
    }).catch(function () {});
  }
})();
