// Interaktivitas Utama & Hidrasi Konten Website SMKN 1 Patrol
document.addEventListener("DOMContentLoaded", async () => {
  const getWebsiteData = async () => {
    const response = await fetch("/api/data", { credentials: "same-origin" });
    if (!response.ok) throw new Error("Gagal memuat data website.");
    return response.json();
  };

  const escapeHtml = (value) => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

  const safeHref = (href) => {
    const raw = String(href ?? "").trim();
    if (!raw || /^(javascript|data|vbscript):/i.test(raw)) return "#";
    return raw;
  };

  const safeImageSrc = (src) => {
    const raw = String(src ?? "").trim();
    if (/^data:image\/(jpeg|png|webp);base64,/i.test(raw)) return raw;
    if (/^https?:\/\//i.test(raw) || /^\/|^\.\.?\/|^[a-z0-9_-]+(?:\/|$)/i.test(raw)) return raw;
    return "";
  };

  const websiteData = await getWebsiteData();
  const isHomePage = Boolean(document.getElementById("heroTitle"));

  const FEATURE_ICONS = {
    wrench: {
      cls: "card-icon",
      svg: `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg>`
    },
    award: {
      cls: "card-icon card-icon-teal",
      svg: `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6" /><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" /></svg>`
    },
    users: {
      cls: "card-icon card-icon-amber",
      svg: `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>`
    },
    book: {
      cls: "card-icon",
      svg: `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></svg>`
    },
    laptop: {
      cls: "card-icon card-icon-teal",
      svg: `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2" /><line x1="2" y1="20" x2="22" y2="20" /></svg>`
    },
    star: {
      cls: "card-icon card-icon-amber",
      svg: `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>`
    }
  };

  // 1. Hidrasi seluruh menu & konten di index.html
  if (isHomePage && websiteData) {
    const site = websiteData.site || {};
    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el && value !== undefined && value !== null) el.textContent = value;
    };
    const setLink = (id, label, href) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (label !== undefined && label !== null) el.textContent = label;
      if (href !== undefined && href !== null) el.setAttribute("href", safeHref(href));
    };

    // Topbar & Brand
    setText("topbarNpsn", site.topbarNpsn);
    setText("topbarAddress", site.topbarAddress);
    setText("topbarEmailText", site.email);
    const topbarEmailLink = document.getElementById("topbarEmailLink");
    if (topbarEmailLink && site.email) topbarEmailLink.setAttribute("href", `mailto:${site.email}`);
    setText("brandTitle", site.brandTitle);
    setText("brandSubtitle", site.brandSubtitle);
    setLink("navCtaBtn", site.navCtaLabel, site.navCtaHref);

    // Navbar Menu Links
    const navMenuEl = document.getElementById("navMenu");
    if (navMenuEl && Array.isArray(websiteData.navLinks)) {
      const navItemsHtml = websiteData.navLinks.map((item, idx) => {
        const href = safeHref(item.href);
        const isActive = idx === 0 || href === "index.html";
        const extAttrs = item.isExternal ? ' target="_blank" rel="noopener"' : "";
        return `<li><a href="${escapeHtml(href)}" class="nav-link${isActive ? " active" : ""}"${extAttrs}>${escapeHtml(item.label)}</a></li>`;
      }).join("");
      const ctaHref = escapeHtml(safeHref(site.navCtaHref || "pages/spmb.html"));
      const ctaLabel = escapeHtml(site.navCtaLabel || "Daftar PCMB");
      navMenuEl.innerHTML = `${navItemsHtml}<li class="nav-mobile-cta"><a href="${ctaHref}" class="btn btn-accent">${ctaLabel}</a></li>`;
    }

    // Hero Texts & Buttons
    setText("heroPillText", site.heroPill);
    setText("heroKicker", site.heroKicker);
    setText("heroTitle", site.heroTitle);
    setText("heroDesc", site.heroDesc);
    setLink("heroPrimaryBtn", site.heroPrimaryLabel, site.heroPrimaryHref);
    setLink("heroSecondaryBtn", site.heroSecondaryLabel, site.heroSecondaryHref);
    setText("quickPortalTitle", site.quickPortalTitle);
    setText("quickPortalStatus", site.quickPortalStatus);

    // Hero Stats
    const heroStatsGrid = document.getElementById("heroStatsGrid");
    if (heroStatsGrid && Array.isArray(websiteData.heroStats)) {
      heroStatsGrid.innerHTML = websiteData.heroStats.map((stat) => `
        <div class="stat-item">
          <strong>${escapeHtml(stat.value)}</strong>
          <span>${escapeHtml(stat.label)}</span>
        </div>
      `).join("");
    }

    // Portal Akses Cepat
    const quickLinksList = document.getElementById("quickLinksList");
    if (quickLinksList && Array.isArray(websiteData.quickLinks)) {
      quickLinksList.innerHTML = websiteData.quickLinks.map((link) => {
        const extAttrs = link.isExternal ? ' target="_blank" rel="noopener"' : "";
        const arrow = link.isExternal ? "↗" : "→";
        return `
          <a href="${escapeHtml(safeHref(link.href))}"${extAttrs} class="quick-link-item">
            <div>
              <strong>${escapeHtml(link.title)}</strong>
              <div class="quick-link-sub">${escapeHtml(link.subtitle)}</div>
            </div>
            <span class="quick-link-arrow" aria-hidden="true">${arrow}</span>
          </a>
        `;
      }).join("");
    }

    // Keunggulan
    setText("featuresTag", site.featuresTag);
    setText("featuresTitle", site.featuresTitle);
    setText("featuresDesc", site.featuresDesc);
    const featuresGrid = document.getElementById("featuresGrid");
    if (featuresGrid && Array.isArray(websiteData.features)) {
      featuresGrid.innerHTML = websiteData.features.map((feat) => {
        const iconObj = FEATURE_ICONS[feat.icon] || FEATURE_ICONS.wrench;
        return `
          <article class="card">
            <div class="${iconObj.cls}">${iconObj.svg}</div>
            <h4>${escapeHtml(feat.title)}</h4>
            <p>${escapeHtml(feat.desc)}</p>
          </article>
        `;
      }).join("");
    }

    // Header Section Jurusan & Berita
    setText("majorsTag", site.majorsTag);
    setText("majorsTitle", site.majorsTitle);
    setText("majorsDesc", site.majorsDesc);
    setText("newsTag", site.newsTag);
    setText("newsTitle", site.newsTitle);
    setText("newsDesc", site.newsDesc);

    // CTA Banner
    setText("ctaEyebrow", site.ctaEyebrow);
    setText("ctaTitle", site.ctaTitle);
    setText("ctaDesc", site.ctaDesc);
    setLink("ctaPrimaryBtn", site.ctaPrimaryLabel, site.ctaPrimaryHref);
    setLink("ctaSecondaryBtn", site.ctaSecondaryLabel, site.ctaSecondaryHref);

    // Footer
    setText("footerBrandTitle", site.footerBrandTitle);
    setText("footerDesc", site.footerDesc);
    setText("footerMeta", site.footerMeta);
    setText("footerAddress", site.footerAddress);
    setLink("footerEmailLink", site.email, site.email ? `mailto:${site.email}` : "#");
    setText("footerCopyright", site.footerCopyright);
    setText("footerCredit", site.footerCredit);

    const renderFooterLinks = (ulId, list) => {
      const ul = document.getElementById(ulId);
      if (!ul || !Array.isArray(list)) return;
      ul.innerHTML = list.map((item) => {
        const extAttrs = item.isExternal ? ' target="_blank" rel="noopener"' : "";
        return `<li><a href="${escapeHtml(safeHref(item.href))}"${extAttrs}>${escapeHtml(item.label)}</a></li>`;
      }).join("");
    };
    renderFooterLinks("footerNavLinks", websiteData.footerNavLinks);
    renderFooterLinks("footerServiceLinks", websiteData.footerServiceLinks);
  }

  // 2. Mobile Navigation Toggle & Scroll Elevation
  const navbar = document.querySelector(".navbar");
  const hamburger = document.getElementById("hamburgerBtn");
  const navMenu = document.getElementById("navMenu");

  const closeNavMenu = () => {
    if (!navMenu || !hamburger) return;
    navMenu.classList.remove("open");
    hamburger.setAttribute("aria-expanded", "false");
    hamburger.textContent = "☰";
  };

  if (hamburger && navMenu) {
    hamburger.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !navMenu.classList.contains("open");
      navMenu.classList.toggle("open", willOpen);
      hamburger.setAttribute("aria-expanded", String(willOpen));
      hamburger.textContent = willOpen ? "✕" : "☰";
    });

    navMenu.addEventListener("click", (e) => {
      if (e.target.closest("a")) closeNavMenu();
    });

    document.addEventListener("click", (e) => {
      if (navMenu.classList.contains("open") && !navMenu.contains(e.target) && !hamburger.contains(e.target)) {
        closeNavMenu();
      }
    });
  }

  if (navbar) {
    const syncNavbarShadow = () => {
      navbar.classList.toggle("scrolled", window.scrollY > 12);
    };
    syncNavbarShadow();
    window.addEventListener("scroll", syncNavbarShadow, { passive: true });
  }

  // 3. Dark / Light Theme Toggle
  const themeBtn = document.getElementById("themeToggle");
  const savedTheme = localStorage.getItem("smkn1patrol_theme");
  if (savedTheme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
    if (themeBtn) themeBtn.textContent = "☀️";
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      if (isDark) {
        document.documentElement.removeAttribute("data-theme");
        localStorage.setItem("smkn1patrol_theme", "light");
        themeBtn.textContent = "🌙";
      } else {
        document.documentElement.setAttribute("data-theme", "dark");
        localStorage.setItem("smkn1patrol_theme", "dark");
        themeBtn.textContent = "☀️";
      }
    });
  }

  // 4. Render Jurusan & Filter Dinamis
  const majorsGrid = document.getElementById("majorsGrid");
  const majorsFilterBar = document.getElementById("majorsFilterBar");
  if (majorsGrid && websiteData) {
    const CATEGORY_LABELS = {
      tik: "Teknologi Informasi",
      teknologi: "Teknologi & Rekayasa",
      bisnis: "Bisnis & Manajemen",
      pariwisata: "Pariwisata & Layanan"
    };

    if (majorsFilterBar) {
      const categories = [...new Set(websiteData.majors.map((m) => m.category).filter(Boolean))];
      const buttons = [
        { key: "all", label: "Semua Bidang" },
        ...categories.map((cat) => ({
          key: cat,
          label: CATEGORY_LABELS[cat] || cat.charAt(0).toUpperCase() + cat.slice(1)
        }))
      ];
      majorsFilterBar.innerHTML = buttons.map((btn, idx) => (
        `<button class="filter-btn${idx === 0 ? " active" : ""}" data-filter="${escapeHtml(btn.key)}" type="button">${escapeHtml(btn.label)}</button>`
      )).join("");
    }

    const renderMajors = (filter = "all") => {
      const items = filter === "all"
        ? websiteData.majors
        : websiteData.majors.filter((m) => m.category === filter);

      if (items.length === 0) {
        majorsGrid.innerHTML = `
          <article class="card card-static" style="grid-column: 1 / -1; text-align: center;">
            <h4>Belum ada program keahlian pada kategori ini</h4>
            <p>Silakan pilih kategori lain untuk melihat daftar kompetensi keahlian yang tersedia.</p>
          </article>
        `;
        return;
      }

      majorsGrid.innerHTML = items.map((m) => {
        const careerChips = Array.isArray(m.careers)
          ? m.careers.map((career) => `<span class="chip">${escapeHtml(career)}</span>`).join("")
          : "";
        return `
          <article class="card major-card">
            <div>
              <span class="badge-code">${escapeHtml(m.code)} • ${escapeHtml(m.duration)}</span>
              <h4>${escapeHtml(m.name)}</h4>
              <p>${escapeHtml(m.desc)}</p>
            </div>
            <div class="major-careers">
              <span class="major-careers-label">Prospek Karir</span>
              <div class="chip-list">${careerChips}</div>
            </div>
          </article>
        `;
      }).join("");
    };

    renderMajors("all");

    if (majorsFilterBar) {
      majorsFilterBar.addEventListener("click", (e) => {
        const btn = e.target.closest(".filter-btn");
        if (!btn) return;
        majorsFilterBar.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderMajors(btn.dataset.filter);
      });
    }
  }

  // 5. Render Berita & Modal Detail
  const newsGrid = document.getElementById("newsGrid");
  const modal = document.getElementById("newsModal");
  const modalTitle = document.getElementById("modalTitle");
  const modalMeta = document.getElementById("modalMeta");
  const modalBody = document.getElementById("modalBody");
  const closeModal = document.getElementById("closeModalBtn");

  if (newsGrid && websiteData) {
    if (websiteData.news.length === 0) {
      newsGrid.innerHTML = `
        <article class="card card-static" style="grid-column: 1 / -1; text-align: center;">
          <h4>Belum ada pengumuman terbaru</h4>
          <p>Pantau terus halaman ini untuk informasi terbaru dari SMKN 1 Patrol.</p>
        </article>
      `;
    } else {
      const latestNews = [...websiteData.news]
        .filter((item) => item.isNewUpload)
        .sort((a, b) => (Number(b.uploadedAt) || 0) - (Number(a.uploadedAt) || 0))[0];
      const orderedNews = [...websiteData.news].sort((a, b) => {
        const aNew = latestNews && a.id === latestNews.id ? 1 : 0;
        const bNew = latestNews && b.id === latestNews.id ? 1 : 0;
        if (aNew !== bNew) return bNew - aNew;
        return (Number(b.uploadedAt) || 0) - (Number(a.uploadedAt) || 0);
      });

      newsGrid.innerHTML = orderedNews.map((item) => {
        const isLatest = Boolean(latestNews && item.id === latestNews.id);
        const latestBadge = isLatest
          ? `<span class="news-badge-latest" aria-label="Berita terbaru"><span aria-hidden="true">📌</span> Terbaru</span>`
          : "";
        return `
        <article class="card news-card${isLatest ? " news-card-latest" : ""}">
          <div>
            <div class="news-meta">
              ${latestBadge}
              <span class="news-cat">${escapeHtml(item.category)}</span>
              <span>•</span>
              <span>${escapeHtml(item.date)}</span>
            </div>
            <h4>${escapeHtml(item.title)}</h4>
            <p style="margin-bottom: 1.35rem;">${escapeHtml(item.summary)}</p>
          </div>
          <button class="btn ${isLatest ? "btn-accent" : "btn-outline"} btn-sm read-news-btn" type="button" data-id="${escapeHtml(item.id)}" style="align-self:flex-start;">
            Baca Selengkapnya →
          </button>
        </article>
      `;
      }).join("");

      newsGrid.addEventListener("click", (e) => {
        const btn = e.target.closest(".read-news-btn");
        if (!btn || !modal) return;
        const newsItem = websiteData.news.find((n) => n.id === Number(btn.dataset.id));
        if (newsItem) {
          modalTitle.textContent = newsItem.title;
          modalMeta.textContent = `${newsItem.category} • ${newsItem.date}`;
          modalBody.textContent = newsItem.content;
          modal.classList.add("open");
        }
      });
    }
  }

  if (closeModal && modal) {
    closeModal.addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });
  }

  // 6. Dokumentasi Foto / Galeri
  const galleryGrid = document.getElementById("galleryGrid");
  const galleryModal = document.getElementById("galleryModal");
  const galleryModalImage = document.getElementById("galleryModalImage");
  const galleryModalTitle = document.getElementById("galleryModalTitle");
  const galleryModalMeta = document.getElementById("galleryModalMeta");
  const galleryModalCaption = document.getElementById("galleryModalCaption");
  const closeGalleryModal = document.getElementById("closeGalleryModalBtn");

  if (galleryGrid && websiteData) {
    const galleryItems = Array.isArray(websiteData.gallery) ? websiteData.gallery : [];
    if (galleryItems.length === 0) {
      galleryGrid.innerHTML = `
        <article class="gallery-empty">
          <span aria-hidden="true">📷</span>
          <h3>Dokumentasi foto belum tersedia</h3>
          <p>Foto kegiatan sekolah akan ditampilkan setelah ditambahkan melalui Dashboard Admin.</p>
        </article>
      `;
    } else {
      galleryGrid.innerHTML = galleryItems.map((item, index) => {
        const imageSrc = safeImageSrc(item.image);
        if (!imageSrc) return "";
        return `
          <button class="gallery-card" type="button" data-gallery-index="${index}" aria-label="Buka foto ${escapeHtml(item.title)}">
            <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(item.title)}" loading="lazy" />
            <span class="gallery-card-overlay">
              <strong>${escapeHtml(item.title)}</strong>
              <small>${escapeHtml(item.category)} • ${escapeHtml(item.date)}</small>
            </span>
          </button>
        `;
      }).join("");

      galleryGrid.addEventListener("click", (event) => {
        const card = event.target.closest(".gallery-card");
        if (!card || !galleryModal) return;
        const item = galleryItems[Number(card.dataset.galleryIndex)];
        if (!item) return;
        const imageSrc = safeImageSrc(item.image);
        if (!imageSrc) return;
        galleryModalImage.src = imageSrc;
        galleryModalImage.alt = item.title;
        galleryModalTitle.textContent = item.title;
        galleryModalMeta.textContent = `${item.category} • ${item.date}`;
        galleryModalCaption.textContent = item.caption || "";
        galleryModal.classList.add("open");
      });
    }
  }

  if (closeGalleryModal && galleryModal) {
    closeGalleryModal.addEventListener("click", () => galleryModal.classList.remove("open"));
    galleryModal.addEventListener("click", (event) => {
      if (event.target === galleryModal) galleryModal.classList.remove("open");
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (modal && modal.classList.contains("open")) modal.classList.remove("open");
      if (galleryModal && galleryModal.classList.contains("open")) galleryModal.classList.remove("open");
      if (navMenu && navMenu.classList.contains("open")) closeNavMenu();
    }
  });

  // 7. Form Kontak / Buku Tamu
  const contactForm = document.getElementById("contactForm");
  const toast = document.getElementById("toast");
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 3500);
  };

  if (contactForm) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nama = document.getElementById("nama").value.trim();
      const kontak = document.getElementById("email").value.trim();
      const keperluanEl = document.getElementById("keperluan");
      const keperluan = keperluanEl ? keperluanEl.value : "Informasi Umum";
      const pesan = document.getElementById("pesan").value.trim();

      if (window.GuestbookDB) {
        try {
          await window.GuestbookDB.addEntry({ nama, kontak, keperluan, pesan });
        } catch (err) {
          console.error("Gagal menyimpan buku tamu:", err);
        }
      }

      showToast(`Terima kasih, ${nama}! Pesan Anda telah tersimpan di Buku Tamu.`);
      contactForm.reset();
    });
  }
});
