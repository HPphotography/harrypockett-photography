/* Shared gallery slideshow + lightbox.
   Expects markup: .slide-wrapper > .slide > img, .slide-btn controls calling
   changeSlide(±1), and an optional #slideCounter element. */
(function () {
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide-wrapper .slide'));
  var wrapper = document.querySelector('.slide-wrapper');
  var counterEl = document.getElementById('slideCounter');
  if (!slides.length || !wrapper) return;

  var current = Math.max(0, slides.findIndex(function (s) { return s.classList.contains('active'); }));
  var lightbox, lbImg, lbCounter, lbClose, lbPrev, lbNext, lastFocus;

  function imgOf(i) { return slides[i].querySelector('img'); }

  function showSlide(index) {
    var n = slides.length;
    current = ((index % n) + n) % n;
    slides.forEach(function (slide, i) { slide.classList.toggle('active', i === current); });
    var text = (current + 1) + ' / ' + n;
    if (counterEl) counterEl.textContent = text;
    if (lightbox && !lightbox.hidden) updateLightbox(text);
  }

  function changeSlide(direction) { showSlide(current + direction); }

  // Kept global for the inline onclick handlers on the page buttons.
  window.showSlide = showSlide;
  window.changeSlide = changeSlide;

  /* ---------- Lightbox ---------- */
  function button(cls, label, html, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'lightbox-btn ' + cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = html;
    b.addEventListener('click', function (e) { e.stopPropagation(); onClick(); });
    return b;
  }

  function buildLightbox() {
    lightbox = document.createElement('div');
    lightbox.className = 'lightbox';
    lightbox.hidden = true;
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', 'Enlarged image');

    lbImg = document.createElement('img');
    lbImg.className = 'lightbox-img';
    lbImg.alt = '';
    lbImg.addEventListener('click', function (e) { e.stopPropagation(); });

    lbClose = button('lightbox-close', 'Close enlarged image', '&#10005;', closeLightbox);
    lbPrev = button('lightbox-prev', 'Previous image', '&#10094;', function () { changeSlide(-1); });
    lbNext = button('lightbox-next', 'Next image', '&#10095;', function () { changeSlide(1); });

    lbCounter = document.createElement('div');
    lbCounter.className = 'lightbox-counter';
    lbCounter.setAttribute('aria-live', 'polite');

    lightbox.appendChild(lbImg);
    lightbox.appendChild(lbPrev);
    lightbox.appendChild(lbNext);
    lightbox.appendChild(lbClose);
    lightbox.appendChild(lbCounter);

    // Clicking the dark backdrop (anything but the image/buttons) closes.
    lightbox.addEventListener('click', closeLightbox);

    // Swipe left/right on touch screens.
    var startX = null, startY = null;
    lightbox.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { startX = null; return; }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });
    lightbox.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      startX = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        e.preventDefault(); // suppress the synthetic click that would close the lightbox
        changeSlide(dx < 0 ? 1 : -1);
      }
    });

    document.body.appendChild(lightbox);
  }

  function updateLightbox(text) {
    var src = imgOf(current);
    lbImg.src = src.currentSrc || src.src;
    lbImg.alt = src.alt || '';
    lbCounter.textContent = text || ((current + 1) + ' / ' + slides.length);
  }

  function openLightbox() {
    if (!lightbox) buildLightbox();
    lastFocus = document.activeElement;
    lightbox.hidden = false;
    document.documentElement.classList.add('lightbox-open');
    updateLightbox();
    lbClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.documentElement.classList.remove('lightbox-open');
    // Return focus to where it was, unless that was a slide image (which may
    // now be hidden after navigating) — then use the current slide's image.
    var fromSlide = lastFocus && lastFocus.closest && lastFocus.closest('.slide');
    var target = (lastFocus && !fromSlide && document.contains(lastFocus) && lastFocus !== document.body)
      ? lastFocus : imgOf(current);
    if (target && target.focus) target.focus();
  }

  // Make each slide image an accessible "open enlarged view" control.
  slides.forEach(function (slide) {
    var img = slide.querySelector('img');
    if (!img) return;
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', (img.alt ? img.alt + ' — ' : '') + 'view larger');
    img.addEventListener('click', openLightbox);
    img.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(); }
    });
  });

  // Swipe on the inline slideshow too.
  (function () {
    var sx = null, sy = null;
    wrapper.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { sx = null; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    }, { passive: true });
    wrapper.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        e.preventDefault();
        changeSlide(dx < 0 ? 1 : -1);
      }
    });
  })();

  // Keyboard: arrows navigate (page and lightbox), Esc closes, Tab stays in the lightbox.
  document.addEventListener('keydown', function (e) {
    var open = lightbox && !lightbox.hidden;
    var t = e.target;
    if (!open && t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;

    if (e.key === 'ArrowLeft') { e.preventDefault(); changeSlide(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); changeSlide(1); }
    else if (open && (e.key === 'Escape' || e.key === 'Esc')) { e.preventDefault(); closeLightbox(); }
    else if (open && e.key === 'Tab') {
      var items = [lbPrev, lbNext, lbClose];
      var i = items.indexOf(document.activeElement);
      e.preventDefault();
      var next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i + 1) % items.length;
      items[next].focus();
    }
  });

  showSlide(current);
})();
