/* ==========================================================================
   uamo — Interactive Engine
   - Hover-expanding center-out pill header (with touch support)
   - Custom dot cursor
   - Slower, lush parallax slide transition (1.55s)
   - 3-film cycle with A Proper Picture dual-still switching after full pass
   - Dedicated film.html page renderer
   ========================================================================== */

(function () {
  "use strict";

  const films = window.UAMO_FILMS || [];
  const page = document.body.getAttribute("data-page") || "home";
  const base = document.body.getAttribute("data-base") || ".";
  const SLIDE_DURATION_MS = 8500;

  function assetUrl(src) {
    return src && src.startsWith("./") ? `${base}/${src.slice(2)}` : src;
  }

  /* ------------------------------------------------------------------------
     1. Custom Dot Cursor
     ------------------------------------------------------------------------ */
  function initCustomCursor() {
    if (window.matchMedia("(hover: none), (pointer: coarse)").matches) return;

    const cursor = document.createElement("div");
    cursor.className = "custom-cursor";
    cursor.setAttribute("aria-hidden", "true");
    document.body.appendChild(cursor);
    document.body.classList.add("has-custom-cursor");

    let targetX = -100;
    let targetY = -100;
    let curX = -100;
    let curY = -100;
    let visible = false;

    window.addEventListener(
      "mousemove",
      (e) => {
        targetX = e.clientX - 5;
        targetY = e.clientY - 5;
        if (!visible) {
          curX = targetX;
          curY = targetY;
          visible = true;
          cursor.classList.add("is-visible");
        }
        const overInteractive = Boolean(
          e.target && e.target.closest("a, button, [role='button']")
        );
        const onHeader = Boolean(e.target && e.target.closest(".top-header"));
        cursor.classList.toggle("is-hovering", overInteractive);
        cursor.classList.toggle("is-on-header", onHeader);
      },
      { passive: true }
    );

    document.addEventListener("mouseleave", () => {
      visible = false;
      cursor.classList.remove("is-visible");
    });

    function tick() {
      curX += (targetX - curX) * 0.28;
      curY += (targetY - curY) * 0.28;
      const scale = cursor.classList.contains("is-hovering") ? 1.25 : 1;
      cursor.style.transform = `translate3d(${curX}px, ${curY}px, 0) scale(${scale})`;
      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     2. Header Expand Support on Touch Devices
     ------------------------------------------------------------------------ */
  function initHeaderTouch() {
    const header = document.querySelector(".top-header");
    const logo = document.querySelector(".header-logo");
    if (!header || !logo) return;

    const isTouch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
    if (isTouch) {
      logo.addEventListener("click", (e) => {
        if (!header.classList.contains("is-expanded")) {
          e.preventDefault();
          header.classList.add("is-expanded");
        }
      });
      document.addEventListener("click", (e) => {
        if (!header.contains(e.target)) {
          header.classList.remove("is-expanded");
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     3. Shared Modal (Trailer / Get Updates)
     ------------------------------------------------------------------------ */
  const modal = document.getElementById("uamo-modal");
  const modalTitle = document.getElementById("uamo-modal-title");
  const modalBody = document.getElementById("uamo-modal-body");
  const modalClose = document.getElementById("uamo-modal-close");

  function openModal(title, htmlContent) {
    if (!modal || !modalTitle || !modalBody) return;
    modalTitle.textContent = title;
    modalBody.innerHTML = htmlContent;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
  }

  if (modalClose) modalClose.addEventListener("click", closeModal);
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  /* ------------------------------------------------------------------------
     4. HOME PAGE: Slower 3-Film Carousel + Still Cycling + Progress Bar
     ------------------------------------------------------------------------ */
  if (page === "home" && films.length) {
    const viewport = document.getElementById("slides-viewport");
    const dotsWrap = document.getElementById("pagination-dots");
    const titleBlock = document.getElementById("film-title-block");
    const titleLink = document.getElementById("film-title-link");
    const titleEl = document.getElementById("film-title");
    const yearEl = document.getElementById("film-year");
    const progressFill = document.getElementById("cycle-progress-fill");

    const params = new URLSearchParams(window.location.search);
    const requestedSlug = params.get("film");
    let currentIndex = Math.max(
      0,
      films.findIndex((f) => f.slug === requestedSlug)
    );
    let isTransitioning = false;
    let cycleStart = performance.now();

    const shownFilms = new Set([currentIndex]);
    const stillVariantIndex = new Array(films.length).fill(0);

    const slideEls = films.map((film, idx) => {
      const slide = document.createElement("div");
      slide.className = "slide" + (idx === currentIndex ? " is-active" : "");
      slide.setAttribute("aria-hidden", idx === currentIndex ? "false" : "true");

      const inset = document.createElement("div");
      inset.className = "slide-inset";

      const img = document.createElement("img");
      img.className = "slide-img";
      img.src = film.stills[0];
      img.alt = `${film.title} (${film.year}) — film still`;
      img.style.objectPosition = film.stillPos || "50% 50%";
      img.loading = idx === currentIndex ? "eager" : "lazy";

      inset.appendChild(img);
      slide.appendChild(inset);
      viewport.appendChild(slide);

      if (idx !== currentIndex && typeof gsap !== "undefined") {
        gsap.set(slide, { xPercent: 100 });
      } else if (idx !== currentIndex) {
        slide.style.transform = "translateX(100%)";
      }

      return { slide, inset, img };
    });

    const dotButtons = films.map((film, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "page-dot" + (idx === currentIndex ? " is-active" : "");
      btn.setAttribute("aria-label", `Show ${film.title}`);
      btn.setAttribute("aria-current", idx === currentIndex ? "true" : "false");
      btn.addEventListener("click", () => goToFilm(idx));
      dotsWrap.appendChild(btn);
      return btn;
    });

    function applyFilmContent(film) {
      document.documentElement.style.setProperty("--film-color", film.color);
      if (titleEl) titleEl.textContent = film.title;
      if (yearEl) yearEl.textContent = film.year;
      if (titleLink) titleLink.href = `./films/${encodeURIComponent(film.slug)}/`;
    }

    function updateDots(activeIdx) {
      dotButtons.forEach((btn, idx) => {
        const active = idx === activeIdx;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-current", active ? "true" : "false");
      });
    }

    function restartProgressBar() {
      cycleStart = performance.now();
      if (progressFill) progressFill.style.transform = "scaleX(0)";
    }

    function goToFilm(nextIdx) {
      if (nextIdx === currentIndex || isTransitioning) return;
      const total = films.length;
      const targetIdx = ((nextIdx % total) + total) % total;
      const dir =
        targetIdx > currentIndex ||
        (currentIndex === total - 1 && targetIdx === 0)
          ? 1
          : -1;

      const prev = slideEls[currentIndex];
      const next = slideEls[targetIdx];
      const nextFilm = films[targetIdx];

      // Cycle A Proper Picture's 2nd still once all films have been shown
      if (shownFilms.size >= films.length && nextFilm.stills.length > 1) {
        stillVariantIndex[targetIdx] =
          (stillVariantIndex[targetIdx] + 1) % nextFilm.stills.length;
        next.img.src = nextFilm.stills[stillVariantIndex[targetIdx]];
      }
      shownFilms.add(targetIdx);

      isTransitioning = true;
      updateDots(targetIdx);
      restartProgressBar();

      if (titleBlock) titleBlock.classList.add("is-swapping");
      setTimeout(() => {
        applyFilmContent(nextFilm);
        if (titleBlock) titleBlock.classList.remove("is-swapping");
      }, 280);

      if (typeof gsap !== "undefined") {
        prev.slide.classList.remove("is-active");
        prev.slide.classList.add("is-leaving");
        next.slide.classList.add("is-active");
        next.slide.setAttribute("aria-hidden", "false");
        prev.slide.setAttribute("aria-hidden", "true");

        gsap.set(next.slide, { xPercent: dir * 100 });
        gsap.set(next.inset, { xPercent: -dir * 45 });

        const tl = gsap.timeline({
          onComplete: () => {
            prev.slide.classList.remove("is-leaving");
            gsap.set(prev.inset, { xPercent: 0 });
            currentIndex = targetIdx;
            isTransitioning = false;
            restartProgressBar();
          },
        });

        // Slower, deliberate 1.55s parallax transition
        tl.to(prev.slide, { xPercent: -dir * 100, duration: 1.55, ease: "power3.inOut" }, 0)
          .to(prev.inset, { xPercent: dir * 45, duration: 1.55, ease: "power3.inOut" }, 0)
          .to(next.slide, { xPercent: 0, duration: 1.55, ease: "power3.inOut" }, 0)
          .to(next.inset, { xPercent: 0, duration: 1.55, ease: "power3.inOut" }, 0);
      } else {
        prev.slide.classList.remove("is-active");
        prev.slide.style.transform = `translateX(${-dir * 100}%)`;
        next.slide.classList.add("is-active");
        next.slide.style.transform = "translateX(0%)";
        currentIndex = targetIdx;
        isTransitioning = false;
      }
    }

    function progressTick(now) {
      if (!document.hidden && !isTransitioning) {
        const elapsed = now - cycleStart;
        const pct = Math.min(1, elapsed / SLIDE_DURATION_MS);
        if (progressFill) progressFill.style.transform = `scaleX(${pct})`;
        if (elapsed >= SLIDE_DURATION_MS) {
          goToFilm((currentIndex + 1) % films.length);
        }
      } else {
        cycleStart = now;
      }
      requestAnimationFrame(progressTick);
    }

    applyFilmContent(films[currentIndex]);
    updateDots(currentIndex);
    restartProgressBar();
    requestAnimationFrame(progressTick);

    document.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") goToFilm((currentIndex + 1) % films.length);
      else if (e.key === "ArrowLeft") goToFilm((currentIndex - 1 + films.length) % films.length);
    });

    let touchStartX = 0;
    viewport.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.touches[0].clientX;
      },
      { passive: true }
    );
    viewport.addEventListener(
      "touchend",
      (e) => {
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 45) {
          goToFilm(
            dx < 0
              ? (currentIndex + 1) % films.length
              : (currentIndex - 1 + films.length) % films.length
          );
        }
      },
      { passive: true }
    );
  }

  /* ------------------------------------------------------------------------
     5. ALL FILMS PAGE: Grid linking to dedicated film.html?film=<slug>
     ------------------------------------------------------------------------ */
  if (page === "films" && films.length) {
    const grid = document.getElementById("films-grid");
    if (grid) {
      films.forEach((film) => {
        const card = document.createElement("a");
        card.className = "film-card";
        card.href = `./${encodeURIComponent(film.slug)}/`;
        card.innerHTML = `
          <div class="film-card-frame">
            <img src="${assetUrl(film.stills[0])}" alt="${film.title} (${film.year})" loading="lazy">
          </div>
          <div class="film-card-meta">
            <span class="film-card-title">${film.title}</span>
            <span class="film-card-year">${film.year} · ${film.runtime}</span>
          </div>
        `;
        grid.appendChild(card);
      });
    }
  }

  /* ------------------------------------------------------------------------
     6. DEDICATED FILM PAGE (/films/<slug>/ or film.html?film=<slug>)
     ------------------------------------------------------------------------ */
  if (page === "film" && films.length) {
    const params = new URLSearchParams(window.location.search);
    const slug = document.body.getAttribute("data-film-slug") || params.get("film");
    const film = films.find((f) => f.slug === slug) || films[0];

    document.title = `${film.title} — uamo`;
    document.documentElement.style.setProperty("--film-color", film.color);

    const heroImg = document.getElementById("film-hero-img");
    const heroTitle = document.getElementById("film-hero-title");
    const infoDisplay = document.getElementById("film-info-display");
    const infoSynopsis = document.getElementById("film-info-synopsis");
    const creditLabel = document.getElementById("film-credit-label");
    const creditValue = document.getElementById("film-credit-value");
    const releaseVal = document.getElementById("film-release-value");
    const castList = document.getElementById("film-cast-list");
    const stillsGrid = document.getElementById("film-stills-grid");

    const shareBtn = document.getElementById("film-share-btn");
    const updatesBtn = document.getElementById("film-updates-btn");
    const trailerBtn = document.getElementById("film-trailer-btn");

    if (heroImg) {
      heroImg.src = assetUrl(film.stills[0]);
      heroImg.alt = `${film.title} (${film.year})`;
      heroImg.style.objectPosition = film.stillPos || "50% 50%";
    }
    if (heroTitle) heroTitle.textContent = film.title;
    if (infoDisplay) infoDisplay.textContent = film.title;
    if (infoSynopsis) infoSynopsis.textContent = film.synopsis;
    if (creditLabel) creditLabel.textContent = film.creditLabel;
    if (creditValue) creditValue.textContent = film.creditValue;
    if (releaseVal) releaseVal.textContent = `${film.year} · ${film.runtime}`;

    if (castList) {
      castList.innerHTML = "";
      film.cast.forEach((person) => {
        const li = document.createElement("li");
        li.textContent = person;
        castList.appendChild(li);
      });
    }

    if (stillsGrid) {
      stillsGrid.innerHTML = "";
      (film.galleryStills || film.stills).forEach((src, i) => {
        const frame = document.createElement("div");
        frame.className = "film-still-frame";
        const img = document.createElement("img");
        img.src = assetUrl(src);
        img.alt = `${film.title} still ${i + 1}`;
        img.loading = "lazy";
        frame.appendChild(img);
        stillsGrid.appendChild(frame);
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener("click", async () => {
        const url = window.location.href;
        try {
          if (navigator.share) {
            await navigator.share({ title: `uamo — ${film.title}`, url });
          } else if (navigator.clipboard) {
            await navigator.clipboard.writeText(url);
          }
        } catch {}
        shareBtn.textContent = "COPIED";
        setTimeout(() => {
          shareBtn.textContent = "↗ SHARE";
        }, 1800);
      });
    }

    if (updatesBtn) {
      updatesBtn.addEventListener("click", () => {
        openModal(
          "Get Updates",
          `<p>Receive announcements for upcoming <strong>uamo</strong> screenings, acquisitions, and news on <strong>${film.title}</strong>.</p>
           <a class="uamo-modal-link" href="mailto:hindesowen@gmail.com?subject=${encodeURIComponent(
             `uamo — Updates on ${film.title}`
           )}">Join Dispatch via Email ↗</a>`
        );
      });
    }

    if (trailerBtn) {
      trailerBtn.addEventListener("click", () => {
        if (film.trailerUrl) {
          openModal(
            `${film.title} — Trailer`,
            `<p>Watch the release / preview for <strong>${film.title}</strong> (${film.year}).</p>
             <a class="uamo-modal-link" href="${film.trailerUrl}" target="_blank" rel="noopener noreferrer">Open Video ↗</a>`
          );
        } else {
          openModal(
            `${film.title} — Trailer`,
            `<p>The public trailer for <strong>${film.title}</strong> (${film.year}) is forthcoming. For festival screeners or press previews, contact Owen directly.</p>
             <a class="uamo-modal-link" href="mailto:hindesowen@gmail.com?subject=${encodeURIComponent(
               `Screener Request — ${film.title}`
             )}">Request Screener ↗</a>`
          );
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     7. SHOP PAGE: Updates Button
     ------------------------------------------------------------------------ */
  const shopUpdatesBtn = document.getElementById("shop-updates-btn");
  if (shopUpdatesBtn) {
    shopUpdatesBtn.addEventListener("click", () => {
      openModal(
        "Get Updates",
        `<p>Be notified when <strong>uamo</strong> releases printed artist books and limited-time artist editions.</p>
         <a class="uamo-modal-link" href="mailto:hindesowen@gmail.com?subject=${encodeURIComponent(
           "uamo Shop — Release Updates"
         )}">Join Dispatch via Email ↗</a>`
      );
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initCustomCursor();
    initHeaderTouch();
  });
})();
