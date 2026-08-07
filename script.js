document.addEventListener('DOMContentLoaded', function() {
    const navLinks = document.querySelectorAll('.nav-menu a');

    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            const targetSection = document.querySelector(targetId);

            if (targetSection) {
                const headerHeight = document.querySelector('.header').offsetHeight;
                const sectionPosition = targetSection.offsetTop - headerHeight;
                window.scrollTo({
                    top: sectionPosition,
                    behavior: 'smooth'
                });
            }
        });
    });

    // --- Fullscreen gallery for all portfolio items ---
    const portfolioItems = document.querySelectorAll('.portfolio-item');

    // Image sets for each portfolio item (index 0 = first item)
    const imageSets = [
        { folder: 'object_1', files: ['object_1_miniature.jpg', 'object_1_foto_1.jpg', 'object_1_foto_2.jpg', 'object_1_foto_3.jpg', 'object_1_foto_4.jpg', 'object_1_foto_5.jpg'] },
        { folder: 'object_2', files: ['object_2_miniature.jpg', 'object_2_foto_1.jpg', 'object_2_foto_2.jpg', 'object_2_foto_3.jpg', 'object_2_foto_4.jpg', 'object_2_foto_5.jpg'] },
        { folder: 'object_3', files: ['object_3_miniature.jpg', 'object_3_foto_1.jpg', 'object_3_foto_2.jpg', 'object_3_foto_3.jpg', 'object_3_foto_4.jpg', 'object_3_foto_5.jpg'] },
        { folder: 'object_4', files: ['object_4_miniature.jpg', 'object_4_foto_1.jpg', 'object_4_foto_2.jpg', 'object_4_foto_3.jpg', 'object_4_foto_4.jpg', 'object_4_foto_5.jpg'] },
        { folder: 'object_5', files: ['object_5_miniature.jpg', 'object_5_foto_1.jpg', 'object_5_foto_2.jpg', 'object_5_foto_3.jpg', 'object_5_foto_4.jpg', 'object_5_foto_5.jpg'] },
        { folder: 'object_6', files: ['object_6_miniature.jpg', 'object_6_foto_1.jpg', 'object_6_foto_2.jpg', 'object_6_foto_3.jpg', 'object_6_foto_4.jpg', 'object_6_foto_5.jpg'] }
    ];

    let currentIndex = 0;
    let galleryOverlay = null;
    let currentImages = [];

    function openGallery(index, images) {
        currentIndex = index;
        currentImages = images;

        // Create overlay
        galleryOverlay = document.createElement('div');
        galleryOverlay.className = 'gallery-overlay';

        // Image counter (e.g. "3/6")
        const counter = document.createElement('div');
        counter.className = 'gallery-counter';

        // Back link (top-right corner)
        const backLink = document.createElement('a');
        backLink.className = 'gallery-back-link';
        backLink.href = '#portfolio';
        backLink.textContent = 'Вернуться к портфолио';
        backLink.addEventListener('click', function(e) {
            e.preventDefault();
            closeGallery();
        });

        // Close on click outside image area
        galleryOverlay.addEventListener('click', function(e) {
            if (e.target === galleryOverlay) {
                closeGallery();
            }
        });

        // Image element
        const img = document.createElement('img');
        img.className = 'gallery-image';
        img.alt = 'Фотография работы';

        // Prev button
        const prevBtn = document.createElement('button');
        prevBtn.className = 'gallery-nav-btn gallery-prev';
        prevBtn.innerHTML = '&#10094;';
        prevBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            navigate(-1);
        });

        // Next button
        const nextBtn = document.createElement('button');
        nextBtn.className = 'gallery-nav-btn gallery-next';
        nextBtn.innerHTML = '&#10095;';
        nextBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            navigate(1);
        });

        // Keyboard navigation
        function onKeyDown(e) {
            if (e.key === 'Escape') {
                closeGallery();
            } else if (e.key === 'ArrowLeft') {
                navigate(-1);
            } else if (e.key === 'ArrowRight') {
                navigate(1);
            }
        }
        document.addEventListener('keydown', onKeyDown);

        // Assemble
        galleryOverlay.appendChild(backLink);
        galleryOverlay.appendChild(counter);
        galleryOverlay.appendChild(prevBtn);
        galleryOverlay.appendChild(img);
        galleryOverlay.appendChild(nextBtn);
        document.body.appendChild(galleryOverlay);

        // Store cleanup
        galleryOverlay._cleanup = function() {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = '';
        };

        // Prevent background scrolling while gallery is open
        document.body.style.overflow = 'hidden';

        // Show current image
        showImage(currentIndex);

        // Animate in
        requestAnimationFrame(() => {
            galleryOverlay.classList.add('active');
        });
    }

    function showImage(index) {
        const img = galleryOverlay.querySelector('.gallery-image');
        const counter = galleryOverlay.querySelector('.gallery-counter');

        // Fade out current image before swapping
        img.classList.add('fading');

        setTimeout(function() {
            img.src = currentImages[index];
            img.classList.remove('fading');

            // Update counter
            counter.textContent = (index + 1) + ' / ' + currentImages.length;

            // Update button visibility
            const prevBtn = galleryOverlay.querySelector('.gallery-prev');
            const nextBtn = galleryOverlay.querySelector('.gallery-next');

            prevBtn.style.display = index === 0 ? 'none' : 'flex';
            nextBtn.style.display = index === currentImages.length - 1 ? 'none' : 'flex';
        }, 200);

        // Preload adjacent images for smoother navigation
        preloadAdjacent(index);
    }

    function preloadAdjacent(index) {
        [index - 1, index + 1].forEach(function(i) {
            if (i >= 0 && i < currentImages.length) {
                const pre = new Image();
                pre.src = currentImages[i];
            }
        });
    }

    function navigate(direction) {
        const newIndex = currentIndex + direction;
        if (newIndex >= 0 && newIndex < currentImages.length) {
            currentIndex = newIndex;
            showImage(currentIndex);
        }
    }

    function closeGallery() {
        if (galleryOverlay) {
            if (galleryOverlay._cleanup) {
                galleryOverlay._cleanup();
            }
            galleryOverlay.classList.remove('active');
            setTimeout(() => {
                if (galleryOverlay && galleryOverlay.parentNode) {
                    galleryOverlay.parentNode.removeChild(galleryOverlay);
                }
                galleryOverlay = null;
            }, 300);
        }
    }

    // Attach click handlers to all portfolio items (entire card is clickable)
    portfolioItems.forEach(function(el, idx) {
        if (idx < imageSets.length) {
            const set = imageSets[idx];
            const images = set.files.map(function(file) {
                return set.folder + '/' + file;
            });

            el.addEventListener('click', function(e) {
                e.preventDefault();
                openGallery(0, images);
            });
        }
    });
});
