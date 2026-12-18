import {
  watchAdminAuthState,
  signOutAdmin,
  ensureSeededForAdmin,
  loadAdminAllData,
  saveSiteConfig,
  saveMajorItem,
  deleteMajorItem,
  saveNewsItem,
  clearLatestNewsFlag,
  deleteNewsItem,
  saveGalleryItem,
  deleteGalleryItem,
  fetchGuestbookEntries,
  updateGuestbookStatus,
  deleteGuestbookEntry,
  clearAllGuestbookEntries,
  importGuestbookList,
  fetchSpmbRegistrations,
  updateSpmbStatus,
  deleteSpmbRegistration,
  resetWebsiteToDefaults
} from "./firebase-client.js";

const editorModal = document.getElementById("editorModal");
const editorForm = document.getElementById("editorForm");
const editorTitle = document.getElementById("editorTitle");
const resetConfirmModal = document.getElementById("resetConfirmModal");
const resetConfirmForm = document.getElementById("resetConfirmForm");
const resetPasswordInput = document.getElementById("resetPassword");
const resetPasswordError = document.getElementById("resetPasswordError");
const toast = document.getElementById("adminToast");

const newsCountEl = document.getElementById("newsCount");
const majorsCountEl = document.getElementById("majorsCount");
const menusCountEl = document.getElementById("menusCount");
const guestbookCountEl = document.getElementById("guestbookCount");
const galleryCountEl = document.getElementById("galleryCount");
const spmbCountEl = document.getElementById("spmbCount");

let editContext = null;
let guestbookEntries = [];
let spmbEntries = [];
let data = {};
let initialized = false;

const themeButtons = document.querySelectorAll("[data-theme-toggle]");
const applyTheme = (theme) => {
  const isDark = theme === "dark";
  if (isDark) document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
  themeButtons.forEach((button) => {
    button.textContent = isDark ? "☀️" : "🌙";
    button.setAttribute("aria-label", isDark ? "Gunakan tema terang" : "Gunakan tema gelap");
  });
};
applyTheme(localStorage.getItem("smkn1patrol_theme") || "light");
themeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const nextTheme = document.documentElement.hasAttribute("data-theme") ? "light" : "dark";
    localStorage.setItem("smkn1patrol_theme", nextTheme);
    applyTheme(nextTheme);
  });
});

const showToast = (message) => {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2800);
};

const saveConfigToDb = async (msg = "Perubahan berhasil disimpan ke Firestore.") => {
  try {
    await saveSiteConfig(data);
    showToast(msg);
    return true;
  } catch (error) {
    console.error("Gagal menyimpan konfigurasi:", error);
    showToast("Gagal menyimpan perubahan ke Firestore.");
    return false;
  }
};

const renderProfile = () => {
  const profile = data.profile || {};
  document.getElementById("schoolName").textContent = profile.name || "";
  document.getElementById("schoolIdentity").textContent =
    profile.npsn ? `NPSN ${profile.npsn} • ${profile.accreditation || ""}` : "";
  document.getElementById("schoolAddress").textContent = profile.address || "";
};

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await signOutAdmin();
  window.location.href = "login.html";
});

const switchMainView = (viewName) => {
  document.querySelectorAll(".admin-nav-button[data-view]").forEach((menu) => {
    menu.classList.toggle("active", menu.dataset.view === viewName);
  });
  document.querySelectorAll(".admin-view").forEach((view) => { view.hidden = true; });
  const targetView = document.getElementById(`${viewName}View`);
  if (targetView) targetView.hidden = false;
};

const switchSubtab = (subtabId) => {
  document.querySelectorAll(".admin-tab[data-subtab]").forEach((tab) => {
    const isActive = tab.dataset.subtab === subtabId;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  document.querySelectorAll(".admin-subview").forEach((panel) => {
    panel.hidden = panel.id !== subtabId;
  });
};

document.querySelectorAll(".admin-nav-button[data-view]").forEach((item) => {
  item.addEventListener("click", () => switchMainView(item.dataset.view));
});

document.querySelectorAll(".admin-tab[data-subtab]").forEach((tab) => {
  tab.addEventListener("click", () => switchSubtab(tab.dataset.subtab));
});

document.querySelectorAll("[data-open-view]").forEach((button) => {
  button.addEventListener("click", () => {
    const view = button.dataset.openView;
    switchMainView(view);
    if (button.dataset.subtabTarget) switchSubtab(button.dataset.subtabTarget);
    if (view === "news") openNewsEditor();
    if (view === "majors") openMajorEditor();
    if (view === "gallery") openGalleryEditor();
  });
});

const createActionButton = (label, className, onClick, title = "") => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  if (title) button.title = title;
  button.addEventListener("click", onClick);
  return button;
};

const appendEmptyRow = (tbody, colSpan, message) => {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = colSpan;
  cell.style.textAlign = "center";
  cell.style.color = "var(--text-muted)";
  cell.textContent = message;
  row.appendChild(cell);
  tbody.appendChild(row);
};

const moveConfigArrayItem = async (arrayKey, index, direction) => {
  const arr = data[arrayKey];
  const targetIndex = index + direction;
  if (!Array.isArray(arr) || targetIndex < 0 || targetIndex >= arr.length) return;
  [arr[index], arr[targetIndex]] = [arr[targetIndex], arr[index]];
  await saveConfigToDb("Urutan berhasil diperbarui.");
  renderAll();
};

const deleteConfigArrayItem = async (arrayKey, index, label) => {
  if (!window.confirm(`Hapus ${label} ini?`)) return;
  data[arrayKey].splice(index, 1);
  await saveConfigToDb();
  renderAll();
};

const moveCollectionItem = async (collectionKey, index, direction) => {
  const list = data[collectionKey];
  const targetIndex = index + direction;
  if (!Array.isArray(list) || targetIndex < 0 || targetIndex >= list.length) return;
  [list[index], list[targetIndex]] = [list[targetIndex], list[index]];
  try {
    if (collectionKey === "majors") {
      await Promise.all(list.map((m, idx) => saveMajorItem(m.id, { ...m, order: idx + 1 })));
    } else if (collectionKey === "gallery") {
      await Promise.all(list.map((g, idx) => saveGalleryItem(g.id, { ...g, order: idx + 1 })));
    }
    showToast("Urutan berhasil diperbarui.");
    data = await loadAdminAllData();
    renderAll();
  } catch {
    showToast("Gagal memperbarui urutan.");
  }
};

const renderLinkTable = (tbodyId, arrayKey, itemLabel, openFn) => {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;
  tbody.replaceChildren();
  const list = data[arrayKey] || [];
  if (list.length === 0) {
    appendEmptyRow(tbody, 4, `Belum ada ${itemLabel}.`);
    return;
  }
  list.forEach((item, index) => {
    const row = document.createElement("tr");
    [item.label, item.href, item.isExternal ? "Ya" : "Tidak"].forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    });
    const actions = document.createElement("td");
    actions.className = "admin-actions";
    actions.append(
      createActionButton("↑", "admin-action move", () => moveConfigArrayItem(arrayKey, index, -1), "Geser ke atas"),
      createActionButton("↓", "admin-action move", () => moveConfigArrayItem(arrayKey, index, 1), "Geser ke bawah"),
      createActionButton("Edit", "admin-action edit", () => openFn(arrayKey, index)),
      createActionButton("Hapus", "admin-action delete", () => deleteConfigArrayItem(arrayKey, index, itemLabel))
    );
    row.appendChild(actions);
    tbody.appendChild(row);
  });
};

const SITE_FIELD_SECTIONS = [
  {
    section: "Topbar & Brand Header",
    fields: [
      ["topbarNpsn", "Badge NPSN Topbar", "text"],
      ["email", "Email Resmi Sekolah", "email"],
      ["topbarAddress", "Alamat Singkat Topbar", "text", true],
      ["brandTitle", "Judul Brand Navbar", "text"],
      ["brandSubtitle", "Subjudul Brand Navbar", "text"],
      ["navCtaLabel", "Label Tombol CTA Navbar", "text"],
      ["navCtaHref", "Link Tombol CTA Navbar", "text"]
    ]
  },
  {
    section: "Hero Section & Portal Akses Cepat",
    fields: [
      ["heroPill", "Teks Pill Hero", "text"],
      ["heroKicker", "Subjudul Pembuka Hero", "text"],
      ["heroTitle", "Judul Utama Hero", "text"],
      ["heroDesc", "Deskripsi Hero", "textarea", true],
      ["heroPrimaryLabel", "Tombol Utama Hero", "text"],
      ["heroPrimaryHref", "Link Tombol Utama Hero", "text"],
      ["heroSecondaryLabel", "Tombol Kedua Hero", "text"],
      ["heroSecondaryHref", "Link Tombol Kedua Hero", "text"],
      ["quickPortalTitle", "Judul Kartu Portal Cepat", "text"],
      ["quickPortalStatus", "Label Status Portal", "text"]
    ]
  },
  {
    section: "Judul Section Halaman Utama",
    fields: [
      ["featuresTag", "Tag Section Keunggulan", "text"],
      ["featuresTitle", "Judul Section Keunggulan", "text"],
      ["featuresDesc", "Deskripsi Section Keunggulan", "textarea", true],
      ["majorsTag", "Tag Section Jurusan", "text"],
      ["majorsTitle", "Judul Section Jurusan", "text"],
      ["majorsDesc", "Deskripsi Section Jurusan", "textarea", true],
      ["newsTag", "Tag Section Berita", "text"],
      ["newsTitle", "Judul Section Berita", "text"],
      ["newsDesc", "Deskripsi Section Berita", "textarea", true],
      ["galleryTag", "Tag Section Galeri", "text"],
      ["galleryTitle", "Judul Section Galeri", "text"],
      ["galleryDesc", "Deskripsi Section Galeri", "textarea", true]
    ]
  },
  {
    section: "Banner CTA & Footer",
    fields: [
      ["ctaEyebrow", "Teks Kecil Atas CTA", "text"],
      ["ctaTitle", "Judul Banner CTA", "text"],
      ["ctaDesc", "Deskripsi Banner CTA", "textarea", true],
      ["ctaPrimaryLabel", "Tombol Utama CTA", "text"],
      ["ctaPrimaryHref", "Link Tombol Utama CTA", "text"],
      ["ctaSecondaryLabel", "Tombol Kedua CTA", "text"],
      ["ctaSecondaryHref", "Link Tombol Kedua CTA", "text"],
      ["footerBrandTitle", "Judul Brand Footer", "text"],
      ["footerMeta", "Info NPSN / Kode Pos Footer", "text"],
      ["footerDesc", "Deskripsi Sekolah di Footer", "textarea", true],
      ["footerAddress", "Alamat Lengkap Footer", "textarea", true],
      ["footerCopyright", "Teks Hak Cipta Footer", "text"],
      ["footerCredit", "Teks Kredit Footer", "text"]
    ]
  }
];

