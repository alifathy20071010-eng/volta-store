/* ============================================================
   VOLTA — shop, bag and demo checkout
   ============================================================ */
(function () {
  'use strict';

  var FINISHES = window.FINISHES || [];
  var money = function (n) { return '$' + n.toFixed(2).replace(/\.00$/, ''); };

  var PRODUCTS = [
    { id: 'one',   name: 'VOLTA One',    sub: 'Task lamp · desk',        price: 240, badge: 'The original', fin: [0, 1, 2, 3, 4], angle: -0.55 },
    { id: 'pair',  name: 'VOLTA One, pair', sub: 'Two lamps · matched finish', price: 440, badge: 'Saves $40', fin: [0, 1, 2, 3, 4], angle: 0.75 },
    { id: 'set',   name: 'The desk set',  sub: 'Lamp · spare bezel · cloth', price: 290, badge: 'Most chosen', fin: [0, 1, 2, 3, 4], angle: 0.15 }
  ];
  var FINISH_UPCHARGE = { 0: 0, 1: 0, 2: 40, 3: 0, 4: 0 };
  var SHIPPING_FREE_OVER = 300, SHIPPING = 18;

  var bag = [];
  try { bag = JSON.parse(localStorage.getItem('volta.bag') || '[]') || []; } catch (e) { bag = []; }
  function persist() { try { localStorage.setItem('volta.bag', JSON.stringify(bag)); } catch (e) {} }

  /* ---------------- finish swatches in the dock ---------------- */
  var swWrap = document.getElementById('swatches');
  var activeFinish = 0;
  FINISHES.forEach(function (f, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', i === 0 ? 'true' : 'false');
    b.setAttribute('aria-label', f.name + ' finish');
    b.title = f.name;
    b.style.background = f.swatch;
    b.addEventListener('click', function () { pickFinish(i); });
    swWrap.appendChild(b);
  });
  function pickFinish(i) {
    activeFinish = i;
    [].forEach.call(swWrap.children, function (c, n) { c.setAttribute('aria-checked', n === i ? 'true' : 'false'); });
    if (window.VOLTA) window.VOLTA.setFinish(i);
    document.querySelectorAll('.card__fin').forEach(function (grp) {
      [].forEach.call(grp.children, function (c, n) { c.setAttribute('aria-checked', n === i ? 'true' : 'false'); });
    });
    refreshCardImages();
    renderDockPrice();
  }

  /* ---------------- light + tilt ---------------- */
  var lt = document.getElementById('lightToggle'), ltTxt = document.getElementById('lightTxt');
  lt.addEventListener('click', function () {
    var on = lt.getAttribute('aria-checked') !== 'true';
    lt.setAttribute('aria-checked', on ? 'true' : 'false');
    ltTxt.textContent = on ? 'On' : 'Off';
    if (window.VOLTA) window.VOLTA.setLight(on);
  });

  var tilt = document.getElementById('tilt'), tiltVal = document.getElementById('tiltVal');
  tilt.addEventListener('input', function () {
    tiltVal.textContent = tilt.value + '°';
    if (window.VOLTA) window.VOLTA.setTilt(+tilt.value);
  });

  var dockPriceEl = document.getElementById('dockPrice');
  function renderDockPrice() { if (dockPriceEl) dockPriceEl.textContent = money(240 + (FINISH_UPCHARGE[activeFinish] || 0)); }

  /* ---------------- product cards ---------------- */
  var cardsWrap = document.getElementById('cards');
  var cardImgs = {};

  PRODUCTS.forEach(function (p) {
    var card = document.createElement('article');
    card.className = 'card';
    var finBtns = p.fin.map(function (fi) {
      return '<button type="button" role="radio" aria-checked="' + (fi === 0 ? 'true' : 'false') +
        '" aria-label="' + FINISHES[fi].name + '" title="' + FINISHES[fi].name + '" data-fin="' + fi + '" style="background:' + FINISHES[fi].swatch + '"></button>';
    }).join('');

    card.innerHTML =
      '<div class="card__media">' +
        '<span class="card__badge">' + p.badge + '</span>' +
        '<img alt="' + p.name + '" src="" data-prod="' + p.id + '">' +
      '</div>' +
      '<div class="card__body">' +
        '<div class="card__top"><span class="card__name">' + p.name + '</span><span class="card__price" data-price="' + p.id + '">' + money(p.price) + '</span></div>' +
        '<span class="card__sub">' + p.sub + '</span>' +
        '<div class="card__fin" role="radiogroup" aria-label="Finish for ' + p.name + '">' + finBtns + '</div>' +
        '<button class="btn btn--solid btn--wide card__add" data-add="' + p.id + '">Add to bag</button>' +
      '</div>';
    cardsWrap.appendChild(card);

    var img = card.querySelector('img');
    cardImgs[p.id] = img;
    var fin = 0;
    card.querySelectorAll('.card__fin button').forEach(function (b) {
      b.addEventListener('click', function () {
        fin = +b.dataset.fin;
        card.querySelectorAll('.card__fin button').forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
        paintCard(p, img, fin);
        var pr = card.querySelector('[data-price]');
        pr.textContent = money(p.price + (FINISH_UPCHARGE[fin] || 0));
        img.dataset.fin = fin;
      });
    });
    img.dataset.fin = 0;
    paintCard(p, img, 0);
  });

  function paintCard(p, img, fin) {
    if (window.VOLTA && window.VOLTA.capture) {
      try { img.src = window.VOLTA.capture(fin, { angle: p.angle, dist: p.id === 'pair' ? 1.60 : p.id === 'set' ? 1.42 : 1.38 }); return; } catch (e) {}
    }
    img.src = 'assets/' + p.id + '.png';
  }
  function refreshCardImages() {
    PRODUCTS.forEach(function (p) {
      var img = cardImgs[p.id];
      if (!img) return;
      paintCard(p, img, activeFinish);
      img.dataset.fin = activeFinish;
      var pr = document.querySelector('[data-price="' + p.id + '"]');
      if (pr) pr.textContent = money(p.price + (FINISH_UPCHARGE[activeFinish] || 0));
    });
  }

  /* ---------------- add to bag ---------------- */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-add]');
    if (!btn) return;
    var id = btn.dataset.add;
    var p = PRODUCTS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var img = cardImgs[id];
    var fin = img ? +(img.dataset.fin || 0) : 0;
    addToBag(p, fin);
    openDrawer();
  });

  function addToBag(p, fin) {
    var key = p.id + ':' + fin;
    var line = bag.filter(function (l) { return l.key === key; })[0];
    if (line) line.qty += 1;
    else bag.push({ key: key, id: p.id, name: p.name, fin: fin, price: p.price + (FINISH_UPCHARGE[fin] || 0), qty: 1 });
    persist(); renderBag(); popBag();
  }

  /* ---------------- bag rendering ---------------- */
  var cartBody = document.getElementById('cartBody');
  var cartFoot = document.getElementById('cartFoot');
  var bagCount = document.getElementById('bagCount');
  var bagBtn = document.getElementById('bagBtn');

  function totals() {
    var sub = bag.reduce(function (s, l) { return s + l.price * l.qty; }, 0);
    var ship = bag.length === 0 ? 0 : (sub >= SHIPPING_FREE_OVER ? 0 : SHIPPING);
    return { sub: sub, ship: ship, total: sub + ship, n: bag.reduce(function (s, l) { return s + l.qty; }, 0) };
  }

  function renderBag() {
    var t = totals();
    bagCount.textContent = t.n;
    if (!bag.length) {
      cartBody.innerHTML = '<div class="empty"><p>Your bag is empty</p><button class="btn btn--ghost" id="emptyShop">See the range</button></div>';
      cartFoot.innerHTML = '';
      var es = document.getElementById('emptyShop');
      if (es) es.addEventListener('click', function () { closeDrawer(); document.getElementById('buy').scrollIntoView({ behavior: 'smooth' }); });
      return;
    }
    cartBody.innerHTML = bag.map(function (l) {
      var f = FINISHES[l.fin] || FINISHES[0];
      return '<div class="li" data-key="' + l.key + '">' +
        '<div class="li__img"><img alt="" src="' + (cardImgs[l.id] ? cardImgs[l.id].src : '') + '"></div>' +
        '<div><div class="li__name">' + l.name + '</div>' +
        '<div class="li__var">' + f.name + ' finish</div>' +
        '<div class="li__qty"><button data-q="-1" aria-label="Decrease quantity">−</button><span>' + l.qty + '</span><button data-q="1" aria-label="Increase quantity">+</button></div></div>' +
        '<div><div class="li__price">' + money(l.price * l.qty) + '</div><button class="li__rm" data-rm="1">Remove</button></div>' +
        '</div>';
    }).join('');
    cartFoot.innerHTML =
      '<div class="totals">' +
        '<div><span>Subtotal</span><span>' + money(t.sub) + '</span></div>' +
        '<div><span>Shipping</span><span>' + (t.ship === 0 ? 'Free' : money(t.ship)) + '</span></div>' +
        '<div class="tot"><span>Total</span><span>' + money(t.total) + '</span></div>' +
      '</div>' +
      '<button class="btn btn--solid btn--wide" id="toCheckout">Checkout</button>' +
      '<p class="fine" style="margin-top:12px">Demo shop — no payment is taken.</p>';
    document.getElementById('toCheckout').addEventListener('click', showCheckout);
  }

  cartBody.addEventListener('click', function (e) {
    var row = e.target.closest('.li'); if (!row) return;
    var key = row.dataset.key;
    var line = bag.filter(function (l) { return l.key === key; })[0];
    if (!line) return;
    if (e.target.matches('[data-q]')) {
      line.qty += +e.target.dataset.q;
      if (line.qty < 1) bag = bag.filter(function (l) { return l.key !== key; });
      persist(); renderBag(); return;
    }
    if (e.target.matches('[data-rm]')) {
      bag = bag.filter(function (l) { return l.key !== key; });
      persist(); renderBag();
    }
  });

  function popBag() {
    bagBtn.classList.remove('is-pop');
    void bagBtn.offsetWidth;
    bagBtn.classList.add('is-pop');
  }

  /* ---------------- drawer ---------------- */
  var drawer = document.getElementById('drawer');
  var veil = document.getElementById('veil');
  var lastFocus = null;

  function openDrawer() {
    lastFocus = document.activeElement;
    veil.hidden = false;
    requestAnimationFrame(function () { veil.classList.add('is-on'); });
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    showBag();
    document.getElementById('drawerClose').focus();
  }
  function closeDrawer() {
    veil.classList.remove('is-on');
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
    setTimeout(function () { veil.hidden = true; }, 420);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  bagBtn.addEventListener('click', openDrawer);
  document.getElementById('drawerClose').addEventListener('click', closeDrawer);
  veil.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
    if (e.key === 'Tab' && drawer.classList.contains('is-open')) {
      var f = drawer.querySelectorAll('a,button,input,select,textarea,[tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  var vBag = document.getElementById('viewBag'), vCo = document.getElementById('viewCheckout'), vDone = document.getElementById('viewDone');
  var drawerTitle = document.getElementById('drawerTitle');
  function showBag() {
    vBag.hidden = false; vCo.hidden = true; vDone.hidden = true;
    drawerTitle.textContent = 'Bag';
    renderBag();
  }
  function showCheckout() {
    vBag.hidden = true; vCo.hidden = false; vDone.hidden = true;
    drawerTitle.textContent = 'Checkout';
    renderSummary();
    var first = document.getElementById('f-name');
    if (first) first.focus();
  }
  document.getElementById('coBack').addEventListener('click', showBag);

  function renderSummary() {
    var t = totals();
    document.getElementById('coSummary').innerHTML =
      '<div class="row"><span>' + t.n + ' item' + (t.n === 1 ? '' : 's') + '</span><span>' + money(t.sub) + '</span></div>' +
      '<div class="row"><span>Shipping</span><span>' + (t.ship === 0 ? 'Free' : money(t.ship)) + '</span></div>' +
      '<div class="row tot"><span>Total</span><span>' + money(t.total) + '</span></div>';
  }

  /* ---------------- checkout validation ---------------- */
  var form = document.getElementById('coForm');
  var rules = {
    name: function (v) { return v.trim().length >= 2 || 'Enter your full name'; },
    email: function (v) { return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.trim()) || 'Enter a valid email'; },
    address: function (v) { return v.trim().length >= 5 || 'Enter your street address'; },
    city: function (v) { return v.trim().length >= 2 || 'Enter your city'; },
    zip: function (v) { return v.trim().length >= 3 || 'Enter your postcode'; },
    country: function (v) { return !!v || 'Choose a country'; }
  };

  function validateField(input) {
    var rule = rules[input.name];
    if (!rule) return true;
    var res = rule(input.value);
    var field = input.closest('.field');
    var err = field.querySelector('.err');
    if (res === true) { field.classList.remove('is-bad'); if (err) err.textContent = ''; return true; }
    field.classList.add('is-bad'); if (err) err.textContent = res; return false;
  }
  form.querySelectorAll('input,select').forEach(function (input) {
    input.addEventListener('blur', function () { validateField(input); });
    input.addEventListener('input', function () {
      if (input.closest('.field').classList.contains('is-bad')) validateField(input);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = true, firstBad = null;
    form.querySelectorAll('input,select').forEach(function (input) {
      if (!validateField(input)) { ok = false; if (!firstBad) firstBad = input; }
    });
    if (!ok) { if (firstBad) firstBad.focus(); return; }

    var t = totals();
    var no = 'VLT-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    document.getElementById('orderNo').textContent = no;
    document.getElementById('doneSummary').textContent =
      t.n + ' item' + (t.n === 1 ? '' : 's') + ' · ' + money(t.total) + ' · ships in 3–5 working days · ' + form.country.value;
    bag = []; persist();
    vBag.hidden = true; vCo.hidden = true; vDone.hidden = false;
    drawerTitle.textContent = 'Order placed';
    bagCount.textContent = '0';
    form.reset();
    form.querySelectorAll('.field').forEach(function (f) { f.classList.remove('is-bad'); });
  });

  document.getElementById('doneClose').addEventListener('click', function () {
    closeDrawer();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------------- header state ---------------- */
  var hdr = document.getElementById('hdr');
  var lastY = 0;
  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    hdr.classList.toggle('is-stuck', y > 24);
    lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------- smooth anchors ---------------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id === '#' ) return;
      var el = document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* ---------------- boot ---------------- */
  renderBag();
  renderDockPrice();

  // When the 3D scene finishes a finish change, keep card prices in sync.
  document.addEventListener('volta:finish', function () { renderDockPrice(); });
})();
