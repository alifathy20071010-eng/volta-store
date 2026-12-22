/* ============================================================
   VOLTA — imagery in motion
   Parallax depths, a drifting strip, and a scroll-scrubbed
   eight-frame turn of the lamp. No dependencies.
   ============================================================ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wide = window.matchMedia('(min-width: 861px)');
  var layers = [].slice.call(document.querySelectorAll('[data-depth]'));
  var marq = document.getElementById('marq');
  var sides = document.getElementById('sides');
  var frames = sides ? [].slice.call(sides.querySelectorAll('.sides__frame')) : [];
  var idxEl = document.getElementById('sidesIdx');
  var degEl = document.getElementById('sidesDeg');
  var fillEl = document.getElementById('sidesFill');
  var ticking = false;
  var lastIdx = -1;

  function paint() {
    ticking = false;
    var vh = window.innerHeight;

    if (!reduce && wide.matches) {
      for (var i = 0; i < layers.length; i++) {
        var el = layers[i];
        var r = el.getBoundingClientRect();
        var d = parseFloat(el.getAttribute('data-depth')) || 0.12;
        var off = (r.top + r.height / 2 - vh / 2) * -d;
        off = Math.max(-24, Math.min(24, off));
        el.style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0)';
      }
    } else {
      for (var k = 0; k < layers.length; k++) layers[k].style.transform = 'none';
    }

    if (sides && frames.length) {
      var sr = sides.getBoundingClientRect();
      var span = sides.offsetHeight - vh;
      var p = span > 0 ? (-sr.top) / span : 0;
      p = Math.min(1, Math.max(0, p));
      var n = Math.round(p * (frames.length - 1));
      if (n !== lastIdx) {
        for (var f = 0; f < frames.length; f++) frames[f].classList.toggle('is-on', f === n);
        lastIdx = n;
        if (idxEl) idxEl.textContent = ('0' + (n + 1)).slice(-2);
        if (degEl) degEl.textContent = Math.round(n * (360 / frames.length)) + '\u00B0';
      }
      if (fillEl) fillEl.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(paint); }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  if (wide.addEventListener) wide.addEventListener('change', onScroll);
  paint();

  // stop the strip when it is off screen
  if (marq && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) marq.classList.toggle('is-paused', !entries[i].isIntersecting);
    }, { threshold: 0 }).observe(marq);
  }
})();
