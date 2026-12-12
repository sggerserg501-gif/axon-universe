(function () {
  function initVideoOrgans() {
    const box = document.getElementById('canvas-3d');
    if (!box) return;

    const btnPause = document.getElementById('toggle-pause');
    const btnXray = document.getElementById('toggle-xray');
    const btnFs = document.getElementById('toggle-fs');
    const btnDoctor = document.getElementById('btn-doctor');
    const camBtns = ['cam-front', 'cam-side', 'cam-top']
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const labelsLayer = document.getElementById('labels-layer');

    let currentSrc = '';
    let isPaused = false;
    let zoom = 1;
    let defaultPauseHTML = btnPause ? btnPause.innerHTML : '⏸ Пауза';

    // Сразу прячем старые кубики при загрузке страницы, чтобы они не мелькали
    const hideLegacy = () => {
      const oldCanvas = box.querySelector(':scope > canvas');
      if (oldCanvas) oldCanvas.style.display = 'none';
      if (window.GLB && window.GLB.div) window.GLB.div.style.display = 'none';
    };
    hideLegacy();

    // Мгновенный визуальный отклик (нажатие) для всех кнопок на странице
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      btn.classList.add('is-pressed');
      setTimeout(() => btn.classList.remove('is-pressed'), 180);
    }, true);

    // Фиксация кнопок ракурсов (Спереди / Сбоку / Сверху)
    camBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        camBtns.forEach((b) => b.classList.remove('is-fixed'));
        btn.classList.add('is-fixed');
      });
    });

    // Если пользователь начал крутить 3D-модель вручную — снимаем фиксацию ракурса
    box.addEventListener('pointerdown', () => {
      camBtns.forEach((b) => b.classList.remove('is-fixed'));
    });

    // Фиксация кнопки "Подробный режим"
    if (btnDoctor) {
      btnDoctor.addEventListener('click', () => {
        setTimeout(() => {
          const isDoc = document.body.classList.contains('doctor-mode') || btnDoctor.classList.contains('active');
          btnDoctor.classList.toggle('is-fixed', isDoc || !btnDoctor.classList.contains('is-fixed'));
        }, 20);
      });
    }

    // Фиксация кнопки "Прозрачность"
    if (btnXray) {
      btnXray.addEventListener('click', () => {
        setTimeout(() => {
          const active = btnXray.classList.contains('active') || !btnXray.classList.contains('is-fixed');
          btnXray.classList.toggle('is-fixed', active);
        }, 20);
      });
    }

    // Фиксация кнопки полного экрана
    if (btnFs) {
      document.addEventListener('fullscreenchange', () => {
        btnFs.classList.toggle('is-fixed', Boolean(document.fullscreenElement));
      });
    }

    if (btnFs && btnFs.parentElement && !document.getElementById('zoom-in-btn')) {
      const bar = btnFs.parentElement;
      const btnMinus = document.createElement('button');
      btnMinus.id = 'zoom-out-btn';
      btnMinus.className = btnFs.className;
      btnMinus.title = 'Уменьшить';
      btnMinus.textContent = '−';

      const btnPlus = document.createElement('button');
      btnPlus.id = 'zoom-in-btn';
      btnPlus.className = btnFs.className;
      btnPlus.title = 'Увеличить';
      btnPlus.textContent = '+';

      bar.insertBefore(btnMinus, btnFs);
      bar.insertBefore(btnPlus, btnFs);

      btnPlus.addEventListener('click', () => {
        if (currentSrc) {
          zoom = Math.min(2.5, +(zoom + 0.2).toFixed(2));
          video.style.transform = `scale(${zoom})`;
        }
      });

      btnMinus.addEventListener('click', () => {
        if (currentSrc) {
          zoom = Math.max(0.6, +(zoom - 0.2).toFixed(2));
          video.style.transform = `scale(${zoom})`;
        }
      });
    }

    const video = document.createElement('video');
    video.autoplay = true;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    Object.assign(video.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      objectFit: 'contain',
      background: 'transparent',
      mixBlendMode: 'lighten',
      display: 'none',
      zIndex: '2',
      pointerEvents: 'none',
      transition: 'transform 0.15s ease'
    });
    box.insertBefore(video, box.firstChild);

    // Бесшовный перезапуск без микрозадержки на стыке
    video.addEventListener('timeupdate', () => {
      if (video.duration && video.currentTime >= video.duration - 0.08) {
        video.currentTime = 0.02;
        if (!isPaused) video.play().catch(() => {});
      }
    });

    box.addEventListener('wheel', (e) => {
      if (!currentSrc) return;
      e.preventDefault();
      zoom = Math.max(0.6, Math.min(2.5, +(zoom + (e.deltaY < 0 ? 0.15 : -0.15)).toFixed(2)));
      video.style.transform = `scale(${zoom})`;
    }, { passive: false });

    function updatePauseButtonUI(paused) {
      if (!btnPause) return;
      btnPause.classList.toggle('is-fixed', paused);
      if (paused) {
        btnPause.textContent = '▶ Продолжить';
      } else {
        btnPause.innerHTML = defaultPauseHTML;
      }
    }

    if (btnPause) {
      btnPause.addEventListener('click', () => {
        if (currentSrc) {
          isPaused = !isPaused;
          if (isPaused) video.pause();
          else video.play().catch(() => {});
          updatePauseButtonUI(isPaused);
        } else {
          // Для 3D-режима (когда видео выключено) синхронизируем фиксацию через небольшую задержку
          setTimeout(() => {
            const paused3d = btnPause.classList.contains('active') || btnPause.textContent.includes('Пуск') || btnPause.textContent.includes('Продолж') || !btnPause.classList.contains('is-fixed');
            btnPause.classList.toggle('is-fixed', paused3d);
          }, 20);
        }
      });
    }

    function getTargetVideo() {
      const list = document.getElementById('section-list');
      const items = list ? Array.from(list.children) : [];
      const activeEl = items.find((el) => el.classList.contains('active')) || document.querySelector('#section-list .active');
      const activeIdx = activeEl ? items.indexOf(activeEl) : 0;
      const title = activeEl ? activeEl.textContent.toLowerCase() : '';

      const stages = Array.from(document.querySelectorAll('.stage-btn'));
      const activeStage = stages.findIndex((el) => el.classList.contains('active'));
      const isXray = btnXray && (btnXray.classList.contains('active') || btnXray.classList.contains('is-fixed'));

      // 1. Позвоночник
      if ((activeIdx === 0 || title.includes('позвоночник') || title.includes('spine') || title.includes('columna') || title.includes('wirbelsäule') || title.includes('脊柱')) && !isXray) {
        if (activeStage === 1) return 'spine_stage2.mp4?v=3';
        if (activeStage === 2) return 'spine_stage3.mp4?v=3';
        return 'spine.mp4?v=3';
      }

      // 9. Почки, 10. Печень, 11. Желудок
      if (activeIdx === 8 || title.includes('почк') || title.includes('kidney') || title.includes('riñon') || title.includes('nieren') || title.includes('肾')) return 'kidney.mp4?v=3';
      if (activeIdx === 9 || title.includes('печен') || title.includes('liver') || title.includes('hígado') || title.includes('leber') || title.includes('肝')) return 'liver.mp4?v=3';
      if (activeIdx === 10 || title.includes('желуд') || title.includes('stomach') || title.includes('estómago') || title.includes('magen') || title.includes('胃')) return 'stomach.mp4?v=3';

      // Остальные разделы — на стадии "Норма" без рентгена
      if (activeStage > 0 || isXray) return '';
      if (activeIdx === 1 || title.includes('головн') || title.includes('brain')) return 'brain.mp4?v=3';
      if (activeIdx === 2 || title.includes('нейрон') || title.includes('neuron')) return 'neuron.mp4?v=3';
      if (activeIdx === 3 || title.includes('сосуды мозга') || title.includes('vessels')) return 'vessels.mp4?v=3';
      if (activeIdx === 4 || title.includes('шейн') || title.includes('cervical')) return 'cervical.mp4?v=3';
      if (activeIdx === 5 || title.includes('сердц') || title.includes('heart')) return 'heart.mp4?v=4';
      if (activeIdx === 6 || title.includes('вен') || title.includes('veins')) return 'veins.mp4?v=3';
      if (activeIdx === 7 || title.includes('колен') || title.includes('knee') || title.includes('rodilla') || title.includes('knie') || title.includes('膝')) return 'knee.mp4?v=3';
      return '';
    }

    function syncVideo() {
      const target = getTargetVideo();
      const oldCanvas = box.querySelector(':scope > canvas');
      if (window.GLB && window.GLB.div) window.GLB.div.style.display = 'none';

      // Синхронизируем состояние кнопки Прозрачность, если она переключилась из main.js
      if (btnXray && btnXray.classList.contains('active')) {
        btnXray.classList.add('is-fixed');
      }

      if (target) {
        if (oldCanvas) oldCanvas.style.display = 'none';
        if (labelsLayer) labelsLayer.style.display = 'none';
        if (currentSrc !== target) {
          currentSrc = target;
          isPaused = false;
          zoom = 1;
          video.style.transform = 'scale(1)';
          updatePauseButtonUI(false);
          camBtns.forEach((b) => b.classList.remove('is-fixed'));

          if (target.startsWith('heart.mp4')) {
            video.style.filter = 'brightness(1.38) contrast(1.08)';
          } else if (target.startsWith('knee.mp4')) {
            video.style.filter = 'brightness(1.28) contrast(1.12)';
          } else {
            video.style.filter = 'none';
          }

          video.src = target;
          video.style.display = 'block';
          video.play().catch(() => {});
        }
      } else if (currentSrc) {
        currentSrc = '';
        isPaused = false;
        updatePauseButtonUI(false);
        video.pause();
        video.style.display = 'none';
        video.style.filter = 'none';