const renderDynamicForm = (formEl, sections, getValue, submitLabel) => {
  if (!formEl) return;
  formEl.replaceChildren();

  sections.forEach((group) => {
    const heading = document.createElement("div");
    heading.className = "admin-form-section-title";
    heading.textContent = group.section;
    formEl.appendChild(heading);

    group.fields.forEach(([key, label, type, fullWidth, helper]) => {
      const wrap = document.createElement("div");
      wrap.className = fullWidth ? "form-group admin-form-full" : "form-group";
      wrap.style.marginBottom = "0";
      const lbl = document.createElement("label");
      lbl.htmlFor = `${formEl.id}-${key}`;
      lbl.textContent = label;
      const input = type === "textarea"
        ? document.createElement("textarea")
        : document.createElement("input");
      if (type === "textarea") input.rows = 3;
      else input.type = type;
      input.id = `${formEl.id}-${key}`;
      input.name = key;
      input.className = "form-control";
      input.required = true;
      input.value = getValue(key) ?? "";
      wrap.append(lbl, input);
      if (helper) {
        const small = document.createElement("small");
        small.style.color = "var(--text-muted)";
        small.style.display = "block";
        small.style.marginTop = "0.25rem";
        small.textContent = helper;
        wrap.appendChild(small);
      }
      formEl.appendChild(wrap);
    });
  });

  const submitWrap = document.createElement("div");
  submitWrap.className = "admin-form-full";
  submitWrap.style.marginTop = "0.6rem";
  const submitBtn = document.createElement("button");
  submitBtn.type = "submit";
  submitBtn.className = "btn btn-primary admin-full-btn";
  submitBtn.textContent = submitLabel;
  submitWrap.appendChild(submitBtn);
  formEl.appendChild(submitWrap);
};

const renderSiteContentForm = () => {
  const form = document.getElementById("siteContentForm");
  renderDynamicForm(
    form,
    SITE_FIELD_SECTIONS,
    (key) => data.site?.[key],
    "Simpan Perubahan Teks Beranda"
  );
};

const renderProfilPageForm = () => {
  const form = document.getElementById("profilPageForm");
  const profil = data.profilPage || {};
  const profile = data.profile || {};
  const sections = [
    {
      section: "Identitas Satuan Pendidikan",
      fields: [
        ["name", "Nama Lengkap Sekolah", "text"],
        ["shortName", "Nama Singkat Sekolah", "text"],
        ["npsn", "NPSN", "text"],
        ["accreditation", "Akreditasi", "text"],
        ["statusLabel", "Status / Akreditasi (Halaman Profil)", "text"],
        ["email", "Email Resmi", "email"],
        ["address", "Alamat Lengkap Sekolah", "textarea", true]
      ]
    },
    {
      section: "Header & Visi Misi Sekolah",
      fields: [
        ["heroTitle", "Judul Header Profil", "text"],
        ["heroDesc", "Deskripsi Header Profil", "textarea", true],
        ["vision", "Visi Sekolah", "textarea", true],
        ["missionsText", "Misi Utama (satu poin per baris)", "textarea", true, "Pisahkan setiap poin misi dengan baris baru (Enter)."]
      ]
    },
    {
      section: "Unit Pendukung: LSP-P1 & BKK",
      fields: [
        ["unitsTag", "Tag Section Unit Pendukung", "text"],
        ["unitsTitle", "Judul Section Unit Pendukung", "text"],
        ["unitsDesc", "Deskripsi Section Unit Pendukung", "textarea", true],
        ["lspBadge", "Badge LSP-P1", "text"],
        ["lspTitle", "Judul Kartu LSP-P1", "text"],
        ["lspDesc", "Deskripsi LSP-P1", "textarea", true],
        ["lspPointsText", "Poin Keunggulan LSP-P1 (satu poin per baris)", "textarea", true],
        ["bkkBadge", "Badge BKK", "text"],
        ["bkkTitle", "Judul Kartu BKK", "text"],
        ["bkkDesc", "Deskripsi BKK", "textarea", true],
        ["bkkPointsText", "Poin Layanan BKK (satu poin per baris)", "textarea", true]
      ]
    }
  ];

  const getVal = (key) => {
    if (key in profile) return profile[key];
    if (key === "missionsText") return (profil.missions || []).join("\n");
    if (key === "lspPointsText") return (profil.lspPoints || []).join("\n");
    if (key === "bkkPointsText") return (profil.bkkPoints || []).join("\n");
    return profil[key];
  };

  renderDynamicForm(form, sections, getVal, "Simpan Perubahan Halaman Profil");
};

const renderSpmbPageForm = () => {
  const form = document.getElementById("spmbPageForm");
  const spmb = data.spmbPage || {};
  const sections = [
    {
      section: "Header & Status Pendaftaran PCMB",
      fields: [
        ["heroTitle", "Judul Halaman PCMB", "text"],
        ["statusBadge", "Status Pendaftaran (misal: Pendaftaran Dibuka)", "text"],
        ["academicYear", "Tahun Pelajaran", "text"],
        ["scheduleText", "Jadwal / Gelombang Pendaftaran", "text"],
        ["heroDesc", "Deskripsi Header PCMB", "textarea", true]
      ]
    },
    {
      section: "Alur Pendaftaran & Jalur Penerimaan",
      fields: [
        ["stepsTag", "Tag Alur Pendaftaran", "text"],
        ["stepsTitle", "Judul Alur Pendaftaran", "text"],
        ["stepsDesc", "Deskripsi Alur Pendaftaran", "textarea", true],
        ["stepsText", "Langkah Pendaftaran (format: Nomor | Judul | Deskripsi per baris)", "textarea", true, "Contoh: 01 | Persiapan Dokumen | Siapkan KK, Akta, dan Rapor."],
        ["tracksText", "Jalur Penerimaan (format: Nama Jalur | Penjelasan per baris)", "textarea", true, "Contoh: Jalur Afirmasi | Diperuntukkan bagi calon murid KETM."],
        ["documentsText", "Daftar Dokumen Umum (satu berkas per baris)", "textarea", true]
      ]
    },
    {
      section: "Posko Layanan Informasi PCMB",
      fields: [
        ["poskoEyebrow", "Eyebrow Posko", "text"],
        ["poskoTitle", "Judul Posko", "text"],
        ["poskoDesc", "Deskripsi Posko Layanan", "textarea", true]
      ]
    }
  ];

  const getVal = (key) => {
    if (key === "stepsText") {
      return (spmb.steps || []).map((s) => `${s.num} | ${s.title} | ${s.desc}`).join("\n");
    }
    if (key === "tracksText") {
      return (spmb.tracks || []).map((t) => `${t.name} | ${t.desc}`).join("\n");
    }
    if (key === "documentsText") {
      return (spmb.documents || []).join("\n");
    }
    return spmb[key];
  };

  renderDynamicForm(form, sections, getVal, "Simpan Perubahan Halaman PCMB");
};

const renderKontakPageForm = () => {
  const form = document.getElementById("kontakPageForm");
  const kontak = data.kontakPage || {};
  const sections = [
    {
      section: "Informasi Kontak, Jam Layanan & Buku Tamu",
      fields: [
        ["heroTitle", "Judul Halaman Kontak", "text"],
        ["operationalHours", "Jam Operasional", "text"],
        ["mapsUrl", "URL Google Maps", "text", true],
        ["heroDesc", "Deskripsi Header Kontak", "textarea", true],
        ["purposesText", "Pilihan Keperluan Buku Tamu (satu opsi per baris)", "textarea", true]
      ]
    }
  ];

  const getVal = (key) => {
    if (key === "purposesText") return (kontak.purposes || []).join("\n");
    return kontak[key];
  };

  renderDynamicForm(form, sections, getVal, "Simpan Perubahan Halaman Kontak");
};

