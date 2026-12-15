(function () {
  const viewport = document.getElementById('viewport-container');
  const canvasBox = document.getElementById('canvas-3d');
  const labelsBox = document.getElementById('labels-layer');
  if (!viewport || !canvasBox) return;

  viewport.style.touchAction = 'none';
  viewport.style.overflow = 'hidden';

  [canvasBox, labelsBox].forEach((el) => {
    if (!el) return;
    el.style.transformOrigin = 'center center';
    el.style.willChange = 'transform';
  });
  canvasBox.style.cursor = 'grab';

  let scale = 1;
  let tx = 0;
  let ty = 0;

  const MIN_SCALE = 0.85;
  const MAX_SCALE = 4.5;

  const pointers = new Map();
  let isPanning = false;
  let panStartX = 0;
  let panStartY = 0;
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let lastTapTime = 0;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function clampPosition() {
    const rect = viewport.getBoundingClientRect();
    const limitFactor = Math.max(0.35, scale - 0.55);
    const maxX = rect.width * limitFactor * 0.8;
    const maxY = rect.height * limitFactor * 0.8;
    tx = clamp(tx, -maxX, maxX);
    ty = clamp(ty, -maxY, maxY);
  }

  function render(smooth) {
    const tr = smooth ? 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
    const val = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    [canvasBox, labelsBox].forEach((el) => {
      if (!el) return;
      el.style.transition = tr;
      el.style.transform = val;
    });
  }

  function setZoom(nextScale, smooth) {
    scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    clampPosition();
    render(smooth);
  }

  function resetView() {
    scale = 1;
    tx = 0;
    ty = 0;
    render(true);
  }

  function getDistance(p1, p2) {
    return Math.hypot(p1.x - p2.x, p1.y - p2.y);
  }

  viewport.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, .camera-toolbar, .stage-selector')) return;

    viewport.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1) {
      const now = Date.now();
      if (now - lastTapTime < 280) {
        resetView();
        lastTapTime = 0;
        isPanning = false;
        return;
      }
      lastTapTime = now;
      isPanning = true;
      panStartX = e.clientX - tx;
      panStartY = e.clientY - ty;
      canvasBox.style.cursor = 'grabbing';
    } else if (pointers.size === 2) {
      isPanning = false;
      const [p1, p2] = Array.from(pointers.values());
      pinchStartDist = getDistance(p1, p2);
      pinchStartScale = scale;
    }
  });

  viewport.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1 && isPanning) {
      tx = e.clientX - panStartX;
      ty = e.clientY - panStartY;
      clampPosition();
      render(false);
    } else if (pointers.size === 2) {
      const [p1, p2] = Array.from(pointers.values());
      const dist = getDistance(p1, p2);
      if (pinchStartDist > 0) {
        setZoom(pinchStartScale * (dist / pinchStartDist), false);
      }
    }
  });

  function releasePointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      isPanning = false;
      pinchStartDist = 0;
      canvasBox.style.cursor = 'grab';
    } else if (pointers.size === 1) {
      const [rem] = Array.from(pointers.values());
      isPanning = true;
      panStartX = rem.x - tx;
      panStartY = rem.y - ty;
    }
  }

  viewport.addEventListener('pointerup', releasePointer);
  viewport.addEventListener('pointercancel', releasePointer);

  viewport.addEventListener('wheel', (e) => {
    if (e.target.closest('button, .camera-toolbar, .stage-selector')) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 1.14 : 0.88;
    setZoom(scale * step, false);
  }, { passive: false });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;

    const label = (btn.textContent || '').trim();
    if (label === '+' || btn.id.includes('zoom-in')) {
      e.stopImmediatePropagation();
      setZoom(scale * 1.25, true);
      return;
    }
    if (label === '-' || label === '−' || btn.id.includes('zoom-out')) {
      e.stopImmediatePropagation();
      setZoom(scale * 0.8, true);
      return;
    }

    if (btn.closest('.section-list, .stage-selector') || btn.id === 'cam-front') {
      resetView();
    }
  }, true);

  window.AtlasViewport = {
    reset: resetView,
    focus: function (targetScale, offsetX, offsetY) {
      scale = clamp(targetScale || 1.6, MIN_SCALE, MAX_SCALE);
      tx = offsetX || 0;
      ty = offsetY || 0;
      clampPosition();
      render(true);
    }
  };
})();
