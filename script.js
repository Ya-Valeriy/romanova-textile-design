document.addEventListener('DOMContentLoaded', function () {

    /* ===== Работы портфолио =====
       Каждая работа — объект_N, в котором 6 кадров:
       миниатюра + 5 фото. Подписей на слайдах нет — только фото. */
    const WORKS = [
        { id: 'object_1' },
        { id: 'object_2' },
        { id: 'object_3' },
        { id: 'object_4' },
        { id: 'object_5' },
        { id: 'object_6' }
    ];

    const IMAGE_DIR = 'portfolio/';
    const FRAMES = 6;
    const ALT_TEXT = 'Пример работы — текстиль для интерьера';
    const AUTOPLAY_INTERVAL = 4000;
    const TRANSITION_MS = 600;
    const DRAG_CLICK_THRESHOLD = 6;   // px: меньше — считается кликом, больше — драгом

    const track = document.getElementById('carousel-track');
    const carousel = document.getElementById('portfolio-carousel');
    if (!track || !carousel) return;

    const viewport = carousel.querySelector('.carousel-viewport');
    const prevBtn = carousel.querySelector('.carousel-prev');
    const nextBtn = carousel.querySelector('.carousel-next');
    const counterEl = carousel.querySelector('.carousel-counter');
    const progressEl = carousel.querySelector('.carousel-progress');

    /* Файлы одной работы: миниатюра + 5 фото */
    function sourcesFor(workIndex) {
        const id = WORKS[workIndex].id;
        const paths = [IMAGE_DIR + id + '_miniature.jpg'];
        for (let frame = 1; frame <= FRAMES - 1; frame += 1) {
            paths.push(IMAGE_DIR + id + '_foto_' + frame + '.jpg');
        }
        return paths;
    }

    /* Плоский список всех фото: 6 работ × 6 кадров = 36 слайдов */
    const slides = [];
    WORKS.forEach(function (work, workIndex) {
        sourcesFor(workIndex).forEach(function (src) {
            slides.push({ src: src });
        });
    });

    const total = slides.length;
    if (!total) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let isViewingPhoto = false;   // открыт полноэкранный просмотр

    let currentIndex = 0;         // индекс активного слайда, 0..total-1
    let busy = false;             // идёт анимация сдвига
    let autoplayTimer = null;
    let isHovering = false;

    /* ===== Раскладка: клоны до и после списка для бесшовной прокрутки ===== */
    function buildSlides() {
        // заглушки разметки заменяем настоящими слайдами
        track.innerHTML = '';

        const edge = Math.min(total, 3);
        for (let i = total - edge; i < total; i += 1) {
            track.appendChild(makeSlide(slides[i].src, true));
        }
        slides.forEach(function (slide) {
            track.appendChild(makeSlide(slide.src, false));
        });
        for (let i = 0; i < edge; i += 1) {
            track.appendChild(makeSlide(slides[i].src, true));
        }
    }

    function makeSlide(src, isClone) {
        const el = document.createElement('div');
        el.className = 'carousel-slide';
        if (isClone) {
            el.setAttribute('aria-hidden', 'true');
        }

        const img = document.createElement('img');
        img.src = src;
        img.alt = isClone ? '' : ALT_TEXT;
        img.loading = 'lazy';
        img.draggable = false;

        el.appendChild(img);
        return el;
    }

    /* ===== Метрики ленты ===== */
    function gapWidth() {
        return parseFloat(getComputedStyle(track).columnGap) || 20;
    }

    function stepWidth() {
        const first = track.querySelector('.carousel-slide');
        if (!first) return 0;
        return first.getBoundingClientRect().width + gapWidth();
    }

    /* Индекс реестра в DOM: клоны слева + реальные слайды */
    function edgeCount() {
        return Math.min(total, 3);
    }

    function realSlideElements() {
        return track.querySelectorAll('.carousel-slide:not([aria-hidden])');
    }

    /* ===== Отрисовка состояния ===== */
    function setTrackTransition(enabled) {
        track.style.transition = enabled
            ? 'transform ' + TRANSITION_MS + 'ms cubic-bezier(0.25, 0.1, 0.25, 1)'
            : 'none';
    }

    function showActive(index) {
        const real = realSlideElements();
        if (real[index]) {
            real[index].classList.add('centered');
        }
        counterEl.textContent = (index + 1) + ' / ' + total;
    }

    /* offset — промежуточный сдвиг в px во время перетаскивания */
    function applyTransform(offset) {
        const position = edgeCount() + currentIndex;
        const base = -position * stepWidth();
        track.style.transform = 'translateX(' + (base + (offset || 0)) + 'px)';
    }

    function render(animate) {
        setTrackTransition(animate && !reducedMotion);
        applyTransform(0);
        showActive(currentIndex);
    }

    /* ===== Автопрокрутка ===== */
    function startAutoPlay() {
        stopAutoPlay();
        if (reducedMotion) return;
        autoplayTimer = setInterval(function () {
            if (isHovering || document.hidden || isViewingPhoto) return;
            advance(1);
        }, AUTOPLAY_INTERVAL);
    }

    function stopAutoPlay() {
        if (autoplayTimer) {
            clearInterval(autoplayTimer);
            autoplayTimer = null;
        }
    }

    /* ===== Прогресс-бар ===== */
    function restartProgress(paused) {
        if (reducedMotion) return;
        progressEl.classList.remove('animating');
        void progressEl.offsetWidth;
        progressEl.classList.add('animating');
        progressEl.classList.toggle('paused', Boolean(paused));
    }

    function pauseProgress() {
        progressEl.classList.add('paused');
    }

    /* ===== Переход на один слайд ===== */
    function advance(direction) {
        if (busy) return;
        busy = true;
        restartProgress(false);

        const current = currentIndex;
        const destination = current + direction;

        currentIndex = ((destination % total) + total) % total;
        render(true);

        window.setTimeout(function () {
            busy = false;
            if (destination < 0 || destination >= total) {
                // лента стоит на клоне — телепортируем на реальный слайд без анимации
                render(false);
                void track.offsetWidth;
                render(true);
            }
            preloadAround(currentIndex);
            restartProgress(isHovering);
        }, TRANSITION_MS + 40);
    }

    function goTo(direction) {
        if (busy) return;
        advance(direction);
    }

    /* ===== Предзагрузка соседних кадров ===== */
    const preloaded = {};

    function preloadAround(index) {
        [-2, -1, 1, 2].forEach(function (offset) {
            const realIndex = ((index + offset) % total + total) % total;
            const src = slides[realIndex].src;
            if (preloaded[src]) return;
            preloaded[src] = true;
            const pre = new Image();
            pre.src = src;
        });
    }

    /* ===== Перетаскивание ленты: мышь и палец ===== */
    let drag = null;          // { pointerId, startX, deltaX, startTime, moved }
    let suppressClick = false; // клик сразу после перетаскивания не открывает фото

    function blockClickOnce() {
        suppressClick = true;
        window.setTimeout(function () { suppressClick = false; }, 250);
    }

    function blurButtons() {
        const active = document.activeElement;
        if (active && active.classList && active.classList.contains('carousel-arrow')) {
            active.blur();
        }
    }

    function clampOffset(delta) {
        // сколько px ленту можно утащить влево/вправо, не оголяя края
        const capacity = (edgeCount() + total - 1) * stepWidth();
        return Math.max(-capacity, Math.min(capacity, delta));
    }

    function pointerDown(clientX, pointerId) {
        if (busy) return;
        if (isViewingPhoto) return;
        drag = {
            pointerId: pointerId,
            startX: clientX,
            lastX: clientX,
            deltaX: 0,
            startTime: Date.now(),
            moved: false
        };
        isHovering = true;
        pauseProgress();
        blurButtons();
    }

    function pointerMove(clientX) {
        if (!drag) return;
        drag.deltaX = clientX - drag.startX;

        // если ближайшая точка отпрыгнула далеко — событие пришло с отрывом, не тянем ленту
        if (Math.abs(drag.deltaX - (drag.lastX - drag.startX)) > 120) {
            drag.startX = clientX;
            drag.deltaX = 0;
        }
        drag.lastX = clientX;

        if (!drag.moved && Math.abs(drag.deltaX) > DRAG_CLICK_THRESHOLD) {
            drag.moved = true;
            track.classList.add('dragging');
        }
        if (!drag.moved) return;

        setTrackTransition(false);
        applyTransform(clampOffset(drag.deltaX));
    }

    function pointerUp() {
        if (!drag) return;
        const { deltaX, startTime, moved } = drag;
        drag = null;
        track.classList.remove('dragging');
        isHovering = false;

        if (!moved) {
            restartProgress(false);
            return;
        }

        // лента была протянута — следующий клик не должен открывать фото
        blockClickOnce();

        const duration = Date.now() - startTime;
        const velocity = deltaX / Math.max(duration, 1);   // px/мс
        let direction = 0;

        if (Math.abs(deltaX) > stepWidth() * 0.25 || Math.abs(velocity) > 0.5) {
            direction = deltaX < 0 ? 1 : -1;
        }

        if (direction !== 0) {
            advance(direction);
        } else {
            // возврат на текущий слайд, если протянули слишком мало
            render(true);
            restartProgress(false);
        }
    }

    /* Перетаскивание мышью */
    viewport.addEventListener('mousedown', function (e) {
        if (e.button !== 0) return;
        e.preventDefault();             // чтобы не выделялся текст и не тянулась картинка
        pointerDown(e.clientX, 'mouse');
    });

    window.addEventListener('mousemove', function (e) {
        if (!drag || drag.pointerId !== 'mouse') return;
        e.preventDefault();
        pointerMove(e.clientX);
    });

    window.addEventListener('mouseup', function () {
        if (!drag || drag.pointerId !== 'mouse') return;
        pointerUp();
    });

    /* Свайп пальцем: лента следует за пальцем, страница при этом не прокручивается */
    viewport.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        pointerDown(e.touches[0].clientX, e.touches[0].identifier);
    }, { passive: true });

    viewport.addEventListener('touchmove', function (e) {
        if (!drag) return;
        pointerMove(e.touches[0].clientX);
        if (drag && drag.moved) e.preventDefault();
    }, { passive: false });

    viewport.addEventListener('touchend', pointerUp);
    viewport.addEventListener('touchcancel', pointerUp);

    /* ===== Полноэкранный просмотр по клику на фото ===== */
    let lightbox = null;
    let lightboxIndex = 0;
    let savedScrollY = 0;

    function createLightbox() {
        const overlay = document.createElement('div');
        overlay.className = 'lightbox';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Просмотр фотографии в полном экране');

        overlay.innerHTML =
            '<button class="lightbox-close" type="button" aria-label="Закрыть">&#10005;</button>' +
            '<button class="lightbox-nav lightbox-prev" type="button" aria-label="Предыдущее фото">&#10094;</button>' +
            '<img class="lightbox-image" alt="">' +
            '<button class="lightbox-nav lightbox-next" type="button" aria-label="Следующее фото">&#10095;</button>' +
            '<div class="lightbox-counter" aria-hidden="true"></div>';

        const img = overlay.querySelector('.lightbox-image');
        const counter = overlay.querySelector('.lightbox-counter');
        const prev = overlay.querySelector('.lightbox-prev');
        const next = overlay.querySelector('.lightbox-next');

        overlay.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
        prev.addEventListener('click', function () { lightboxStep(-1); });
        next.addEventListener('click', function () { lightboxStep(1); });

        /* клик по фону (но не по самой фотографии) закрывает просмотр */
        overlay.addEventListener('click', function (e) {
            if (e.target === overlay) closeLightbox();
        });

        function onKeyDown(e) {
            if (e.key === 'Escape') {
                closeLightbox();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                lightboxStep(-1);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                lightboxStep(1);
            }
        }
        document.addEventListener('keydown', onKeyDown);

        overlay._img = img;
        overlay._counter = counter;
        overlay._cleanup = function () {
            document.removeEventListener('keydown', onKeyDown);
        };

        document.body.appendChild(overlay);
        return overlay;
    }

    function showLightboxImage(index) {
        lightboxIndex = ((index % total) + total) % total;
        lightbox._img.src = slides[lightboxIndex].src;
        lightbox._img.alt = ALT_TEXT;
        lightbox._counter.textContent = (lightboxIndex + 1) + ' / ' + total;
    }

    function lightboxStep(direction) {
        showLightboxImage(lightboxIndex + direction);
    }

    function openLightbox(index) {
        if (!lightbox) lightbox = createLightbox();

        savedScrollY = window.scrollY;
        document.body.classList.add('lightbox-open');
        document.body.style.top = -savedScrollY + 'px';
        lightbox.classList.add('open');

        // до первого показа окно не должно анимировать появление фотографии
        lightbox.classList.add('no-transition');
        showLightboxImage(index);
        lightbox._img.offsetWidth;
        window.requestAnimationFrame(function () {
            lightbox.classList.remove('no-transition');
        });

        isViewingPhoto = true;
        stopAutoPlay();
    }

    function closeLightbox() {
        if (!lightbox) return;
        lightbox.classList.remove('open');
        document.body.classList.remove('lightbox-open');
        document.body.style.top = '';
        window.scrollTo(0, savedScrollY);
        isViewingPhoto = false;
        isHovering = false;
        const closing = lightbox;
        closing._cleanup();
        lightbox = null;

        // даём окну погаснуть, затем убираем из DOM
        window.setTimeout(function () {
            closing.remove();
        }, reducedMotion ? 0 : 250);
    }

    /* Клик по фотографии: открыть её в полном экране.
       Срабатывает только если это не было перетаскивание. */
    viewport.addEventListener('click', function (e) {
        if (drag) return;
        if (suppressClick) {
            suppressClick = false;
            return;
        }
        const slide = e.target.closest('.carousel-slide');
        if (!slide) return;

        const real = realSlideElements();
        const index = Array.prototype.indexOf.call(real, slide);
        openLightbox(index >= 0 ? index : currentIndex);
    });

    /* ===== События карусели ===== */
    prevBtn.addEventListener('click', function () {
        goTo(-1);
    });

    nextBtn.addEventListener('click', function () {
        goTo(1);
    });

    carousel.addEventListener('mouseenter', function () {
        isHovering = true;
        pauseProgress();
    });

    carousel.addEventListener('mouseleave', function () {
        if (drag) return;
        isHovering = false;
        restartProgress(false);
    });

    carousel.addEventListener('focusin', pauseProgress);
    carousel.addEventListener('focusout', function () {
        if (!carousel.contains(document.activeElement)) restartProgress(false);
    });

    /* Клавиатура: карусель ловит стрелки, когда на ней фокус */
    carousel.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            goTo(-1);
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            goTo(1);
        }
    });

    /* Пересчёт ширины при изменении окна: без анимации, без «прыжка» */
    let resizeTimer = null;
    window.addEventListener('resize', function () {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(function () {
            render(false);
            void track.offsetWidth;
            render(true);
        }, 120);
    });

    document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
            pauseProgress();
        } else {
            restartProgress(isHovering);
        }
    });

    /* ===== Запуск ===== */
    buildSlides();
    render(false);
    preloadAround(0);
    preloadAround(1);
    startAutoPlay();
    restartProgress(false);
});