const renderAll = () => {
  renderProfile();
  const newsTable = document.getElementById("newsTable");
  const majorsTable = document.getElementById("majorsTable");
  const quickLinksTable = document.getElementById("quickLinksTable");
  const featuresTable = document.getElementById("featuresTable");
  const heroStatsTable = document.getElementById("heroStatsTable");
  const galleryTable = document.getElementById("galleryTable");

  if (newsCountEl) newsCountEl.textContent = String((data.news || []).length);
  if (majorsCountEl) majorsCountEl.textContent = String((data.majors || []).length);
  if (menusCountEl) {
    menusCountEl.textContent = String(
      (data.navLinks || []).length + (data.footerNavLinks || []).length + (data.footerServiceLinks || []).length
    );
  }
  if (galleryCountEl) galleryCountEl.textContent = String((data.gallery || []).length);

  // News Table
  newsTable.replaceChildren();
  if ((data.news || []).length === 0) {
    appendEmptyRow(newsTable, 4, "Belum ada berita. Klik '+ Tambah Berita' untuk menambahkan.");
  } else {
    const latestNews = [...data.news]
      .filter((item) => item.isNewUpload)
      .sort((a, b) => (Number(b.uploadedAt) || 0) - (Number(a.uploadedAt) || 0))[0];
    data.news.forEach((item, index) => {
      const row = document.createElement("tr");
      const titleCell = document.createElement("td");
      titleCell.textContent = item.title;
      if (latestNews && item.id === latestNews.id) {
        const tag = document.createElement("span");
        tag.className = "news-badge-latest";
        tag.style.marginLeft = "0.5rem";
        tag.setAttribute("aria-label", "Berita terbaru");
        tag.textContent = "📌 Terbaru";
        titleCell.appendChild(tag);
      }
      row.appendChild(titleCell);
      [item.category, item.date].forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      });
      const actions = document.createElement("td");
      actions.className = "admin-actions";
      actions.append(
        createActionButton("Edit", "admin-action edit", () => openNewsEditor(index)),
        createActionButton("Hapus", "admin-action delete", async () => {
          if (!window.confirm("Hapus berita ini?")) return;
          await deleteNewsItem(item.id);
          data = await loadAdminAllData();
          showToast("Berita berhasil dihapus.");
          renderAll();
        })
      );
      row.appendChild(actions);
      newsTable.appendChild(row);
    });
  }

  // Majors Table
  majorsTable.replaceChildren();
  if ((data.majors || []).length === 0) {
    appendEmptyRow(majorsTable, 4, "Belum ada jurusan. Klik '+ Tambah Jurusan' untuk menambahkan.");
  } else {
    data.majors.forEach((item, index) => {
      const row = document.createElement("tr");
      [item.code, item.name, item.category].forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      });
      const actions = document.createElement("td");
      actions.className = "admin-actions";
      actions.append(
        createActionButton("↑", "admin-action move", () => moveCollectionItem("majors", index, -1), "Geser ke atas"),
        createActionButton("↓", "admin-action move", () => moveCollectionItem("majors", index, 1), "Geser ke bawah"),
        createActionButton("Edit", "admin-action edit", () => openMajorEditor(index)),
        createActionButton("Hapus", "admin-action delete", async () => {
          if (!window.confirm("Hapus jurusan ini?")) return;
          await deleteMajorItem(item.id);
          data = await loadAdminAllData();
          showToast("Jurusan berhasil dihapus.");
          renderAll();
        })
      );
      row.appendChild(actions);
      majorsTable.appendChild(row);
    });
  }

  // Gallery Table
  if (galleryTable) {
    galleryTable.replaceChildren();
    if ((data.gallery || []).length === 0) {
      appendEmptyRow(galleryTable, 5, "Belum ada dokumentasi foto. Klik '+ Tambah Foto'.");
    } else {
      data.gallery.forEach((item, index) => {
        const row = document.createElement("tr");
        const imageCell = document.createElement("td");
        const image = document.createElement("img");
        image.src = item.image;
        image.alt = item.title;
        image.className = "admin-gallery-thumb";
        imageCell.appendChild(image);
        row.appendChild(imageCell);
        [item.title, item.category, item.date].forEach((value) => {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.appendChild(cell);
        });
        const actions = document.createElement("td");
        actions.className = "admin-actions";
        actions.append(
          createActionButton("↑", "admin-action move", () => moveCollectionItem("gallery", index, -1), "Geser ke atas"),
          createActionButton("↓", "admin-action move", () => moveCollectionItem("gallery", index, 1), "Geser ke bawah"),
          createActionButton("Edit", "admin-action edit", () => openGalleryEditor(index)),
          createActionButton("Hapus", "admin-action delete", async () => {
            if (!window.confirm("Hapus foto dokumentasi ini?")) return;
            await deleteGalleryItem(item.id);
            data = await loadAdminAllData();
            showToast("Foto dokumentasi berhasil dihapus.");
            renderAll();
          })
        );
        row.appendChild(actions);
        galleryTable.appendChild(row);
      });
    }
  }

  renderLinkTable("navLinksTable", "navLinks", "menu navigasi", openLinkEditor);
  renderLinkTable("footerNavTable", "footerNavLinks", "tautan footer", openLinkEditor);
  renderLinkTable("footerServiceTable", "footerServiceLinks", "tautan layanan footer", openLinkEditor);

  if (quickLinksTable) {
    quickLinksTable.replaceChildren();
    if ((data.quickLinks || []).length === 0) {
      appendEmptyRow(quickLinksTable, 4, "Belum ada portal akses cepat.");
    } else {
      data.quickLinks.forEach((item, index) => {
        const row = document.createElement("tr");
        [item.title, item.subtitle, item.href].forEach((val) => {
          const cell = document.createElement("td");
          cell.textContent = val;
          row.appendChild(cell);
        });
        const actions = document.createElement("td");
        actions.className = "admin-actions";
        actions.append(
          createActionButton("↑", "admin-action move", () => moveConfigArrayItem("quickLinks", index, -1), "Geser ke atas"),
          createActionButton("↓", "admin-action move", () => moveConfigArrayItem("quickLinks", index, 1), "Geser ke bawah"),
          createActionButton("Edit", "admin-action edit", () => openQuickLinkEditor(index)),
          createActionButton("Hapus", "admin-action delete", () => deleteConfigArrayItem("quickLinks", index, "portal akses cepat"))
        );
        row.appendChild(actions);
        quickLinksTable.appendChild(row);
      });
    }
  }

  if (featuresTable) {
    featuresTable.replaceChildren();
    if ((data.features || []).length === 0) {
      appendEmptyRow(featuresTable, 4, "Belum ada kartu keunggulan.");
    } else {
      data.features.forEach((item, index) => {
        const row = document.createElement("tr");
        [item.icon, item.title, item.desc].forEach((val) => {
          const cell = document.createElement("td");
          cell.textContent = val;
          row.appendChild(cell);
        });
        const actions = document.createElement("td");
        actions.className = "admin-actions";
        actions.append(
          createActionButton("↑", "admin-action move", () => moveConfigArrayItem("features", index, -1), "Geser ke atas"),
          createActionButton("↓", "admin-action move", () => moveConfigArrayItem("features", index, 1), "Geser ke bawah"),
          createActionButton("Edit", "admin-action edit", () => openFeatureEditor(index)),
          createActionButton("Hapus", "admin-action delete", () => deleteConfigArrayItem("features", index, "kartu keunggulan"))
        );
        row.appendChild(actions);
        featuresTable.appendChild(row);
      });
    }
  }

  if (heroStatsTable) {
    heroStatsTable.replaceChildren();
    if ((data.heroStats || []).length === 0) {
      appendEmptyRow(heroStatsTable, 3, "Belum ada statistik hero.");
    } else {
      data.heroStats.forEach((item, index) => {
        const row = document.createElement("tr");
        [item.value, item.label].forEach((val) => {
          const cell = document.createElement("td");
          cell.textContent = val;
          row.appendChild(cell);
        });
        const actions = document.createElement("td");
        actions.className = "admin-actions";
        actions.append(
          createActionButton("↑", "admin-action move", () => moveConfigArrayItem("heroStats", index, -1), "Geser ke atas"),
          createActionButton("↓", "admin-action move", () => moveConfigArrayItem("heroStats", index, 1), "Geser ke bawah"),
          createActionButton("Edit", "admin-action edit", () => openHeroStatEditor(index)),
          createActionButton("Hapus", "admin-action delete", () => deleteConfigArrayItem("heroStats", index, "statistik hero"))
        );
        row.appendChild(actions);
        heroStatsTable.appendChild(row);
      });
    }
  }

  renderSiteContentForm();
  renderProfilPageForm();
  renderSpmbPageForm();
  renderKontakPageForm();
};

// News EYD Templates + Hijri Calendar Helpers
const NEWS_CATEGORIES = [
  "PCMB / PPDB",
  "Akademik & LSP",
  "BKK & Karir",
  "Humas & Industri",
  "Prestasi Siswa",
  "Bantuan & PIP",
  "Dapodik & Operator",
  "Pengumuman Sekolah"
];

