import {
  subscribePublicWebsiteData,
  submitGuestbookEntry,
  submitSpmbRegistration
} from "./firebase-client.js";

document.addEventListener("DOMContentLoaded", () => {
  const pageType = document.body.dataset.page || (document.getElementById("heroTitle") ? "home" : "subpage");
  const isSubPage = window.location.pathname.includes("/pages/");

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

  const resolvePageHref = (href, isExternal = false) => {
    const clean = safeHref(href);
    if (isExternal || /^(https?:|mailto:|tel:)/i.test(clean) || clean === "#") return clean;
    if (!isSubPage) return clean;
    if (clean.startsWith("#")) return `../index.html${clean}`;
    if (clean.startsWith("pages/")) return clean.slice("pages/".length);
    if (clean.startsWith("../")) return clean;
    return `../${clean}`;
  };

  const safeImageSrc = (src) => {
    const raw = String(src ?? "").trim();
    if (/^data:image\/(jpeg|png|webp);base64,/i.test(raw)) return raw;
    if (/^https?:\/\//i.test(raw) || /^\/|^\.\.?\/|^[a-z0-9_-]+(?:\/|$)/i.test(raw)) return raw;
    return "";
  };

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el && value !== undefined && value !== null) el.textContent = value;
  };

  const setLink = (id, label, href, isExternal = false) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (label !== undefined && label !== null) el.textContent = label;
    if (href !== undefined && href !== null) {
      el.setAttribute("href", resolvePageHref(href, isExternal));
    }
  };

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

  let currentWebsiteData = null;
  let activeMajorFilter = "all";
  let activeNewsCategory = "all";
  let activeNewsSearch = "";
  let activeGalleryCategory = "all";

  const toast = document.getElementById("toast");
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 3600);
  };

  // =========================================================================
  // Shared Shell Hydration (Topbar, Navbar, Footer across ALL pages)
  // =========================================================================
  const hydrateSharedShell = (websiteData) => {
    const site = websiteData.site || {};
    setText("topbarNpsn", site.topbarNpsn);
    setText("topbarAddress", site.topbarAddress);
    setText("topbarEmailText", site.email);
    const topbarEmailLink = document.getElementById("topbarEmailLink");
    if (topbarEmailLink && site.email) topbarEmailLink.setAttribute("href", `mailto:${site.email}`);
    setText("brandTitle", site.brandTitle);
    setText("brandSubtitle", site.brandSubtitle);
    setLink("navCtaBtn", site.navCtaLabel, site.navCtaHref);

    const navMenuEl = document.getElementById("navMenu");
    if (navMenuEl && Array.isArray(websiteData.navLinks)) {
      const currentPath = window.location.pathname.split("/").pop() || "index.html";
      const navItemsHtml = websiteData.navLinks.map((item) => {
        const rawHref = safeHref(item.href);
        const resolved = resolvePageHref(rawHref, item.isExternal);
        const extAttrs = item.isExternal ? ' target="_blank" rel="noopener"' : "";
        const targetFile = rawHref.split("/").pop();
        const isActive =
          (pageType === "home" && rawHref === "index.html") ||
          (pageType !== "home" && targetFile === currentPath && !rawHref.startsWith("#"));
        return `<li><a href="${escapeHtml(resolved)}" class="nav-link${isActive ? " active" : ""}"${extAttrs}>${escapeHtml(item.label)}</a></li>`;
      }).join("");
      const ctaHref = escapeHtml(resolvePageHref(site.navCtaHref || "pages/spmb.html"));
      const ctaLabel = escapeHtml(site.navCtaLabel || "Daftar PCMB");
      navMenuEl.innerHTML = `${navItemsHtml}<li class="nav-mobile-cta"><a href="${ctaHref}" class="btn btn-accent">${ctaLabel}</a></li>`;
    }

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
        const resolved = resolvePageHref(item.href, item.isExternal);
        const extAttrs = item.isExternal ? ' target="_blank" rel="noopener"' : "";
        return `<li><a href="${escapeHtml(resolved)}"${extAttrs}>${escapeHtml(item.label)}</a></li>`;
      }).join("");
    };
    renderFooterLinks("footerNavLinks", websiteData.footerNavLinks);
    renderFooterLinks("footerServiceLinks", websiteData.footerServiceLinks);
  };

  // =========================================================================
  // Home Page Hydration & Filters
  // =========================================================================
  const renderMajors = (websiteData) => {
    const majorsGrid = document.getElementById("majorsGrid");
    const majorsFilterBar = document.getElementById("majorsFilterBar");
    if (!majorsGrid) return;

    const majorsList = Array.isArray(websiteData.majors) ? websiteData.majors : [];
    const CATEGORY_LABELS = {
      tik: "Teknologi Informasi",
      teknologi: "Teknologi & Rekayasa",
      bisnis: "Bisnis & Manajemen",
      pariwisata: "Pariwisata & Layanan"
    };

    if (majorsFilterBar) {
      const categories = [...new Set(majorsList.map((m) => m.category).filter(Boolean))];
      if (activeMajorFilter !== "all" && !categories.includes(activeMajorFilter)) {
        activeMajorFilter = "all";
      }
      const buttons = [
        { key: "all", label: "Semua Bidang" },
        ...categories.map((cat) => ({
          key: cat,
          label: CATEGORY_LABELS[cat] || cat.charAt(0).toUpperCase() + cat.slice(1)
        }))
      ];
      majorsFilterBar.innerHTML = buttons.map((btn) => (
        `<button class="filter-btn${activeMajorFilter === btn.key ? " active" : ""}" data-filter="${escapeHtml(btn.key)}" type="button">${escapeHtml(btn.label)}</button>`
      )).join("");
    }

    const items = activeMajorFilter === "all"
      ? majorsList
      : majorsList.filter((m) => m.category === activeMajorFilter);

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

  const renderNews = (websiteData) => {
    const newsGrid = document.getElementById("newsGrid");
    const newsCategoryFilter = document.getElementById("newsCategoryFilter");
    if (!newsGrid) return;

    const allNews = Array.isArray(websiteData.news) ? websiteData.news : [];

    if (newsCategoryFilter) {
      const categories = [...new Set(allNews.map((n) => n.category).filter(Boolean))];
      if (activeNewsCategory !== "all" && !categories.includes(activeNewsCategory)) {
        activeNewsCategory = "all";
      }
      newsCategoryFilter.innerHTML = [
        `<option value="all">Semua Kategori</option>`,
        ...categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      ].join("");
      newsCategoryFilter.value = activeNewsCategory;
    }

    const q = activeNewsSearch.trim().toLowerCase();
    const filtered = allNews.filter((item) => {
      if (activeNewsCategory !== "all" && item.category !== activeNewsCategory) return false;
      if (!q) return true;
      return [item.title, item.category, item.summary, item.content, item.date]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });

    if (filtered.length === 0) {
      newsGrid.innerHTML = `
        <article class="card card-static" style="grid-column: 1 / -1; text-align: center;">
          <h4>Tidak ada pengumuman yang sesuai</h4>
          <p>${allNews.length === 0 ? "Pantau terus halaman ini untuk informasi terbaru dari SMKN 1 Patrol." : "Ubah kata kunci pencarian atau pilih kategori lain."}</p>
        </article>
      `;
      return;
    }

    const latestNews = [...allNews]
      .filter((item) => item.isNewUpload)
      .sort((a, b) => (Number(b.uploadedAt) || 0) - (Number(a.uploadedAt) || 0))[0];
    const orderedNews = [...filtered].sort((a, b) => {
      const aNew = latestNews && String(a.id) === String(latestNews.id) ? 1 : 0;
      const bNew = latestNews && String(b.id) === String(latestNews.id) ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;
      return (Number(b.uploadedAt) || 0) - (Number(a.uploadedAt) || 0);
    });

    newsGrid.innerHTML = orderedNews.map((item) => {
      const isLatest = Boolean(latestNews && String(item.id) === String(latestNews.id));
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
  };

  const renderGallery = (websiteData) => {
    const galleryGrid = document.getElementById("galleryGrid");
    const galleryFilterBar = document.getElementById("galleryFilterBar");
    if (!galleryGrid) return;

    const allGallery = Array.isArray(websiteData.gallery) ? websiteData.gallery : [];
    const categories = [...new Set(allGallery.map((g) => g.category).filter(Boolean))];
    if (activeGalleryCategory !== "all" && !categories.includes(activeGalleryCategory)) {
      activeGalleryCategory = "all";
    }

    if (galleryFilterBar) {
      if (categories.length <= 1) {
        galleryFilterBar.innerHTML = "";
      } else {
        galleryFilterBar.innerHTML = [
          { key: "all", label: "Semua Dokumentasi" },
          ...categories.map((c) => ({ key: c, label: c }))
        ].map((btn) => (
          `<button class="filter-btn${activeGalleryCategory === btn.key ? " active" : ""}" data-gallery-filter="${escapeHtml(btn.key)}" type="button">${escapeHtml(btn.label)}</button>`
        )).join("");
      }
    }

    const items = activeGalleryCategory === "all"
      ? allGallery
      : allGallery.filter((g) => g.category === activeGalleryCategory);

    if (items.length === 0) {
      galleryGrid.innerHTML = `
        <article class="gallery-empty">
          <span aria-hidden="true">📷</span>
          <h3>Dokumentasi foto belum tersedia</h3>
          <p>Foto kegiatan sekolah akan ditampilkan setelah ditambahkan melalui Dashboard Admin.</p>
        </article>
      `;
      return;
    }

    galleryGrid.innerHTML = items.map((item) => {
      const imageSrc = safeImageSrc(item.image);
      if (!imageSrc) return "";
      return `
        <button class="gallery-card" type="button" data-gallery-id="${escapeHtml(item.id)}" aria-label="Buka foto ${escapeHtml(item.title)}">
          <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(item.title)}" loading="lazy" />
          <span class="gallery-card-overlay">
            <strong>${escapeHtml(item.title)}</strong>
            <small>${escapeHtml(item.category)} • ${escapeHtml(item.date)}</small>
          </span>
        </button>
      `;
    }).join("");
  };

  const hydrateHomePage = (websiteData) => {
    const site = websiteData.site || {};
    setText("heroPillText", site.heroPill);
    setText("heroKicker", site.heroKicker);
    setText("heroTitle", site.heroTitle);
    setText("heroDesc", site.heroDesc);
    setLink("heroPrimaryBtn", site.heroPrimaryLabel, site.heroPrimaryHref);
    setLink("heroSecondaryBtn", site.heroSecondaryLabel, site.heroSecondaryHref);
    setText("quickPortalTitle", site.quickPortalTitle);
    setText("quickPortalStatus", site.quickPortalStatus);

    const heroStatsGrid = document.getElementById("heroStatsGrid");
    if (heroStatsGrid && Array.isArray(websiteData.heroStats)) {
      heroStatsGrid.innerHTML = websiteData.heroStats.map((stat) => `
        <div class="stat-item">
          <strong>${escapeHtml(stat.value)}</strong>
          <span>${escapeHtml(stat.label)}</span>
        </div>
      `).join("");
    }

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

    setText("majorsTag", site.majorsTag);
    setText("majorsTitle", site.majorsTitle);
    setText("majorsDesc", site.majorsDesc);
    setText("newsTag", site.newsTag);
    setText("newsTitle", site.newsTitle);
    setText("newsDesc", site.newsDesc);
    setText("galleryTag", site.galleryTag);
    setText("galleryTitle", site.galleryTitle);
    setText("galleryDesc", site.galleryDesc);

    setText("ctaEyebrow", site.ctaEyebrow);
    setText("ctaTitle", site.ctaTitle);
    setText("ctaDesc", site.ctaDesc);
    setLink("ctaPrimaryBtn", site.ctaPrimaryLabel, site.ctaPrimaryHref);
    setLink("ctaSecondaryBtn", site.ctaSecondaryLabel, site.ctaSecondaryHref);

    renderMajors(websiteData);
    renderNews(websiteData);
    renderGallery(websiteData);
  };

  // =========================================================================
  // Profil Page Hydration
  // =========================================================================
  const hydrateProfilPage = (websiteData) => {
    const profile = websiteData.profile || {};
    const profil = websiteData.profilPage || {};

    setText("profilHeroTitle", profil.heroTitle);
    setText("profilHeroDesc", profil.heroDesc);
    setText("profilSchoolName", profile.shortName || profile.name);
    setText("profilNpsn", profile.npsn);
    setText("profilStatus", profil.statusLabel || profile.accreditation);
    setText("profilAddress", profile.address);
    const emailEl = document.getElementById("profilEmailLink");
    if (emailEl && profile.email) {
      emailEl.textContent = profile.email;
      emailEl.setAttribute("href", `mailto:${profile.email}`);
    }

    setText("profilVisionText", profil.vision);
    const missionEl = document.getElementById("profilMissionList");
    if (missionEl && Array.isArray(profil.missions)) {
      missionEl.innerHTML = profil.missions.map((item) => (
        `<li><span class="check-dot" aria-hidden="true">✓</span><span>${escapeHtml(item)}</span></li>`
      )).join("");
    }

    setText("profilUnitsTag", profil.unitsTag);
    setText("profilUnitsTitle", profil.unitsTitle);
    setText("profilUnitsDesc", profil.unitsDesc);

    setText("lspBadge", profil.lspBadge);
    setText("lspTitle", profil.lspTitle);
    setText("lspDesc", profil.lspDesc);
    const lspList = document.getElementById("lspList");
    if (lspList && Array.isArray(profil.lspPoints)) {
      lspList.innerHTML = profil.lspPoints.map((item) => (
        `<li><span class="check-dot" aria-hidden="true">✓</span><span>${escapeHtml(item)}</span></li>`
      )).join("");
    }

    setText("bkkBadge", profil.bkkBadge);
    setText("bkkTitle", profil.bkkTitle);
    setText("bkkDesc", profil.bkkDesc);
    const bkkList = document.getElementById("bkkList");
    if (bkkList && Array.isArray(profil.bkkPoints)) {
      bkkList.innerHTML = profil.bkkPoints.map((item) => (
        `<li><span class="check-dot" aria-hidden="true">✓</span><span>${escapeHtml(item)}</span></li>`
      )).join("");
    }
  };

  // =========================================================================
  // SPMB Page Hydration & Online Pre-Registration Form
  // =========================================================================
  const hydrateSpmbPage = (websiteData) => {
    const spmb = websiteData.spmbPage || {};
    const majorsList = Array.isArray(websiteData.majors) ? websiteData.majors : [];

    setText("spmbHeroTitle", spmb.heroTitle);
    setText("spmbHeroDesc", spmb.heroDesc);
    setText("spmbStatusBadge", spmb.statusBadge);
    setText("spmbAcademicYear", spmb.academicYear);
    setText("spmbScheduleText", spmb.scheduleText);
    setText("spmbStepsTag", spmb.stepsTag);
    setText("spmbStepsTitle", spmb.stepsTitle);
    setText("spmbStepsDesc", spmb.stepsDesc);

    const stepsGrid = document.getElementById("spmbStepsGrid");
    if (stepsGrid && Array.isArray(spmb.steps)) {
      stepsGrid.innerHTML = spmb.steps.map((step, idx) => `
        <article class="card">
          <div class="step-badge">${escapeHtml(step.num || String(idx + 1).padStart(2, "0"))}</div>
          <h4>${escapeHtml(step.title)}</h4>
          <p>${escapeHtml(step.desc)}</p>
        </article>
      `).join("");
    }

    const tracksList = document.getElementById("spmbTracksList");
    if (tracksList && Array.isArray(spmb.tracks)) {
      tracksList.innerHTML = spmb.tracks.map((track) => (
        `<li><span class="check-dot" aria-hidden="true">✓</span><span><strong>${escapeHtml(track.name)}:</strong> ${escapeHtml(track.desc)}</span></li>`
      )).join("");
    }

    const docsList = document.getElementById("spmbDocsList");
    if (docsList && Array.isArray(spmb.documents)) {
      docsList.innerHTML = spmb.documents.map((docText) => (
        `<li><span class="check-dot" aria-hidden="true">✓</span><span>${escapeHtml(docText)}</span></li>`
      )).join("");
    }

    setText("spmbPoskoEyebrow", spmb.poskoEyebrow);
    setText("spmbPoskoTitle", spmb.poskoTitle);
    setText("spmbPoskoDesc", spmb.poskoDesc);

    const jalurSelect = document.getElementById("spmbJalur");
    if (jalurSelect && Array.isArray(spmb.tracks)) {
      const prev = jalurSelect.value;
      jalurSelect.innerHTML = spmb.tracks.map((t) => (
        `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`
      )).join("");
      if (prev && spmb.tracks.some((t) => t.name === prev)) jalurSelect.value = prev;
    }

    const jurusanSelect = document.getElementById("spmbJurusan");
    if (jurusanSelect && majorsList.length > 0) {
      const prev = jurusanSelect.value;
      jurusanSelect.innerHTML = majorsList.map((m) => {
        const label = `${m.code} — ${m.name}`;
        return `<option value="${escapeHtml(label)}">${escapeHtml(label)}</option>`;
      }).join("");
      if (prev) jurusanSelect.value = prev;
    }
  };

  // =========================================================================
  // Kontak Page Hydration
  // =========================================================================
  const hydrateKontakPage = (websiteData) => {
    const profile = websiteData.profile || {};
    const kontak = websiteData.kontakPage || {};

    setText("kontakHeroTitle", kontak.heroTitle);
    setText("kontakHeroDesc", kontak.heroDesc);
    setText("kontakCampusTitle", `Lokasi Kampus ${profile.shortName || "SMKN 1 PATROL"}`);
    setText("kontakAddress", profile.address);
    setText("kontakHours", kontak.operationalHours);

    const emailLink = document.getElementById("kontakEmailLink");
    if (emailLink && profile.email) {
      emailLink.textContent = profile.email;
      emailLink.setAttribute("href", `mailto:${profile.email}`);
    }

    const mapsLink = document.getElementById("kontakMapsLink");
    if (mapsLink && kontak.mapsUrl) {
      mapsLink.setAttribute("href", safeHref(kontak.mapsUrl));
    }

    const keperluanSelect = document.getElementById("keperluan");
    if (keperluanSelect && Array.isArray(kontak.purposes) && kontak.purposes.length > 0) {
      const prev = keperluanSelect.value;
      keperluanSelect.innerHTML = kontak.purposes.map((p) => (
        `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`
      )).join("");
      if (prev && kontak.purposes.includes(prev)) keperluanSelect.value = prev;
    }
  };

  // =========================================================================
  // Real-Time Firestore Subscription
  // =========================================================================
  subscribePublicWebsiteData((websiteData) => {
    currentWebsiteData = websiteData;
    hydrateSharedShell(websiteData);
    if (pageType === "home") hydrateHomePage(websiteData);
    if (pageType === "profil") hydrateProfilPage(websiteData);
    if (pageType === "spmb") hydrateSpmbPage(websiteData);
    if (pageType === "kontak") hydrateKontakPage(websiteData);
  });

  // =========================================================================
  // Interactive Event Listeners (Navbar, Theme, Filters, Modals, Forms)
  // =========================================================================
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
    const syncNavbarShadow = () => navbar.classList.toggle("scrolled", window.scrollY > 12);
    syncNavbarShadow();
    window.addEventListener("scroll", syncNavbarShadow, { passive: true });
  }

  const themeBtn = document.getElementById("themeToggle");
  if (localStorage.getItem("smkn1patrol_theme") === "dark") {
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

  // Majors filter click
  const majorsFilterBar = document.getElementById("majorsFilterBar");
  if (majorsFilterBar) {
    majorsFilterBar.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-btn");
      if (!btn || !currentWebsiteData) return;
      activeMajorFilter = btn.dataset.filter || "all";
      renderMajors(currentWebsiteData);
    });
  }

  // News search & category filter
  const newsSearchInput = document.getElementById("newsSearchInput");
  const newsCategoryFilter = document.getElementById("newsCategoryFilter");
  if (newsSearchInput) {
    newsSearchInput.addEventListener("input", () => {
      activeNewsSearch = newsSearchInput.value;
      if (currentWebsiteData) renderNews(currentWebsiteData);
    });
  }
  if (newsCategoryFilter) {
    newsCategoryFilter.addEventListener("change", () => {
      activeNewsCategory = newsCategoryFilter.value;
      if (currentWebsiteData) renderNews(currentWebsiteData);
    });
  }

  // News detail modal
  const newsGrid = document.getElementById("newsGrid");
  const modal = document.getElementById("newsModal");
  const modalTitle = document.getElementById("modalTitle");
  const modalMeta = document.getElementById("modalMeta");
  const modalBody = document.getElementById("modalBody");
  const closeModal = document.getElementById("closeModalBtn");

  if (newsGrid) {
    newsGrid.addEventListener("click", (e) => {
      const btn = e.target.closest(".read-news-btn");
      if (!btn || !modal || !currentWebsiteData) return;
      const newsItem = currentWebsiteData.news.find((n) => String(n.id) === String(btn.dataset.id));
      if (newsItem) {
        modalTitle.textContent = newsItem.title;
        modalMeta.textContent = `${newsItem.category} • ${newsItem.date}`;
        modalBody.textContent = newsItem.content;
        modal.classList.add("open");
      }
    });
  }

  if (closeModal && modal) {
    closeModal.addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });
  }

  // Gallery filter & modal
  const galleryFilterBar = document.getElementById("galleryFilterBar");
  if (galleryFilterBar) {
    galleryFilterBar.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-btn");
      if (!btn || !currentWebsiteData) return;
      activeGalleryCategory = btn.dataset.galleryFilter || "all";
      renderGallery(currentWebsiteData);
    });
  }

  const galleryGrid = document.getElementById("galleryGrid");
  const galleryModal = document.getElementById("galleryModal");
  const galleryModalImage = document.getElementById("galleryModalImage");
  const galleryModalTitle = document.getElementById("galleryModalTitle");
  const galleryModalMeta = document.getElementById("galleryModalMeta");
  const galleryModalCaption = document.getElementById("galleryModalCaption");
  const closeGalleryModal = document.getElementById("closeGalleryModalBtn");

  if (galleryGrid) {
    galleryGrid.addEventListener("click", (event) => {
      const card = event.target.closest(".gallery-card");
      if (!card || !galleryModal || !currentWebsiteData) return;
      const item = currentWebsiteData.gallery.find((g) => String(g.id) === String(card.dataset.galleryId));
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

  // Contact / Guestbook form -> Firestore
  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = contactForm.querySelector('button[type="submit"]');
      const nama = document.getElementById("nama").value.trim();
      const kontak = document.getElementById("email").value.trim();
      const keperluanEl = document.getElementById("keperluan");
      const keperluan = keperluanEl ? keperluanEl.value : "Informasi Umum";
      const pesan = document.getElementById("pesan").value.trim();

      if (submitBtn) submitBtn.disabled = true;
      try {
        await submitGuestbookEntry({ nama, kontak, keperluan, pesan });
        showToast(`Terima kasih, ${nama}! Pesan Anda telah tersimpan di database sekolah.`);
        contactForm.reset();
      } catch (err) {
        console.error("Gagal menyimpan buku tamu:", err);
        showToast("Gagal mengirim pesan. Periksa kembali isian Anda.");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  // SPMB Online Pre-Registration form -> Firestore
  const spmbInterestForm = document.getElementById("spmbInterestForm");
  if (spmbInterestForm) {
    spmbInterestForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = spmbInterestForm.querySelector('button[type="submit"]');
      const namaLengkap = document.getElementById("spmbNama").value.trim();
      const asalSekolah = document.getElementById("spmbAsalSekolah").value.trim();
      const nisn = document.getElementById("spmbNisn").value.trim();
      const kontak = document.getElementById("spmbKontak").value.trim();
      const jalur = document.getElementById("spmbJalur").value;
      const jurusanPilihan = document.getElementById("spmbJurusan").value;
      const catatan = document.getElementById("spmbCatatan").value.trim();

      if (submitBtn) submitBtn.disabled = true;
      try {
        await submitSpmbRegistration({
          namaLengkap,
          asalSekolah,
          nisn,
          kontak,
          jalur,
          jurusanPilihan,
          catatan
        });
        showToast(`Data pra-pendaftaran atas nama ${namaLengkap} berhasil dikirim ke panitia PCMB!`);
        spmbInterestForm.reset();
      } catch (err) {
        console.error("Gagal mengirim pra-pendaftaran PCMB:", err);
        showToast("Gagal mengirim data. Pastikan seluruh kolom wajib terisi dengan benar.");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }
});
