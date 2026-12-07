/* Draw AI - Capacitor Android
 * Modo Calco AR + Foto a Boceto + Tutor paso a paso con voz (español).
 * Sin bundler: usa window.Capacitor inyectado por Capacitor.
 */

(function () {
  'use strict';

  // ---------- Splash seguro ----------
  // Nunca se queda congelada: try/catch + Promise.resolve + timeout de seguridad.
  function hideSplash() {
    try {
      var splash = document.getElementById('splash');
      if (splash) {
        splash.classList.add('hide');
        window.setTimeout(function () {
          try { if (splash && splash.parentNode) splash.parentNode.removeChild(splash); } catch (e) { /* noop */ }
        }, 500);
      }
    } catch (e) { /* noop */ }

    // Oculta el splash nativo si el plugin está presente; nunca rompe la app.
    try {
      var Cap = window.Capacitor;
      var SplashScreen = Cap && Cap.Plugins && Cap.Plugins.SplashScreen;
      if (SplashScreen && typeof SplashScreen.hide === 'function') {
        var r = SplashScreen.hide();
        if (r && typeof r.catch === 'function') r.catch(function () { /* noop */ });
      }
    } catch (e) { /* noop */ }
  }

  function safeSplashStart() {
    try {
      // Promise.resolve asegura asincronía segura y que cualquier error no congele el splash.
      Promise.resolve()
        .then(function () { /* inicialización no bloqueante */ })
        .catch(function (e) { console.error('[DrawAI] splash init', e); })
        .then(function () { try { hideSplash(); } catch (e) { /* noop */ } })
        .catch(function (e) { console.error('[DrawAI] splash hide', e); try { hideSplash(); } catch (_) {} });
    } catch (e) {
      console.error('[DrawAI] splash', e);
      try { hideSplash(); } catch (_) { /* noop */ }
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    try { safeSplashStart(); } catch (e) { try { hideSplash(); } catch (_) {} }
    try { initApp(); } catch (e) { console.error('[DrawAI] initApp', e); }
  });

  // Si algo falla antes, el splash igual se cierra.
  window.setTimeout(function () { try { hideSplash(); } catch (e) { /* noop */ } }, 3000);
  window.addEventListener('error', function () { try { hideSplash(); } catch (e) {} });
  window.addEventListener('unhandledrejection', function () { try { hideSplash(); } catch (e) {} });

  // ---------- Helpers ----------
  function $(id) { return document.getElementById(id); }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function capPlugin(name) {
    try {
      var Cap = window.Capacitor;
      return Cap && Cap.Plugins && Cap.Plugins[name] ? Cap.Plugins[name] : null;
    } catch (e) { return null; }
  }

  // ---------- Plantillas SVG integradas ----------
  var TEMPLATES = [
    { id: 'estrella', title: 'Estrella', file: 'templates/estrella.svg' },
    { id: 'corazon', title: 'Corazón', file: 'templates/corazon.svg' },
    { id: 'casa', title: 'Casa', file: 'templates/casa.svg' },
    { id: 'gato', title: 'Gato', file: 'templates/gato.svg' },
    { id: 'flor', title: 'Flor', file: 'templates/flor.svg' }
  ];

  function renderTemplateGrid(containerId, onPick) {
    var el = $(containerId);
    if (!el) return;
    el.innerHTML = '';
    TEMPLATES.forEach(function (t) {
      var card = document.createElement('div');
      card.className = 'template-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', 'Usar plantilla ' + t.title);
      var img = document.createElement('img');
      img.src = t.file;
      img.alt = t.title;
      img.loading = 'lazy';
      var span = document.createElement('span');
      span.textContent = t.title;
      card.appendChild(img);
      card.appendChild(span);
      card.addEventListener('click', function () { onPick(t); });
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(t); } });
      el.appendChild(card);
    });
  }

  // ---------- Estado global ----------
  var state = {
    stream: null,
    videoTrack: null,
    torchOn: false,
    locked: false,
    overlay: { x: 0, y: 0, zoom: 1, opacity: 70, src: null },
    drag: null,
    wakeLock: null
  };

  // ---------- Inicialización ----------
  function initApp() {
    initTabs();
    initAR();
    initSketch();
    initTutor();
    renderTemplateGrid('arTemplates', function (t) { setOverlaySrc(t.file); });
    renderTemplateGrid('sketchTemplates', function (t) { loadTemplateToCanvas(t.file); });
    applyOverlayTransform();
  }

  function initTabs() {
    var tabs = document.querySelectorAll('.tab');
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        var name = tab.getAttribute('data-tab');
        document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
        var panel = $('tab-' + name);
        if (panel) panel.classList.add('active');
      });
    });
  }

  // ---------- MODO CALCO AR ----------
  function initAR() {
    var video = $('camera');
    var overlay = $('overlay');
    if (video) {
      video.setAttribute('playsinline', 'true');
      video.setAttribute('muted', 'true');
      video.muted = true;
      video.autoplay = true;
    }

    var startBtn = $('startCamera');
    var stopBtn = $('stopCamera');
    var chooseBtn = $('chooseOverlay');
    var overlayInput = $('overlayInput');
    var opacity = $('opacity');
    var zoom = $('zoom');
    var lockBtn = $('lockBtn');
    var torchBtn = $('torchBtn');
    var resetBtn = $('resetOverlay');

    if (startBtn) startBtn.addEventListener('click', startCamera);
    if (stopBtn) stopBtn.addEventListener('click', stopCamera);
    if (chooseBtn && overlayInput) chooseBtn.addEventListener('click', function () { overlayInput.click(); });
    if (overlayInput) overlayInput.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (file) setOverlaySrc(URL.createObjectURL(file));
      overlayInput.value = '';
    });

    if (opacity) opacity.addEventListener('input', function () {
      state.overlay.opacity = clamp(parseInt(opacity.value, 10) || 0, 0, 100);
      var v = $('opacityValue'); if (v) v.textContent = state.overlay.opacity + '%';
      applyOverlayTransform();
    });

    if (zoom) zoom.addEventListener('input', function () {
      var z = clamp((parseInt(zoom.value, 10) || 100) / 100, 0.5, 4);
      state.overlay.zoom = z;
      var v = $('zoomValue'); if (v) v.textContent = z.toFixed(1) + 'x';
      applyOverlayTransform();
    });

    if (lockBtn) lockBtn.addEventListener('click', function () { setLocked(!state.locked); });
    if (torchBtn) torchBtn.addEventListener('click', function () { setTorch(!state.torchOn); });
    if (resetBtn) resetBtn.addEventListener('click', function () {
      if (state.locked) return;
      state.overlay.x = 0; state.overlay.y = 0; state.overlay.zoom = 1;
      if (zoom) zoom.value = '100';
      var v = $('zoomValue'); if (v) v.textContent = '1.0x';
      applyOverlayTransform();
    });

    // Arrastre con Pointer Events
    if (overlay) {
      overlay.addEventListener('pointerdown', onPointerDown);
      overlay.addEventListener('pointermove', onPointerMove);
      overlay.addEventListener('pointerup', onPointerUp);
      overlay.addEventListener('pointercancel', onPointerUp);
      overlay.addEventListener('dragstart', function (e) { e.preventDefault(); });
    }

    window.addEventListener('pagehide', stopCamera);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state.torchOn) setTorch(false);
    });
  }

  function onPointerDown(e) {
    if (state.locked) return;
    var overlay = $('overlay');
    if (!overlay) return;
    try { overlay.setPointerCapture(e.pointerId); } catch (_) {}
    state.drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, baseX: state.overlay.x, baseY: state.overlay.y };
  }

  function onPointerMove(e) {
    if (!state.drag || state.drag.id !== e.pointerId || state.locked) return;
    state.overlay.x = state.drag.baseX + (e.clientX - state.drag.startX);
    state.overlay.y = state.drag.baseY + (e.clientY - state.drag.startY);
    applyOverlayTransform();
  }

  function onPointerUp(e) {
    if (state.drag && state.drag.id === e.pointerId) {
      try { var overlay = $('overlay'); if (overlay) overlay.releasePointerCapture(e.pointerId); } catch (_) {}
      state.drag = null;
    }
  }

  function applyOverlayTransform() {
    var overlay = $('overlay');
    if (!overlay) return;
    var o = state.overlay;
    overlay.style.opacity = String(clamp(o.opacity, 0, 100) / 100);
    overlay.style.transform = 'translate(calc(-50% + ' + o.x + 'px), calc(-50% + ' + o.y + 'px)) scale(' + o.zoom + ')';
  }

  function hideARPreview() {
    var preview = $('arPreview');
    if (preview) {
      preview.style.display = 'none';
      if (preview.parentNode) preview.parentNode.removeChild(preview);
    }
  }

  function setOverlaySrc(src) {
    hideARPreview();
    var overlay = $('overlay');
    state.overlay.src = src;
    if (overlay) { overlay.src = src; overlay.style.display = 'block'; }
  }

  async function startCamera() {
    hideARPreview();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setARStatus('Cámara no disponible en este dispositivo.');
        return;
      }
      stopCamera();
      setARStatus('Solicitando permiso de cámara…');
      var constraints = {
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          aspectRatio: { ideal: 4 / 3 }
        }
      };
      var stream = await navigator.mediaDevices.getUserMedia(constraints);
      state.stream = stream;
      var video = $('camera');
      if (video) {
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.muted = true;
        video.style.display = 'block';
        try { await video.play(); } catch (e) { /* autoplay bloqueado; sigue */ }
      }
      state.videoTrack = stream.getVideoTracks()[0] || null;
      setARStatus('Cámara trasera activa. Arrastra la imagen y ajusta opacidad.');
    } catch (e) {
      console.error('[DrawAI] startCamera', e);
      stopCamera();
      setARStatus('No se pudo abrir la cámara. Revisa el permiso CAMERA.');
    }
  }

  function stopCamera() {
    try { if (state.videoTrack && state.torchOn) { try { state.videoTrack.applyConstraints({ advanced: [{ torch: false }] }); } catch (_) {} } } catch (_) {}
    state.torchOn = false;
    var torchBtn = $('torchBtn'); if (torchBtn) { torchBtn.setAttribute('aria-pressed', 'false'); torchBtn.textContent = 'Linterna'; }
    if (state.stream) {
      state.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
      state.stream = null; state.videoTrack = null;
    }
    var video = $('camera');
    if (video) {
      video.style.display = 'none';
      try { video.srcObject = null; } catch (_) {}
    }
  }

  async function setTorch(on) {
    try {
      if (!state.videoTrack) { setARStatus('Inicia la cámara para usar la linterna.'); return; }
      var caps = {};
      try { caps = state.videoTrack.getCapabilities ? state.videoTrack.getCapabilities() : {}; } catch (_) {}
      // Intenta torch; si no está disponible, no rompe.
      await state.videoTrack.applyConstraints({ advanced: [{ torch: !!on }] });
      state.torchOn = !!on;
    } catch (e) {
      console.warn('[DrawAI] torch', e);
      state.torchOn = !!on;
    }
    var torchBtn = $('torchBtn');
    if (torchBtn) { torchBtn.setAttribute('aria-pressed', state.torchOn ? 'true' : 'false'); torchBtn.textContent = state.torchOn ? 'Linterna ON' : 'Linterna'; }
  }

  async function setLocked(locked) {
    state.locked = !!locked;
    var btn = $('lockBtn');
    if (btn) { btn.setAttribute('aria-pressed', state.locked ? 'true' : 'false'); btn.textContent = state.locked ? 'Pantalla bloqueada' : 'Bloquear pantalla'; }

    // Bloquear orientación y mantener pantalla activa. Nunca rompe.
    try {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        if (state.locked) { await screen.orientation.lock('portrait'); } else { screen.orientation.unlock(); }
      }
    } catch (e) { /* noop */ }

    try {
      if (navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
        if (state.locked) {
          state.wakeLock = await navigator.wakeLock.request('screen');
        } else if (state.wakeLock) {
          await state.wakeLock.release(); state.wakeLock = null;
        }
      }
    } catch (e) { /* noop */ }
  }

  function setARStatus(msg) { var el = $('arStatus'); if (el) el.textContent = msg; }

  // ---------- FOTO A BOCETO ----------
  var MAX_DIM = 1200;

  function initSketch() {
    var chooseBtn = $('choosePhoto');
    var photoInput = $('photoInput');
    var applyBtn = $('applySketch');
    var download = $('downloadSketch');

    if (chooseBtn && photoInput) chooseBtn.addEventListener('click', function () { photoInput.click(); });
    if (photoInput) photoInput.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (file) loadImageFileToCanvas(file, $('sourceCanvas'), function () { photoToSketch(); });
      photoInput.value = '';
    });
    if (applyBtn) applyBtn.addEventListener('click', photoToSketch);
    if (download) download.addEventListener('click', function () {
      var canvas = $('sketchCanvas');
      if (!canvas) return;
      try { download.href = canvas.toDataURL('image/png'); } catch (e) { /* noop */ }
    });
  }

  function loadImageFileToCanvas(file, canvas, cb) {
    if (!canvas) return;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () { drawImageToCanvas(img, canvas); try { URL.revokeObjectURL(url); } catch (_) {} if (cb) cb(); };
    img.onerror = function () { try { URL.revokeObjectURL(url); } catch (_) {} };
    img.src = url;
  }

  function drawImageToCanvas(img, canvas) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    var scale = Math.min(1, MAX_DIM / w, MAX_DIM / h);
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  }

  function loadTemplateToCanvas(url) {
    var canvas = $('sketchCanvas');
    var source = $('sourceCanvas');
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      // Plantilla SVG lista para usar: se muestra en boceto y se puede calcar.
      drawImageToCanvas(img, canvas);
      // También la ponemos como imagen superpuesta en modo calco AR.
      setOverlaySrc(url);
    };
    img.onerror = function () { /* noop */ };
    img.src = url;
    if (source && source.width === 0) { source.width = 1; source.height = 1; }
  }

  // Filtro "foto a lápiz": escala de grises + inversión + desenfoque + color dodge.
  function photoToSketch() {
    var source = $('sourceCanvas');
    var out = $('sketchCanvas');
    if (!source || !out) return;
    var w = source.width, h = source.height;
    if (!w || !h) return;

    out.width = w; out.height = h;
    var sctx = source.getContext('2d', { willReadFrequently: true });
    var octx = out.getContext('2d', { willReadFrequently: true });
    var src = sctx.getImageData(0, 0, w, h).data;

    var n = w * h;
    var gray = new Float32Array(n);
    var inv = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var r = src[i * 4], g = src[i * 4 + 1], b = src[i * 4 + 2];
      var v = 0.299 * r + 0.587 * g + 0.114 * b;
      gray[i] = v; inv[i] = 255 - v;
    }

    var blurred = boxBlur(inv, w, h, 4);
    var outData = new Uint8ClampedArray(n * 4);

    for (var p = 0; p < n; p++) {
      var denom = 1 - (blurred[p] / 255);
      var dodge = 255;
      if (denom > 0.001) dodge = Math.min(255, gray[p] / denom);
      // Contraste suave para líneas de lápiz nítidas sobre papel blanco.
      var val = clamp((dodge - 128) * 1.12 + 128, 0, 255);
      outData[p * 4] = val;
      outData[p * 4 + 1] = val;
      outData[p * 4 + 2] = val;
      outData[p * 4 + 3] = 255;
    }

    octx.putImageData(new ImageData(outData, w, h), 0, 0);

    var download = $('downloadSketch');
    if (download) {
      try { download.href = out.toDataURL('image/png'); download.hidden = false; } catch (e) { /* noop */ }
    }
  }

  // Desenfoque de caja separable (horizontal + vertical).
  function boxBlur(src, w, h, radius) {
    var tmp = new Float32Array(src.length);
    var dst = new Float32Array(src.length);
    var r = radius | 0;
    if (r < 1) return src.slice ? src.slice(0) : new Float32Array(src);

    // Horizontal
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var sum = 0, count = 0;
        for (var k = -r; k <= r; k++) {
          var xx = clamp(x + k, 0, w - 1);
          sum += src[y * w + xx]; count++;
        }
        tmp[y * w + x] = sum / count;
      }
    }
    // Vertical
    for (var y2 = 0; y2 < h; y2++) {
      for (var x2 = 0; x2 < w; x2++) {
        var sum2 = 0, count2 = 0;
        for (var k2 = -r; k2 <= r; k2++) {
          var yy = clamp(y2 + k2, 0, h - 1);
          sum2 += tmp[yy * w + x2]; count2++;
        }
        dst[y2 * w + x2] = sum2 / count2;
      }
    }
    return dst;
  }

  // ---------- TUTOR PASO A PASO CON VOZ ----------
  var STEPS = [
    {
      key: 'Proporción',
      title: '1. Proporción',
      text: 'Proporción: antes de dibujar detalles, mide las relaciones entre partes. Coloca un rectángulo ligero alrededor del objeto y compara anchos y altos. ¿La mitad superior es igual que la inferior? ¿Los ojos están centrados? Usa líneas guía suaves. Tu objetivo es que la imagen tenga la misma proporción que el modelo, no perfección.'
    },
    {
      key: 'Silueta',
      title: '2. Silueta',
      text: 'Silueta: dibuja el contorno exterior con trazos sueltos y sin detallar. Busca la forma general: círculos, óvalos, triángulos y líneas rectas. No rellenes. Si algo no encaja, corrige la silueta antes de añadir nada. Una buena silueta se reconoce incluso sin detalles.'
    },
    {
      key: 'Detalles',
      title: '3. Detalles',
      text: 'Detalles: añade rasgos internos, texturas y bordes con líneas finas. Sigue los contornos de la silueta. Marca ojos, botones, vetas, pliegues o ventanas según el objeto. Trabaja de lo grande a lo pequeño. Borra líneas de construcción que ya no necesites.'
    },
    {
      key: 'Sombras',
      title: '4. Sombras',
      text: 'Sombras: decide de dónde viene la luz y sombrea el lado opuesto. Usa trazos cruzados suaves. Deja zonas claras donde incide la luz y zonas más oscuras donde hay poco. No rellenes todo; la textura del papel ayuda. Termina revisando proporción, silueta, detalles y sombras.'
    }
  ];

  var currentStep = 0;

  function initTutor() {
    renderSteps();
    renderStep();
    var prev = $('prevStep'), next = $('nextStep'), speak = $('speakStep'), speakAll = $('speakAll'), stop = $('stopSpeak');
    if (prev) prev.addEventListener('click', function () { currentStep = clamp(currentStep - 1, 0, STEPS.length - 1); renderStep(); });
    if (next) next.addEventListener('click', function () { currentStep = clamp(currentStep + 1, 0, STEPS.length - 1); renderStep(); });
    if (speak) speak.addEventListener('click', function () { speakText(STEPS[currentStep].text); });
    if (speakAll) speakAll.addEventListener('click', speakAllSteps);
    if (stop) stop.addEventListener('click', stopSpeaking);
  }

  function renderSteps() {
    var ol = $('stepsList'); if (!ol) return;
    ol.innerHTML = '';
    STEPS.forEach(function (s, i) {
      var li = document.createElement('li');
      li.textContent = s.title;
      if (i === currentStep) li.className = 'active';
      ol.appendChild(li);
    });
  }

  function renderStep() {
    var s = STEPS[currentStep];
    var badge = $('stepBadge'); if (badge) badge.textContent = 'Paso ' + (currentStep + 1) + ' de ' + STEPS.length;
    var title = $('stepTitle'); if (title) title.textContent = s.title;
    var text = $('stepText'); if (text) text.textContent = s.text;
    renderSteps();
  }

  async function speakText(text) {
    try { await stopSpeaking(); } catch (_) {}
    try {
      var TTS = capPlugin('TextToSpeech');
      if (TTS && typeof TTS.speak === 'function') {
        await TTS.speak({ text: text, lang: 'es-ES', rate: 1.0, pitch: 1.0, volume: 1.0 });
        return;
      }
    } catch (e) { console.error('[DrawAI] TTS native', e); }

    // Fallback web (no reemplaza el requisito nativo, pero no rompe).
    try {
      if ('speechSynthesis' in window) {
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'es-ES'; u.rate = 1.0; u.pitch = 1.0;
        window.speechSynthesis.speak(u);
      }
    } catch (e) { console.error('[DrawAI] TTS web', e); }
  }

  async function speakAllSteps() {
    await stopSpeaking();
    for (var i = 0; i < STEPS.length; i++) {
      currentStep = i; renderStep();
      await speakText(STEPS[i].text);
    }
  }

  async function stopSpeaking() {
    try {
      var TTS = capPlugin('TextToSpeech');
      if (TTS && typeof TTS.stop === 'function') { await TTS.stop(); }
    } catch (e) { /* noop */ }
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { /* noop */ }
  }

  // Exponer para depuración.
  window.DrawAI = { hideSplash: hideSplash, photoToSketch: photoToSketch, speakText: speakText, TEMPLATES: TEMPLATES };
})();
