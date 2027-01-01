/* Reporting case study: choosing a lane highlights its path and shows its detail.
   It steps through the lanes while on screen until the visitor picks one. */
(function () {
  var map = document.querySelector('.flowmap');
  if (!map) return;
  var buttons = Array.prototype.slice.call(map.querySelectorAll('[data-pick]'));
  var details = document.querySelectorAll('.flowmap__detail [data-for]');
  var timer = 0;
  var picked = false;

  function show(lane) {
    map.setAttribute('data-lane', lane);
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.pick === lane)); });
    details.forEach(function (d) { d.hidden = d.getAttribute('data-for') !== lane; });
  }
  function stop() { clearInterval(timer); timer = 0; }
  function play() {
    if (timer || picked || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer = setInterval(function () {
      var i = buttons.findIndex(function (b) { return b.getAttribute('aria-pressed') === 'true'; });
      show(buttons[(i + 1) % buttons.length].dataset.pick);
    }, 5000);
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () { picked = true; stop(); show(b.dataset.pick); });
  });
  show('powerbi');

  var detail = document.querySelector('.flowmap__detail');
  detail.addEventListener('pointerenter', stop);
  detail.addEventListener('pointerleave', play);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { e[0].isIntersecting ? play() : stop(); }, { threshold: 0.4 }).observe(map);
  }
})();