const GREGORIAN_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const HIJRI_MONTHS = [
  "Muharram", "Safar", "Rabiul Awal", "Rabiul Akhir",
  "Jumadil Awal", "Jumadil Akhir", "Rajab", "Syakban",
  "Ramadan", "Syawal", "Zulkaidah", "Zulhijah"
];

const createHijriFormatter = () => {
  try {
    return new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      day: "numeric", month: "numeric", year: "numeric"
    });
  } catch {
    return new Intl.DateTimeFormat("en-u-ca-islamic", {
      day: "numeric", month: "numeric", year: "numeric"
    });
  }
};
const hijriFormatter = createHijriFormatter();

const toHijriParts = (date) => {
  const parts = Object.fromEntries(
    hijriFormatter.formatToParts(date).map((part) => [part.type, part.value])
  );
  return {
    day: Number(parts.day) || 1,
    month: Number(parts.month) || 1,
    year: Number(parts.year) || 1448
  };
};

const hijriToGregorian = (hy, hm, hd) => {
  const anchor = Date.UTC(2026, 11, 17);
  const approxDays = Math.round((hy - 1448) * 354.367 + (hm - 7) * 29.53 + (hd - 8));
  const approxMs = anchor + approxDays * 86400000;
  let fallback29 = null;

  for (let offset = -45; offset <= 45; offset += 1) {
    const candidate = new Date(approxMs + offset * 86400000);
    const h = toHijriParts(candidate);
    if (h.year === hy && h.month === hm) {
      if (h.day === hd) return candidate;
      if (hd === 30 && h.day === 29) fallback29 = candidate;
    }
  }
  return fallback29;
};

