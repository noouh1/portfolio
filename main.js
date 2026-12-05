(function(){
  document.documentElement.classList.add('js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* scroll reveal */
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function(el){ io.observe(el); });
  } else { items.forEach(function(el){ el.classList.add('in'); }); }

  /* pendulum */
  var hero = document.getElementById('hero');
  var tile = document.getElementById('tile');
  var line = document.getElementById('cordLine');
  var floor = document.getElementById('floor');
  var layerQ = document.getElementById('layerQ');
  var layerA = document.getElementById('layerA');
  var qText = document.getElementById('qText');
  var questions = ['NEED A .NET BACKEND?', 'NEED A SECURE API?', 'NEED CLEAN ARCHITECTURE?', 'NEED A REACT FRONTEND?'];
  var qi = 0, armed = true, halfQ = 0;
  var W = 0, H = 0, L = 0, px = 0, py = -34, tmax = 0.8, tsize = 104;
  var theta = 0, omega = 0, dragging = false, samples = [], visible = true;
  var w0 = 2 * Math.PI / 4.8;

  function measure() {
    var r = hero.getBoundingClientRect();
    W = r.width; H = r.height; px = W / 2; py = -34;
    tsize = tile.offsetWidth;
    var mobile = W < 720;
    L = H * (mobile ? 0.6 : 0.62);
    var amp = W * (mobile ? 0.5 : (W < 1100 ? 0.45 : 0.36));
    tmax = Math.asin(Math.min(0.92, amp / L));
    var keep = qText.textContent; halfQ = 0;
    questions.forEach(function(q){ qText.textContent = q; var rg = document.createRange(); rg.selectNodeContents(qText); halfQ = Math.max(halfQ, rg.getBoundingClientRect().width / 2); });
    qText.textContent = keep;
  }

  function place() {
    var s = Math.sin(theta), c = Math.cos(theta);
    var ax = px + L * s, ay = py + L * c;          /* cord end (top of tile ring) */
    var cx = ax + s * (tsize / 2 + 2), cy = ay + c * (tsize / 2 + 2);
    tile.style.transform = 'translate(' + (cx - tsize / 2) + 'px,' + (cy - tsize / 2) + 'px) rotate(' + (-theta) + 'rad)';
    line.setAttribute('x1', px); line.setAttribute('y1', py);
    line.setAttribute('x2', ax - s * 3); line.setAttribute('y2', ay - c * 3);
    floor.style.transform = 'translate(' + (cx - 110) + 'px,' + (H - 70) + 'px) scale(' + (0.7 + 0.3 * c) + ',1)';
    /* wipe boundary follows the cord, extended over the full height */
    var dx = ax - px, dy = ay - py;
    var xt = px + dx * ((0 - py) / dy), xb = px + dx * ((H - py) / dy);
    layerA.style.clipPath = 'polygon(0 0,' + xt + 'px 0,' + xb + 'px ' + H + 'px,0 ' + H + 'px)';
    layerQ.style.clipPath = 'polygon(' + xt + 'px 0,' + W + 'px 0,' + W + 'px ' + H + 'px,' + xb + 'px ' + H + 'px)';
    var xm = px + dx * ((H * 0.45 - py) / dy);
    if (xm > px + halfQ + 8 && armed && theta > 0) {
      armed = false; qi = (qi + 1) % questions.length; qText.textContent = questions[qi];
    } else if (theta < 0 && !armed) armed = true;
  }

  var last = 0;
  function frame(t) {
    var dt = Math.min(0.033, (t - last) / 1000 || 0.016); last = t;
    if (visible && !dragging) {
      var steps = 4, h = dt / steps;
      for (var i = 0; i < steps; i++) {
        var over = Math.abs(theta) > tmax * 1.04;
        var damp = over ? 1.1 : 0.02;
        var a = -w0 * w0 * Math.sin(theta) - damp * omega;
        var energy = 0.5 * omega * omega + w0 * w0 * (1 - Math.cos(theta));
        var target = w0 * w0 * (1 - Math.cos(tmax));
        if (!over && energy < target) a += (omega >= 0 ? 1 : -1) * 0.9;   /* gentle pump keeps it swinging */
        omega += a * h; theta += omega * h;
      }
      place();
    }
    requestAnimationFrame(frame);
  }

  function pointerTheta(e) {
    var r = hero.getBoundingClientRect();
    var x = e.clientX - r.left - px, y = e.clientY - r.top - py;
    var th = Math.atan2(x, y);
    return Math.max(-1.25, Math.min(1.25, th));
  }
  tile.addEventListener('pointerdown', function(e){
    dragging = true; samples = []; tile.setPointerCapture(e.pointerId); e.preventDefault();
  });
  tile.addEventListener('pointermove', function(e){
    if (!dragging) return;
    theta = pointerTheta(e); omega = 0;
    samples.push({ t: performance.now(), th: theta }); if (samples.length > 6) samples.shift();
    place();
  });
  function release(){
    if (!dragging) return; dragging = false;
    if (samples.length > 1) {
      var a = samples[0], b = samples[samples.length - 1], d = (b.t - a.t) / 1000;
      if (d > 0 && performance.now() - b.t < 120) omega = Math.max(-9, Math.min(9, (b.th - a.th) / d));
    }
  }
  tile.addEventListener('pointerup', release);
  tile.addEventListener('pointercancel', release);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function(es){ visible = es[0].isIntersecting; }, { threshold: 0 }).observe(hero);
  }
  window.addEventListener('resize', function(){ measure(); place(); });

  measure();
  if (reduce) {
    theta = 0; place();
    layerQ.style.clipPath = 'polygon(100% 0,100% 0,100% 100%,100% 100%)';
    layerA.style.clipPath = 'none';
    tile.style.cursor = 'default';
  } else {
    theta = -tmax; omega = 0; place();
    requestAnimationFrame(frame);
  }
})();