const formatGregorianDate = (date) =>
  `${date.getDate()} ${GREGORIAN_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
const formatHijriDate = (hijri) =>
  `${hijri.day} ${HIJRI_MONTHS[hijri.month - 1] || ""} ${hijri.year} H`;
const formatDateByMode = (date, hijri, mode) => {
  if (mode === "gregorian") return formatGregorianDate(date);
  if (mode === "both") return `${formatGregorianDate(date)} / ${formatHijriDate(hijri)}`;
  return formatHijriDate(hijri);
};
const toInputDateValue = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const getIndonesianDate = () => formatHijriDate(toHijriParts(new Date()));

const getNewsTemplates = () => {
  const today = getIndonesianDate();
  return [
    {
      id: "spmb",
      label: "PCMB / PPDB — Pembukaan Pendaftaran Murid Baru",
      title: "Informasi Resmi Pendaftaran PCMB / PPDB SMKN 1 PATROL Tahun Pelajaran Baru",
      category: "PCMB / PPDB",
      date: today,
      summary: "SMKN 1 PATROL membuka layanan informasi dan pendaftaran Sistem Penerimaan Murid Baru (PCMB) melalui jalur Afirmasi, Prestasi, Perpindahan Tugas, dan Domisili sesuai ketentuan Dinas Pendidikan Provinsi Jawa Barat.",
      content: "SMK Negeri 1 Patrol mengundang lulusan SMP/MTs sederajat untuk bergabung dalam program keahlian unggulan di bidang Teknologi Informasi serta Teknologi dan Rekayasa. Calon peserta didik diharapkan menyiapkan dokumen persyaratan berupa Kartu Keluarga (KK), Akta Kelahiran, Ijazah atau Surat Keterangan Lulus (SKL), serta buku rapor semester 1 sampai dengan 5."
    },
    {
      id: "lsp",
      label: "Akademik & LSP — Pelaksanaan Uji Kompetensi Keahlian (UKK)",
      title: "Pelaksanaan Uji Kompetensi Keahlian Berstandar BNSP melalui LSP-P1 SMKN 1 PATROL",
      category: "Akademik & LSP",
      date: today,
      summary: "Peserta didik kelas XII mengikuti Uji Kompetensi Keahlian (UKK) melalui LSP-P1 SMKN 1 PATROL guna memperoleh sertifikat kompetensi profesi yang diakui secara nasional oleh dunia industri.",
      content: "Lembaga Sertifikasi Profesi Pihak Pertama (LSP-P1) SMKN 1 PATROL menyelenggarakan Uji Kompetensi Keahlian (UKK) berstandar Badan Nasional Sertifikasi Profesi (BNSP) bagi seluruh peserta didik tingkat akhir."
    },
    {
      id: "bkk",
      label: "BKK & Karir — Rekrutmen Tenaga Kerja Mitra Industri",
      title: "Rekrutmen dan Penyaluran Alumni Bersama Bursa Kerja Khusus (BKK) SMKN 1 PATROL",
      category: "BKK & Karir",
      date: today,
      summary: "Bursa Kerja Khusus (BKK) SMKN 1 PATROL memfasilitasi seleksi rekrutmen tenaga kerja bersama perusahaan mitra industri di Jawa Barat bagi lulusan dan alumni.",
      content: "Dalam rangka mempercepat penyerapan lulusan di dunia kerja, Bursa Kerja Khusus (BKK) SMKN 1 PATROL kembali menjalin kerja sama rekrutmen langsung dengan perusahaan manufaktur dan teknologi terkemuka."
    },
    {
      id: "agenda",
      label: "Pengumuman Sekolah — Pembagian Rapor & Agenda Akademik",
      title: "Pengumuman Pembagian Rapor Hasil Belajar dan Agenda Akhir Semester",
      category: "Pengumuman Sekolah",
      date: today,
      summary: "Informasi resmi mengenai jadwal pembagian rapor hasil belajar semester serta ketentuan kegiatan belajar mengajar di SMKN 1 Patrol.",
      content: "Diberitahukan kepada seluruh orang tua/wali murid dan peserta didik SMKN 1 Patrol bahwa kegiatan pembagian rapor hasil belajar semester akan dilaksanakan sesuai jadwal kurikulum."
    }
  ];
};

const field = (name, label, value = "", type = "text", required = true, options = null, datalistId = null) => {
  const wrapper = document.createElement("div");
  wrapper.className = "form-group";
  const labelElement = document.createElement("label");
  labelElement.htmlFor = `editor-${name}`;
  labelElement.textContent = label;

  let input;
  if (type === "select" && Array.isArray(options)) {
    input = document.createElement("select");
    options.forEach((opt) => {
      const optionEl = document.createElement("option");
      optionEl.value = opt.value;
      optionEl.textContent = opt.label;
      input.appendChild(optionEl);
    });
  } else if (type === "textarea") {
    input = document.createElement("textarea");
    input.rows = name === "content" ? 5 : 3;
  } else {
    input = document.createElement("input");
    input.type = type;
    if (datalistId) input.setAttribute("list", datalistId);
  }

  input.id = `editor-${name}`;
  input.name = name;
  input.className = "form-control";
  input.required = required;
  input.value = value;

  wrapper.append(labelElement, input);

  if (datalistId && Array.isArray(options)) {
    const datalist = document.createElement("datalist");
    datalist.id = datalistId;
    options.forEach((optValue) => {
      const optionEl = document.createElement("option");
      optionEl.value = optValue;
      datalist.appendChild(optionEl);
    });
    wrapper.appendChild(datalist);
  }

  return wrapper;
};

const resizeGalleryImage = (file) => new Promise((resolve, reject) => {
  if (!file || !file.type.startsWith("image/")) {
    reject(new Error("Pilih file gambar yang valid."));
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => reject(new Error("Foto tidak dapat dibaca."));
  reader.onload = () => {
    const image = new Image();
    image.onerror = () => reject(new Error("Format foto tidak didukung."));
    image.onload = () => {
      const maxDimension = 1024;
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Foto tidak dapat diproses."));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      let dataUrl = canvas.toDataURL("image/jpeg", 0.78);
      if (dataUrl.length > 520000) {
        dataUrl = canvas.toDataURL("image/jpeg", 0.58);
      }
      if (dataUrl.length > 580000) {
        reject(new Error("Ukuran hasil kompresi masih terlalu besar untuk database. Gunakan gambar beresolusi lebih kecil."));
        return;
      }
      resolve(dataUrl);
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
});

const createNewsDatePanel = (initialDateText, labelText = "Tanggal Publikasi (Otomatis dari Kalender)") => {
  const now = new Date();
  const currentHijri = toHijriParts(now);

  const panel = document.createElement("div");
  panel.className = "admin-date-panel";

  const top = document.createElement("div");
  top.className = "admin-date-panel-top";

  const titleLabel = document.createElement("label");
  titleLabel.htmlFor = "hijriDaySelect";
  titleLabel.textContent = labelText;

  const modeSelect = document.createElement("select");
  modeSelect.id = "newsDateMode";
  modeSelect.className = "form-control admin-date-mode";
  [
    { value: "hijri", label: "Format: Kalender Hijriah" },
    { value: "both", label: "Format: Masehi & Hijriah" },
    { value: "gregorian", label: "Format: Kalender Masehi" }
  ].forEach((opt) => {
    const optionEl = document.createElement("option");
    optionEl.value = opt.value;
    optionEl.textContent = opt.label;
    modeSelect.appendChild(optionEl);
  });

  top.append(titleLabel, modeSelect);

  const grid = document.createElement("div");
  grid.className = "admin-hijri-grid";

  const makeControlWrap = (forId, text, control) => {
    const wrap = document.createElement("div");
    const subLabel = document.createElement("label");
    subLabel.className = "admin-date-sublabel";
    subLabel.htmlFor = forId;
    subLabel.textContent = text;
    wrap.append(subLabel, control);
    return wrap;
  };

  const hijriDaySelect = document.createElement("select");
  hijriDaySelect.id = "hijriDaySelect";
  hijriDaySelect.className = "form-control";
  for (let d = 1; d <= 30; d += 1) {
    const opt = document.createElement("option");
    opt.value = String(d);
    opt.textContent = String(d);
    hijriDaySelect.appendChild(opt);
  }

  const hijriMonthSelect = document.createElement("select");
  hijriMonthSelect.id = "hijriMonthSelect";
  hijriMonthSelect.className = "form-control";
  HIJRI_MONTHS.forEach((monthName, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx + 1);
    opt.textContent = monthName;
    hijriMonthSelect.appendChild(opt);
  });

  const hijriYearSelect = document.createElement("select");
  hijriYearSelect.id = "hijriYearSelect";
  hijriYearSelect.className = "form-control";
  for (let y = currentHijri.year - 5; y <= currentHijri.year + 7; y += 1) {
    const opt = document.createElement("option");
    opt.value = String(y);
    opt.textContent = `${y} H`;
    hijriYearSelect.appendChild(opt);
  }

  const gregorianInput = document.createElement("input");
  gregorianInput.type = "date";
  gregorianInput.id = "gregorianDatePicker";
  gregorianInput.className = "form-control";
  gregorianInput.value = toInputDateValue(now);

  hijriDaySelect.value = String(currentHijri.day);
  hijriMonthSelect.value = String(currentHijri.month);
  hijriYearSelect.value = String(currentHijri.year);

  grid.append(
    makeControlWrap("hijriDaySelect", "Tanggal (H)", hijriDaySelect),
    makeControlWrap("hijriMonthSelect", "Bulan Hijriah", hijriMonthSelect),
    makeControlWrap("hijriYearSelect", "Tahun (H)", hijriYearSelect),
    makeControlWrap("gregorianDatePicker", "Tanggal Masehi", gregorianInput)
  );

  const outputInput = document.createElement("input");
  outputInput.type = "hidden";
  outputInput.id = "editor-date";
  outputInput.name = "date";

  const previewBox = document.createElement("div");
  previewBox.className = "admin-date-preview";
  const previewCaption = document.createElement("span");
  previewCaption.textContent = "Tanggal otomatis terpilih:";
  const previewValue = document.createElement("strong");
  previewValue.id = "newsDatePreview";
  previewBox.append(previewCaption, previewValue);

  const setDateValue = (text) => {
    outputInput.value = text;
    previewValue.textContent = text;
  };

  const ensureYearOption = (year) => {
    if (![...hijriYearSelect.options].some((o) => o.value === String(year))) {
      const extra = document.createElement("option");
      extra.value = String(year);
      extra.textContent = `${year} H`;
      hijriYearSelect.appendChild(extra);
    }
  };

  const applyFromGregorian = () => {
    if (!gregorianInput.value) return;
    const [y, m, d] = gregorianInput.value.split("-").map(Number);
    const picked = new Date(y, m - 1, d);
    const h = toHijriParts(picked);
    hijriDaySelect.value = String(h.day);
    hijriMonthSelect.value = String(h.month);
    ensureYearOption(h.year);
    hijriYearSelect.value = String(h.year);
    setDateValue(formatDateByMode(picked, h, modeSelect.value));
  };

  const applyFromHijri = () => {
    const hy = Number(hijriYearSelect.value);
    const hm = Number(hijriMonthSelect.value);
    const hd = Number(hijriDaySelect.value);
    const matched = hijriToGregorian(hy, hm, hd);
    if (matched) {
      const actualHijri = toHijriParts(matched);
      hijriDaySelect.value = String(actualHijri.day);
      gregorianInput.value = toInputDateValue(matched);
      setDateValue(formatDateByMode(matched, actualHijri, modeSelect.value));
    } else {
      setDateValue(formatHijriDate({ day: hd, month: hm, year: hy }));
    }
  };

  const initText = (initialDateText || "").trim();
  const hijriMatch = initText.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\s*H\b/);
  const gregMatch = initText.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?!\s*H)/);
  if (hijriMatch) {
    const hMonthIdx = HIJRI_MONTHS.findIndex((m) => m.toLowerCase() === hijriMatch[2].toLowerCase());
    if (hMonthIdx >= 0) {
      ensureYearOption(Number(hijriMatch[3]));
      hijriDaySelect.value = String(Number(hijriMatch[1]));
      hijriMonthSelect.value = String(hMonthIdx + 1);
      hijriYearSelect.value = String(Number(hijriMatch[3]));
      modeSelect.value = initText.includes("/") ? "both" : "hijri";
      applyFromHijri();
    } else {
      setDateValue(initText);
    }
  } else if (gregMatch) {
    const gMonthIdx = GREGORIAN_MONTHS.findIndex((m) => m.toLowerCase() === gregMatch[2].toLowerCase());
    if (gMonthIdx >= 0) {
      const parsedGreg = new Date(Number(gregMatch[3]), gMonthIdx, Number(gregMatch[1]));
      gregorianInput.value = toInputDateValue(parsedGreg);
      modeSelect.value = "gregorian";
      applyFromGregorian();
    } else {
      setDateValue(initText);
    }
  } else {
    setDateValue(initText || formatDateByMode(now, currentHijri, modeSelect.value));
  }

  hijriDaySelect.addEventListener("change", applyFromHijri);
  hijriMonthSelect.addEventListener("change", applyFromHijri);
  hijriYearSelect.addEventListener("change", applyFromHijri);
  gregorianInput.addEventListener("change", applyFromGregorian);
  modeSelect.addEventListener("change", applyFromHijri);
  panel.syncFromCurrentDate = () => applyFromGregorian();

  panel.append(top, grid, outputInput, previewBox);
  return panel;
};

const createTemplatePicker = (templates, datePanel) => {
  const box = document.createElement("div");
  box.className = "admin-template-box";

  const header = document.createElement("div");
  header.className = "admin-template-header";

  const label = document.createElement("label");
  label.className = "admin-template-label";
  label.htmlFor = "newsTemplateSelect";
  label.textContent = "Referensi Pilihan Berita Siap Publikasi";

  const badge = document.createElement("span");
  badge.className = "admin-template-badge";
  badge.textContent = "Tata Bahasa EYD";

  header.append(label, badge);

  const select = document.createElement("select");
  select.id = "newsTemplateSelect";
  select.className = "form-control";

  const defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.textContent = "-- Pilih referensi berita atau tulis manual --";
  select.appendChild(defaultOpt);

  templates.forEach((tpl) => {
    const opt = document.createElement("option");
    opt.value = tpl.id;
    opt.textContent = tpl.label;
    select.appendChild(opt);
  });

  const hint = document.createElement("p");
  hint.className = "admin-template-hint";
  hint.textContent = "Memilih referensi akan mengisi Judul, Kategori, Tanggal, Ringkasan, dan Isi Berita secara otomatis sesuai kaidah EYD.";

  select.addEventListener("change", () => {
    const selected = templates.find((tpl) => tpl.id === select.value);
    const titleInput = document.getElementById("editor-title");
    const categoryInput = document.getElementById("editor-category");
    const summaryInput = document.getElementById("editor-summary");
    const contentInput = document.getElementById("editor-content");

    if (!selected) {
      titleInput.value = "";
      categoryInput.value = "";
      summaryInput.value = "";
      contentInput.value = "";
      if (datePanel && datePanel.syncFromCurrentDate) datePanel.syncFromCurrentDate();
      return;
    }

    titleInput.value = selected.title;
    categoryInput.value = selected.category;
    summaryInput.value = selected.summary;
    contentInput.value = selected.content;
    if (datePanel && datePanel.syncFromCurrentDate) datePanel.syncFromCurrentDate();
  });

  box.append(header, select, hint);
  return box;
};

const openEditor = (title, fields, context, extraTopNode = null, datePanel = null) => {
  editorTitle.textContent = title;
  editorForm.replaceChildren();
  if (extraTopNode) editorForm.appendChild(extraTopNode);

  if (context.type === "news" || context.type === "gallery") {
    editorForm.appendChild(field(...fields[0]));
    editorForm.appendChild(field(...fields[1]));
    if (datePanel) editorForm.appendChild(datePanel);
    fields.slice(2).forEach((item) => editorForm.appendChild(field(...item)));
  } else {
    fields.forEach((item) => editorForm.appendChild(field(...item)));
  }

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "btn btn-primary admin-full-btn";
  submit.textContent = context.index === null && context.type === "news"
    ? "Publikasikan Berita"
    : "Simpan Perubahan";
  editorForm.appendChild(submit);
  editContext = context;
  editorModal.classList.add("open");
};

const openNewsEditor = (index = null) => {
  const isNew = index === null;
  const item = isNew
    ? { title: "", category: "", date: getIndonesianDate(), summary: "", content: "" }
    : data.news[index];
  const datePanel = createNewsDatePanel(item.date);
  const templatePicker = createTemplatePicker(getNewsTemplates(), datePanel);

  openEditor(isNew ? "Tambah Berita" : "Edit Berita", [
    ["title", "Judul", item.title],
    ["category", "Kategori", item.category, "text", true, NEWS_CATEGORIES, "newsCategoryOptions"],
    ["summary", "Ringkasan", item.summary, "textarea"],
    ["content", "Isi Berita", item.content, "textarea"]
  ], { type: "news", index, id: item.id || null }, templatePicker, datePanel);
};

const openMajorEditor = (index = null) => {
  const item = index === null
    ? { code: "", category: "tik", name: "", duration: "3 Tahun", desc: "", careers: "" }
    : { ...data.majors[index], careers: (data.majors[index].careers || []).join(", ") };
  openEditor(index === null ? "Tambah Jurusan" : "Edit Jurusan", [
    ["code", "Kode Jurusan", item.code],
    ["category", "Bidang Keahlian", item.category, "select", true, [
      { value: "tik", label: "Teknologi Informasi (tik)" },
      { value: "teknologi", label: "Teknologi & Rekayasa (teknologi)" },
      { value: "bisnis", label: "Bisnis & Manajemen (bisnis)" },
      { value: "pariwisata", label: "Pariwisata & Layanan (pariwisata)" }
    ]],
    ["name", "Nama Jurusan", item.name],
    ["duration", "Durasi", item.duration],
    ["desc", "Deskripsi", item.desc, "textarea"],
    ["careers", "Prospek Karir (pisahkan koma)", item.careers, "textarea"]
  ], { type: "major", index, id: item.id || null });
};

const createGalleryUploadPanel = (item) => {
  const panel = document.createElement("div");
  panel.className = "admin-gallery-upload";
  const label = document.createElement("label");
  label.htmlFor = "galleryFile";
  label.textContent = "Unggah Foto dari Perangkat";
  const input = document.createElement("input");
  input.type = "file";
  input.id = "galleryFile";
  input.accept = "image/jpeg,image/png,image/webp";
  input.className = "form-control";
  const hint = document.createElement("small");
  hint.textContent = "Maksimal 2 MB. Foto akan dikompres otomatis untuk disimpan di Firestore.";
  const preview = document.createElement("img");
  preview.className = "admin-gallery-preview";
  preview.alt = "Pratinjau foto";
  if (item.image) preview.src = item.image;
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast("Ukuran foto terlalu besar. Maksimal 2 MB.");
      input.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { preview.src = reader.result; };
    reader.readAsDataURL(file);
  });
  panel.append(label, input, hint, preview);
  return panel;
};

const openGalleryEditor = (index = null) => {
  const item = index === null
    ? { title: "", category: "Kegiatan Sekolah", date: getIndonesianDate(), caption: "", image: "" }
    : data.gallery[index];
  const datePanel = createNewsDatePanel(item.date, "Tanggal Dokumentasi Foto (Otomatis dari Kalender)");
  openEditor(index === null ? "Tambah Dokumentasi Foto" : "Edit Dokumentasi Foto", [
    ["title", "Judul Foto", item.title],
    ["category", "Kategori", item.category],
    ["caption", "Keterangan Foto", item.caption || "", "textarea", false],
    ["image", "URL Foto (opsional jika mengunggah)", item.image, "text", false]
  ], { type: "gallery", index, id: item.id || null }, createGalleryUploadPanel(item), datePanel);
};

const openLinkEditor = (arrayKey, index = null) => {
  const item = index === null
    ? { label: "", href: "", isExternal: false }
    : data[arrayKey][index];
  const titleMap = {
    navLinks: index === null ? "Tambah Menu Navigasi" : "Edit Menu Navigasi",
    footerNavLinks: index === null ? "Tambah Menu Footer (Navigasi)" : "Edit Menu Footer (Navigasi)",
    footerServiceLinks: index === null ? "Tambah Menu Footer (Layanan)" : "Edit Menu Footer (Layanan)"
  };
  openEditor(titleMap[arrayKey] || "Edit Menu", [
    ["label", "Label Menu", item.label],
    ["href", "URL / Target (misal: #jurusan, pages/profil.html, https://...)", item.href],
    ["isExternal", "Buka di Tab Baru?", item.isExternal ? "true" : "false", "select", true, [
      { value: "false", label: "Tidak (tab sama)" },
      { value: "true", label: "Ya (tab baru)" }
    ]]
  ], { type: "link", arrayKey, index });
};

const openQuickLinkEditor = (index = null) => {
  const item = index === null
    ? { title: "", subtitle: "", href: "", isExternal: false }
    : data.quickLinks[index];
  openEditor(index === null ? "Tambah Portal Akses Cepat" : "Edit Portal Akses Cepat", [
    ["title", "Judul Portal", item.title],
    ["subtitle", "Keterangan Singkat", item.subtitle],
    ["href", "URL / Target", item.href],
    ["isExternal", "Buka di Tab Baru?", item.isExternal ? "true" : "false", "select", true, [
      { value: "false", label: "Tidak (tab sama)" },
      { value: "true", label: "Ya (tab baru)" }
    ]]
  ], { type: "quickLink", index });
};

const openFeatureEditor = (index = null) => {
  const item = index === null
    ? { icon: "wrench", title: "", desc: "" }
    : data.features[index];
  openEditor(index === null ? "Tambah Kartu Keunggulan" : "Edit Kartu Keunggulan", [
    ["icon", "Ikon Kartu", item.icon || "wrench", "select", true, [
      { value: "wrench", label: "Praktik / Bengkel (Biru)" },
      { value: "award", label: "Sertifikasi / Prestasi (Teal)" },
      { value: "users", label: "Industri / Kemitraan (Amber)" },
      { value: "book", label: "Akademik / Kurikulum (Biru)" },
      { value: "laptop", label: "Teknologi / Digital (Teal)" },
      { value: "star", label: "Unggulan / Bintang (Amber)" }
    ]],
    ["title", "Judul Keunggulan", item.title],
    ["desc", "Deskripsi", item.desc, "textarea"]
  ], { type: "feature", index });
};

const openHeroStatEditor = (index = null) => {
  const item = index === null
    ? { value: "", label: "" }
    : data.heroStats[index];
  openEditor(index === null ? "Tambah Statistik Hero" : "Edit Statistik Hero", [
    ["value", "Nilai / Singkatan Utama (misal: B, LSP-P1, 95%)", item.value],
    ["label", "Keterangan Singkat", item.label]
  ], { type: "heroStat", index });
};

// Site Content Form Submit
document.getElementById("siteContentForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget).entries());
  Object.keys(values).forEach((key) => {
    data.site[key] = values[key].trim();
  });
  if (data.profile) data.profile.email = data.site.email;
  await saveConfigToDb("Teks & identitas beranda berhasil disimpan.");
  renderAll();
});

// Profil Page Form Submit
document.getElementById("profilPageForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget).entries());
  data.profile = {
    ...data.profile,
    name: values.name.trim(),
    shortName: values.shortName.trim(),
    npsn: values.npsn.trim(),
    accreditation: values.accreditation.trim(),
    email: values.email.trim(),
    address: values.address.trim()
  };
  data.site.email = data.profile.email;
  data.profilPage = {
    heroTitle: values.heroTitle.trim(),
    heroDesc: values.heroDesc.trim(),
    statusLabel: values.statusLabel.trim(),
    vision: values.vision.trim(),
    missions: values.missionsText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
    unitsTag: values.unitsTag.trim(),
    unitsTitle: values.unitsTitle.trim(),
    unitsDesc: values.unitsDesc.trim(),
    lspBadge: values.lspBadge.trim(),
    lspTitle: values.lspTitle.trim(),
    lspDesc: values.lspDesc.trim(),
    lspPoints: values.lspPointsText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
    bkkBadge: values.bkkBadge.trim(),
    bkkTitle: values.bkkTitle.trim(),
    bkkDesc: values.bkkDesc.trim(),
    bkkPoints: values.bkkPointsText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  };
  await saveConfigToDb("Halaman Profil Sekolah berhasil diperbarui.");
  renderAll();
});

// SPMB Page Form Submit
document.getElementById("spmbPageForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget).entries());
  const parseLines = (txt) => txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const steps = parseLines(values.stepsText).map((line, idx) => {
    const [num, title, desc] = line.split("|").map((p) => p.trim());
    return {
      num: num || String(idx + 1).padStart(2, "0"),
      title: title || `Langkah ${idx + 1}`,
      desc: desc || ""
    };
  });

  const tracks = parseLines(values.tracksText).map((line) => {
    const [name, desc] = line.split("|").map((p) => p.trim());
    return { name: name || "Jalur", desc: desc || "" };
  });

  data.spmbPage = {
    heroTitle: values.heroTitle.trim(),
    heroDesc: values.heroDesc.trim(),
    statusBadge: values.statusBadge.trim(),
    academicYear: values.academicYear.trim(),
    scheduleText: values.scheduleText.trim(),
    stepsTag: values.stepsTag.trim(),
    stepsTitle: values.stepsTitle.trim(),
    stepsDesc: values.stepsDesc.trim(),
    steps,
    tracks,
    documents: parseLines(values.documentsText),
    poskoEyebrow: values.poskoEyebrow.trim(),
    poskoTitle: values.poskoTitle.trim(),
    poskoDesc: values.poskoDesc.trim()
  };
  await saveConfigToDb("Halaman Info PCMB / PPDB berhasil diperbarui.");
  renderAll();
});

// Kontak Page Form Submit
document.getElementById("kontakPageForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget).entries());
  data.kontakPage = {
    heroTitle: values.heroTitle.trim(),
    heroDesc: values.heroDesc.trim(),
    operationalHours: values.operationalHours.trim(),
    mapsUrl: values.mapsUrl.trim(),
    purposes: values.purposesText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  };
  await saveConfigToDb("Halaman Kontak & Layanan berhasil diperbarui.");
  renderAll();
});

// Modal Editor Submit
editorForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(editorForm).entries());
  const submitBtn = editorForm.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  try {
    if (editContext.type === "news") {
      const prev = editContext.index === null ? null : data.news[editContext.index];
      const item = {
        title: values.title.trim(),
        category: values.category.trim(),
        date: values.date.trim(),
        summary: values.summary.trim(),
        content: values.content.trim(),
        isNewUpload: prev ? Boolean(prev.isNewUpload) : true,
        uploadedAt: prev && prev.uploadedAt ? prev.uploadedAt : Date.now()
      };
      const savedId = await saveNewsItem(editContext.id, item);
      if (editContext.index === null) {
        await clearLatestNewsFlag(savedId);
      }
      data = await loadAdminAllData();
      showToast("Berita berhasil disimpan ke Firestore.");
    } else if (editContext.type === "major") {
      const prev = editContext.index === null ? null : data.majors[editContext.index];
      const item = {
        code: values.code.trim(),
        category: values.category.trim(),
        name: values.name.trim(),
        duration: values.duration.trim(),
        desc: values.desc.trim(),
        careers: values.careers.split(",").map((c) => c.trim()).filter(Boolean),
        order: prev ? prev.order : (data.majors.length + 1)
      };
      await saveMajorItem(editContext.id, item);
      data = await loadAdminAllData();
      showToast("Program keahlian berhasil disimpan.");
    } else if (editContext.type === "link") {
      const item = {
        label: values.label.trim(),
        href: values.href.trim(),
        isExternal: values.isExternal === "true"
      };
      const targetArr = data[editContext.arrayKey];
      if (editContext.index === null) targetArr.push(item);
      else targetArr[editContext.index] = item;
      await saveConfigToDb();
    } else if (editContext.type === "quickLink") {
      const item = {
        title: values.title.trim(),
        subtitle: values.subtitle.trim(),
        href: values.href.trim(),
        isExternal: values.isExternal === "true"
      };
      if (editContext.index === null) data.quickLinks.push(item);
      else data.quickLinks[editContext.index] = item;
      await saveConfigToDb();
    } else if (editContext.type === "feature") {
      const item = {
        icon: values.icon.trim(),
        title: values.title.trim(),
        desc: values.desc.trim()
      };
      if (editContext.index === null) data.features.push(item);
      else data.features[editContext.index] = item;
      await saveConfigToDb();
    } else if (editContext.type === "heroStat") {
      const item = {
        value: values.value.trim(),
        label: values.label.trim()
      };
      if (editContext.index === null) data.heroStats.push(item);
      else data.heroStats[editContext.index] = item;
      await saveConfigToDb();
    } else if (editContext.type === "gallery") {
      const fileInput = document.getElementById("galleryFile");
      const file = fileInput && fileInput.files ? fileInput.files[0] : null;
      let image = values.image.trim();
      if (file) {
        image = await resizeGalleryImage(file);
      }
      if (!image) {
        showToast("Masukkan URL foto atau unggah foto dari perangkat.");
        return;
      }
      const prev = editContext.index === null ? null : data.gallery[editContext.index];
      const item = {
        title: values.title.trim(),
        category: values.category.trim(),
        date: values.date ? values.date.trim() : getIndonesianDate(),
        caption: values.caption.trim(),
        image,
        order: prev ? prev.order : (data.gallery.length + 1)
      };
      await saveGalleryItem(editContext.id, item);
      data = await loadAdminAllData();
      showToast("Foto dokumentasi berhasil disimpan.");
    }

    editorModal.classList.remove("open");
    renderAll();
  } catch (error) {
    console.error("Gagal menyimpan item:", error);
    showToast(error instanceof Error ? error.message : "Gagal menyimpan perubahan.");
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

// Button Handlers
document.getElementById("addNewsBtn").addEventListener("click", () => openNewsEditor());
document.getElementById("addMajorBtn").addEventListener("click", () => openMajorEditor());
document.getElementById("addGalleryBtn").addEventListener("click", () => openGalleryEditor());
document.getElementById("addNavLinkBtn").addEventListener("click", () => openLinkEditor("navLinks"));
document.getElementById("addFooterNavBtn").addEventListener("click", () => openLinkEditor("footerNavLinks"));
document.getElementById("addFooterServiceBtn").addEventListener("click", () => openLinkEditor("footerServiceLinks"));
document.getElementById("addQuickLinkBtn").addEventListener("click", () => openQuickLinkEditor());
document.getElementById("addFeatureBtn").addEventListener("click", () => openFeatureEditor());
document.getElementById("addHeroStatBtn").addEventListener("click", () => openHeroStatEditor());

// Guestbook Database Handlers
const guestbookTable = document.getElementById("guestbookTable");
const guestbookSearch = document.getElementById("guestbookSearch");
const guestbookStatusFilter = document.getElementById("guestbookStatusFilter");

const renderGuestbookTable = () => {
  if (!guestbookTable) return;
  guestbookTable.replaceChildren();
  if (guestbookCountEl) guestbookCountEl.textContent = String(guestbookEntries.length);

  const query = (guestbookSearch ? guestbookSearch.value : "").trim().toLowerCase();
  const statusFilter = guestbookStatusFilter ? guestbookStatusFilter.value : "all";

  const filtered = guestbookEntries.filter((item) => {
    const matchStatus = statusFilter === "all" || item.status === statusFilter;
    if (!matchStatus) return false;
    if (!query) return true;
    return [item.nama, item.kontak, item.keperluan, item.pesan]
      .some((val) => String(val || "").toLowerCase().includes(query));
  });

  if (filtered.length === 0) {
    appendEmptyRow(
      guestbookTable,
      6,
      guestbookEntries.length === 0
        ? "Belum ada pesan Buku Tamu yang masuk."
        : "Tidak ada pesan yang sesuai dengan pencarian/filter."
    );
    return;
  }

  filtered.forEach((item) => {
    const row = document.createElement("tr");

    const dateCell = document.createElement("td");
    dateCell.textContent = item.dateLabel || "-";
    row.appendChild(dateCell);

    const visitorCell = document.createElement("td");
    const visitorName = document.createElement("strong");
    visitorName.style.display = "block";
    visitorName.textContent = item.nama;
    const visitorContact = document.createElement("small");
    visitorContact.style.color = "var(--text-muted)";
    visitorContact.textContent = item.kontak;
    visitorCell.append(visitorName, visitorContact);
    row.appendChild(visitorCell);

    const purposeCell = document.createElement("td");
    purposeCell.textContent = item.keperluan || "Informasi Umum";
    row.appendChild(purposeCell);

    const msgCell = document.createElement("td");
    msgCell.style.minWidth = "220px";
    msgCell.textContent = item.pesan;
    row.appendChild(msgCell);

    const statusCell = document.createElement("td");
    const statusSelect = document.createElement("select");
    statusSelect.className = "form-control admin-status-select";
    statusSelect.setAttribute("aria-label", `Status pesan dari ${item.nama}`);
    ["Baru", "Dibaca", "Selesai"].forEach((st) => {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      statusSelect.appendChild(opt);
    });
    statusSelect.value = item.status || "Baru";
    statusSelect.addEventListener("change", async () => {
      await updateGuestbookStatus(item.id, statusSelect.value);
      await loadGuestbook();
      showToast("Status pesan diperbarui.");
    });
    statusCell.appendChild(statusSelect);
    row.appendChild(statusCell);

    const actionsCell = document.createElement("td");
    actionsCell.className = "admin-actions";
    actionsCell.appendChild(
      createActionButton("Hapus", "admin-action delete", async () => {
        if (!window.confirm(`Hapus pesan dari ${item.nama}?`)) return;
        await deleteGuestbookEntry(item.id);
        await loadGuestbook();
        showToast("Pesan Buku Tamu dihapus.");
      })
    );
    row.appendChild(actionsCell);

    guestbookTable.appendChild(row);
  });
};

const loadGuestbook = async () => {
  guestbookEntries = await fetchGuestbookEntries();
  renderGuestbookTable();
};

guestbookSearch?.addEventListener("input", renderGuestbookTable);
guestbookStatusFilter?.addEventListener("change", renderGuestbookTable);

document.getElementById("exportGuestbookCsvBtn")?.addEventListener("click", async () => {
  const latest = await fetchGuestbookEntries();
  if (latest.length === 0) {
    showToast("Belum ada data Buku Tamu untuk diunduh.");
    return;
  }
  window.GuestbookDB?.exportCSV(latest);
  showToast(`Berhasil mengunduh ${latest.length} data Buku Tamu (CSV).`);
});

document.getElementById("exportGuestbookJsonBtn")?.addEventListener("click", async () => {
  const latest = await fetchGuestbookEntries();
  if (latest.length === 0) {
    showToast("Belum ada data Buku Tamu untuk diunduh.");
    return;
  }
  window.GuestbookDB?.exportJSON(latest);
  showToast(`Backup JSON (${latest.length} data) berhasil diunduh.`);
});

const importBtn = document.getElementById("importGuestbookBtn");
const importFileInput = document.getElementById("importGuestbookFile");
if (importBtn && importFileInput) {
  importBtn.addEventListener("click", () => importFileInput.click());
  importFileInput.addEventListener("change", async () => {
    const file = importFileInput.files && importFileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed.entries;
      const count = await importGuestbookList(list);
      await loadGuestbook();
      showToast(`${count} data Buku Tamu berhasil diimpor.`);
    } catch {
      showToast("File JSON tidak valid.");
    } finally {
      importFileInput.value = "";
    }
  });
}

document.getElementById("clearGuestbookBtn")?.addEventListener("click", async () => {
  if (guestbookEntries.length === 0) {
    showToast("Database Buku Tamu sudah kosong.");
    return;
  }
  if (!window.confirm("Hapus seluruh data Buku Tamu secara permanen?")) return;
  await clearAllGuestbookEntries();
  await loadGuestbook();
  showToast("Semua data Buku Tamu berhasil dihapus.");
});

// SPMB Registrations Handlers
const spmbRegTable = document.getElementById("spmbRegTable");
const spmbSearch = document.getElementById("spmbSearch");
const spmbStatusFilter = document.getElementById("spmbStatusFilter");

const renderSpmbRegTable = () => {
  if (!spmbRegTable) return;
  spmbRegTable.replaceChildren();
  if (spmbCountEl) spmbCountEl.textContent = String(spmbEntries.length);

  const query = (spmbSearch ? spmbSearch.value : "").trim().toLowerCase();
  const statusFilter = spmbStatusFilter ? spmbStatusFilter.value : "all";

  const filtered = spmbEntries.filter((item) => {
    const matchStatus = statusFilter === "all" || item.status === statusFilter;
    if (!matchStatus) return false;
    if (!query) return true;
    return [item.namaLengkap, item.asalSekolah, item.nisn, item.kontak, item.jalur, item.jurusanPilihan]
      .some((val) => String(val || "").toLowerCase().includes(query));
  });

  if (filtered.length === 0) {
    appendEmptyRow(
      spmbRegTable,
      6,
      spmbEntries.length === 0
        ? "Belum ada pendaftar pra-PCMB online."
        : "Tidak ada data pendaftar yang sesuai."
    );
    return;
  }

  filtered.forEach((item) => {
    const row = document.createElement("tr");

    const dateCell = document.createElement("td");
    dateCell.textContent = item.dateLabel || "-";
    row.appendChild(dateCell);

    const nameCell = document.createElement("td");
    const nameEl = document.createElement("strong");
    nameEl.style.display = "block";
    nameEl.textContent = item.namaLengkap;
    const contactEl = document.createElement("small");
    contactEl.style.color = "var(--text-muted)";
    contactEl.textContent = item.kontak;
    nameCell.append(nameEl, contactEl);
    row.appendChild(nameCell);

    const schoolCell = document.createElement("td");
    const schoolEl = document.createElement("div");
    schoolEl.textContent = item.asalSekolah;
    const nisnEl = document.createElement("small");
    nisnEl.style.color = "var(--text-muted)";
    nisnEl.textContent = item.nisn ? `NISN: ${item.nisn}` : "NISN: -";
    schoolCell.append(schoolEl, nisnEl);
    row.appendChild(schoolCell);

    const trackCell = document.createElement("td");
    const trackEl = document.createElement("div");
    trackEl.textContent = item.jalur;
    const majorEl = document.createElement("small");
    majorEl.style.color = "var(--text-muted)";
    majorEl.textContent = item.jurusanPilihan;
    trackCell.append(trackEl, majorEl);
    row.appendChild(trackCell);

    const statusCell = document.createElement("td");
    const statusSelect = document.createElement("select");
    statusSelect.className = "form-control admin-status-select";
    ["Menunggu Verifikasi", "Terverifikasi", "Diterima", "Perlu Perbaikan"].forEach((st) => {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      statusSelect.appendChild(opt);
    });
    statusSelect.value = item.status || "Menunggu Verifikasi";
    statusSelect.addEventListener("change", async () => {
      await updateSpmbStatus(item.id, statusSelect.value);
      await loadSpmbRegistrations();
      showToast("Status pendaftar PCMB diperbarui.");
    });
    statusCell.appendChild(statusSelect);
    row.appendChild(statusCell);

    const actionsCell = document.createElement("td");
    actionsCell.className = "admin-actions";
    actionsCell.appendChild(
      createActionButton("Hapus", "admin-action delete", async () => {
        if (!window.confirm(`Hapus data pendaftar ${item.namaLengkap}?`)) return;
        await deleteSpmbRegistration(item.id);
        await loadSpmbRegistrations();
        showToast("Data pendaftar dihapus.");
      })
    );
    row.appendChild(actionsCell);

    spmbRegTable.appendChild(row);
  });
};

const loadSpmbRegistrations = async () => {
  spmbEntries = await fetchSpmbRegistrations();
  renderSpmbRegTable();
};

spmbSearch?.addEventListener("input", renderSpmbRegTable);
spmbStatusFilter?.addEventListener("change", renderSpmbRegTable);

document.getElementById("exportSpmbCsvBtn")?.addEventListener("click", async () => {
  const latest = await fetchSpmbRegistrations();
  if (latest.length === 0) {
    showToast("Belum ada data pendaftar PCMB untuk diunduh.");
    return;
  }
  const escapeCsvCell = (val) => `"${String(val ?? "").replace(/\r?\n/g, " ").replace(/"/g, '""')}"`;
  const header = ["No", "Tanggal", "Nama Lengkap", "Asal Sekolah", "NISN", "Kontak", "Jalur", "Jurusan Pilihan", "Catatan", "Status"];
  const rows = latest.map((item, idx) => [
    idx + 1, item.dateLabel || "", item.namaLengkap, item.asalSekolah, item.nisn || "-",
    item.kontak, item.jalur, item.jurusanPilihan, item.catatan || "", item.status
  ].map(escapeCsvCell).join(","));
  const csv = `\uFEFF${[header.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `pendaftar-pcmb-smkn1patrol-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Berhasil mengunduh ${latest.length} data pendaftar PCMB.`);
});

// Modal Close & Reset Handlers
document.getElementById("closeEditorBtn").addEventListener("click", () => editorModal.classList.remove("open"));
editorModal.addEventListener("click", (event) => {
  if (event.target === editorModal) editorModal.classList.remove("open");
});

const closeResetConfirm = () => {
  resetConfirmModal.classList.remove("open");
  resetConfirmForm.reset();
  resetPasswordError.textContent = "";
};

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && editorModal.classList.contains("open")) {
    editorModal.classList.remove("open");
  }
  if (event.key === "Escape" && resetConfirmModal.classList.contains("open")) {
    closeResetConfirm();
  }
});

document.getElementById("resetBtn").addEventListener("click", () => {
  resetConfirmModal.classList.add("open");
  resetPasswordInput.focus();
});
document.getElementById("closeResetConfirmBtn").addEventListener("click", closeResetConfirm);
document.getElementById("cancelResetBtn").addEventListener("click", closeResetConfirm);
resetConfirmModal.addEventListener("click", (event) => {
  if (event.target === resetConfirmModal) closeResetConfirm();
});

resetConfirmForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (resetPasswordInput.value.trim().toUpperCase() !== "RESET") {
    resetPasswordError.textContent = "Ketik RESET dengan benar untuk melanjutkan.";
    resetPasswordInput.select();
    return;
  }

  closeResetConfirm();
  try {
    data = await resetWebsiteToDefaults();
    showToast("Data awal berhasil dipulihkan ke Firestore.");
    renderAll();
  } catch (error) {
    console.error("Gagal reset data:", error);
    showToast("Gagal mengembalikan data awal.");
  }
});

// Auth Gate & Initialize Dashboard
watchAdminAuthState(async ({ ready, user, isAdmin }) => {
  if (!ready) return;
  if (!user || !isAdmin) {
    window.location.replace("login.html");
    return;
  }

  const operatorNameEl = document.getElementById("operatorName");
  const operatorEmailEl = document.getElementById("operatorEmail");
  if (operatorNameEl) operatorNameEl.textContent = user.displayName || "Admin SMKN 1 Patrol";
  if (operatorEmailEl) operatorEmailEl.textContent = user.email || "";

  if (initialized) return;
  initialized = true;

  try {
    await ensureSeededForAdmin();
    data = await loadAdminAllData();
    renderAll();
    await Promise.all([loadGuestbook(), loadSpmbRegistrations()]);
  } catch (error) {
    console.error("Gagal memuat dashboard:", error);
    showToast("Terjadi kesalahan saat memuat data dari Firestore.");
  }
});
