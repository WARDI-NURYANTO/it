import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js";

export const BOOTSTRAPPED_ADMIN_EMAIL = "wardinuryanto73@admin.smk.belajar.id";

export const OperationType = {
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write"
};

let firebaseServicesPromise = null;
let cachedAuth = null;

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: cachedAuth?.currentUser?.uid ?? null,
      email: cachedAuth?.currentUser?.email ?? null,
      emailVerified: cachedAuth?.currentUser?.emailVerified ?? null,
      isAnonymous: cachedAuth?.currentUser?.isAnonymous ?? null,
      tenantId: cachedAuth?.currentUser?.tenantId ?? null,
      providerInfo:
        cachedAuth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const DEFAULT_WEBSITE_DATA = {
  profile: {
    name: "SMK NEGERI 1 PATROL",
    shortName: "SMKN 1 PATROL",
    npsn: "20271077",
    accreditation: "Terakreditasi B",
    address: "Jl. Raya Bugel Blok Badak RT.001/RW.001, Desa Bugel, Kec. Patrol, Kab. Indramayu, Jawa Barat 45258",
    email: "smknsatupatrol10@yahoo.co.id",
    website: "https://operatorsmkn1patrol.web.id",
    tagline: "Unggul dalam Kompetensi Vokasi, Berkarakter, dan Siap Kerja di Era Industri Digital"
  },
  site: {
    topbarNpsn: "NPSN: 20271077",
    topbarAddress: "Jl. Raya Bugel Blok Badak, Kec. Patrol, Kab. Indramayu 45258",
    email: "smknsatupatrol10@yahoo.co.id",
    brandTitle: "SMKN 1 PATROL - TERTIB",
    brandSubtitle: "Kabupaten Indramayu • Jawa Barat",
    navCtaLabel: "Daftar PCMB",
    navCtaHref: "pages/spmb.html",
    heroPill: "Sekolah Vokasi Unggulan di Pantura Indramayu",
    heroKicker: "Wujudkan Masa Depan Cerah Bersama",
    heroTitle: "SMKN 1 PATROL",
    heroDesc: "Membentuk lulusan kompeten, berakhlak mulia, dan siap bersaing di dunia kerja maupun wirausaha melalui pembelajaran berbasis praktik industri dan sertifikasi LSP-P1.",
    heroPrimaryLabel: "Jelajahi Program Keahlian",
    heroPrimaryHref: "#jurusan",
    heroSecondaryLabel: "Profil Sekolah",
    heroSecondaryHref: "pages/profil.html",
    quickPortalTitle: "Portal Akses Cepat",
    quickPortalStatus: "Aktif",
    featuresTag: "Mengapa Memilih Kami",
    featuresTitle: "Pendidikan Vokasi yang Ramah, Modern & Relevan",
    featuresDesc: "Lingkungan belajar kondusif di Kecamatan Patrol dengan dukungan bengkel praktik dan kemitraan industri.",
    majorsTag: "Kompetensi Keahlian",
    majorsTitle: "Pilihan Jurusan di SMKN 1 PATROL",
    majorsDesc: "Pilih bidang keahlian sesuai minat dan bakatmu untuk mempersiapkan karir profesional maupun kuliah.",
    newsTag: "Kabar Sekolah",
    newsTitle: "Berita & Pengumuman Terbaru",
    newsDesc: "Informasi terkini seputar kegiatan akademik, kesiswaan, LSP, dan Bursa Kerja Khusus.",
    galleryTag: "Dokumentasi Sekolah",
    galleryTitle: "Foto Kegiatan SMK",
    galleryDesc: "Momen kegiatan pembelajaran, prestasi, kerja sama industri, dan kehidupan sekolah SMKN 1 PATROL.",
    ctaEyebrow: "Siap Bergabung Menjadi Bagian Dari",
    ctaTitle: "SMKN 1 PATROL",
    ctaDesc: "Lihat persyaratan pendaftaran peserta didik baru atau hubungi tim layanan informasi sekolah kami.",
    ctaPrimaryLabel: "Panduan PCMB",
    ctaPrimaryHref: "pages/spmb.html",
    ctaSecondaryLabel: "Hubungi Kami",
    ctaSecondaryHref: "pages/kontak.html",
    footerBrandTitle: "SMKN 1 PATROL",
    footerDesc: "Sekolah Menengah Kejuruan Negeri di Kabupaten Indramayu yang berkomitmen mencetak lulusan terampil, disiplin, dan berdaya saing.",
    footerMeta: "NPSN: 20271077 • Kode Pos: 45258",
    footerAddress: "Jl. Raya Bugel Blok Badak RT.001/RW.001, Desa Bugel, Kec. Patrol, Kab. Indramayu, Jawa Barat 45258",
    footerCopyright: "© 2026 SMKN 1 PATROL. Seluruh Hak Cipta Dilindungi.",
    footerCredit: "Portal Informasi SMK • Wardi Nuryanto, S.Pd."
  },
  navLinks: [
    { label: "Beranda", href: "index.html", isExternal: false },
    { label: "Profil", href: "pages/profil.html", isExternal: false },
    { label: "Jurusan", href: "#jurusan", isExternal: false },
    { label: "Info PCMB", href: "pages/spmb.html", isExternal: false },
    { label: "Pengumuman", href: "#berita", isExternal: false },
    { label: "Galeri", href: "#galeri", isExternal: false },
    { label: "Kontak", href: "pages/kontak.html", isExternal: false },
    { label: "Admin", href: "login.html", isExternal: false }
  ],
  heroStats: [
    { value: "B", label: "Akreditasi Sekolah" },
    { value: "LSP-P1", label: "Sertifikasi BNSP" },
    { value: "BKK", label: "Penyaluran Kerja Industri" }
  ],
  quickLinks: [
    {
      title: "Informasi PCMB / PPDB",
      subtitle: "Syarat, jadwal, dan alur pendaftaran siswa baru",
      href: "pages/spmb.html",
      isExternal: false
    },
    {
      title: "LSP-P1 SMKN 1 PATROL",
      subtitle: "Uji kompetensi & sertifikasi profesi siswa",
      href: "pages/profil.html#lsp",
      isExternal: false
    },
    {
      title: "Bursa Kerja Khusus (BKK)",
      subtitle: "Info lowongan kerja & rekrutmen alumni",
      href: "pages/profil.html#bkk",
      isExternal: false
    },
    {
      title: "Link Dapodik 2027.b",
      subtitle: "Layanan data pokok pendidikan internal SMK",
      href: "https://dapodik.operatorsmkn1patrol.web.id",
      isExternal: true
    },
    {
      title: "Link E-Rapor SMK v805",
      subtitle: "Layanan penilaian dan rapor digital internal SMK",
      href: "https://erapor.operatorsmkn1patrol.web.id/login",
      isExternal: true
    }
  ],
  features: [
    {
      icon: "wrench",
      title: "Pembelajaran Berbasis Praktik",
      desc: "Kurikulum Merdeka yang selaras dengan kebutuhan Dunia Usaha dan Dunia Industri (DUDI) melalui praktik bengkel dan PKL."
    },
    {
      icon: "award",
      title: "Sertifikasi Kompetensi BNSP",
      desc: "Siswa berkesempatan mengikuti uji kompetensi melalui LSP-P1 untuk memperoleh sertifikat keahlian resmi tingkat nasional."
    },
    {
      icon: "users",
      title: "BKK & Kemitraan Industri",
      desc: "Pendampingan karir, bimbingan kesiapan kerja, dan fasilitasi rekrutmen langsung bersama perusahaan mitra."
    }
  ],
  footerNavLinks: [
    { label: "Beranda", href: "index.html", isExternal: false },
    { label: "Profil Sekolah", href: "pages/profil.html", isExternal: false },
    { label: "Kompetensi Keahlian", href: "#jurusan", isExternal: false },
    { label: "Informasi PCMB", href: "pages/spmb.html", isExternal: false }
  ],
  footerServiceLinks: [
    { label: "LSP-P1 SMKN 1 PATROL", href: "pages/profil.html#lsp", isExternal: false },
    { label: "Bursa Kerja Khusus (BKK)", href: "pages/profil.html#bkk", isExternal: false },
    { label: "Buku Tamu & Pengaduan", href: "pages/kontak.html", isExternal: false },
    { label: "Portal Admin", href: "login.html", isExternal: false }
  ],
  profilPage: {
    heroTitle: "PROFIL SMKN 1 PATROL",
    heroDesc: "Mengenal lebih dekat identitas satuan pendidikan, visi dan misi, serta layanan sertifikasi profesi dan penyaluran kerja siswa.",
    statusLabel: "Negeri / Terakreditasi B",
    vision: "\"Terwujudnya lulusan SMK yang beriman, bertakwa, kompeten, berkarakter industri, dan mampu bersaing di tingkat nasional maupun global.\"",
    missions: [
      "Menyelenggarakan pembelajaran vokasi berbasis proyek dan teknologi terkini.",
      "Memperkuat budaya kerja 5R, disiplin, dan etika profesi di lingkungan sekolah.",
      "Mengembangkan kerja sama link and match dengan Dunia Usaha dan Dunia Industri (DUDI)."
    ],
    unitsTag: "Unit Pendukung Karir",
    unitsTitle: "Sertifikasi & Penyaluran Kerja",
    unitsDesc: "Dukungan lembaga resmi sekolah untuk memastikan kesiapan dan daya saing lulusan.",
    lspBadge: "LSP-P1",
    lspTitle: "Lembaga Sertifikasi Profesi Pihak Pertama",
    lspDesc: "LSP SMKN 1 Patrol berlisensi BNSP menyelenggarakan uji kompetensi keahlian bagi peserta didik sebagai bukti pengakuan kompetensi kerja sesuai SKKNI.",
    lspPoints: [
      "Asesor kompetensi bersertifikat resmi BNSP.",
      "Tempat Uji Kompetensi (TUK) terstandar industri."
    ],
    bkkBadge: "BKK",
    bkkTitle: "Bursa Kerja Khusus SMKN 1 PATROL",
    bkkDesc: "Unit layanan informasi pasar kerja, pendaftaran lowongan kerja mitra industri, serta pelaksanaan psikotes dan wawancara kerja bagi alumni.",
    bkkPoints: [
      "Rekrutmen langsung bersama perusahaan mitra di Jawa Barat.",
      "Pembekalan kesiapan kerja dan tracer study alumni."
    ]
  },
  spmbPage: {
    heroTitle: "INFO PCMB / PPDB SMKN 1 PATROL",
    heroDesc: "Panduan jalur pendaftaran, berkas persyaratan, dan tahapan seleksi calon peserta didik baru sesuai ketentuan Disdik Jawa Barat.",
    statusBadge: "Pendaftaran Dibuka",
    academicYear: "Tahun Pelajaran 2026/2027",
    scheduleText: "Gelombang I & II • Senin – Jumat, pukul 08.00 – 14.00 WIB",
    stepsTag: "Alur Pendaftaran",
    stepsTitle: "3 Langkah Mudah Mendaftar",
    stepsDesc: "Ikuti tahapan berikut agar proses pendaftaran berjalan lancar dan tepat waktu.",
    steps: [
      {
        num: "01",
        title: "Persiapan Dokumen",
        desc: "Siapkan scan atau fotokopi Kartu Keluarga (KK), Akta Kelahiran, Ijazah/SKL SMP/MTs, Rapor Semester 1–5, dan KIP/PKH (jika jalur afirmasi)."
      },
      {
        num: "02",
        title: "Pendaftaran & Pilih Jurusan",
        desc: "Ajukan pendaftaran melalui portal resmi PCMB Jawa Barat atau isi formulir pra-pendaftaran online di bawah ini."
      },
      {
        num: "03",
        title: "Verifikasi & Daftar Ulang",
        desc: "Pantau hasil verifikasi berkas, ikuti tes minat bakat/kesehatan sesuai program keahlian, dan lakukan daftar ulang sesuai jadwal."
      }
    ],
    tracks: [
      {
        name: "Jalur Afirmasi",
        desc: "Diperuntukkan bagi calon murid dari keluarga ekonomi tidak mampu (KETM) atau penyandang disabilitas."
      },
      {
        name: "Jalur Prestasi",
        desc: "Berdasarkan nilai rapor semester 1–5 maupun prestasi akademik/non-akademik."
      },
      {
        name: "Jalur Perpindahan Tugas",
        desc: "Bagi putra/putri orang tua/wali yang berpindah tugas atau anak guru."
      },
      {
        name: "Jalur Domisili / Terdekat",
        desc: "Memprioritaskan jarak domisili calon peserta didik dengan sekolah."
      }
    ],
    documents: [
      "Ijazah / Surat Keterangan Lulus (SKL) SMP/MTs sederajat.",
      "Kartu Keluarga (KK) asli dan fotokopi yang berlaku.",
      "Akta Kelahiran dan KTP Orang Tua / Wali.",
      "Buku Rapor semester 1 s.d. 5 serta pas foto terbaru.",
      "Surat keterangan sehat & tidak buta warna (sesuai program keahlian)."
    ],
    poskoEyebrow: "Posko Layanan Informasi",
    poskoTitle: "Butuh Bantuan Pendaftaran?",
    poskoDesc: "Tim Sekretariat PCMB SMKN 1 PATROL siap membantu calon siswa dan orang tua setiap hari kerja pukul 08.00 – 14.00 WIB di Jl. Raya Bugel Blok Badak, Patrol."
  },
  kontakPage: {
    heroTitle: "Kontak & Layanan Informasi Sekolah",
    heroDesc: "Sampaikan pertanyaan seputar PPDB/PCMB, kerja sama industri, atau layanan administrasi sekolah kepada kami.",
    operationalHours: "Senin – Jumat, 07.00 – 15.30 WIB",
    mapsUrl: "https://maps.google.com/?q=SMKN+1+Patrol+Indramayu",
    purposes: [
      "Informasi PCMB / PPDB",
      "Layanan Administrasi & Dapodik",
      "Informasi PIP / Kesiswaan",
      "Kerja Sama Industri / BKK",
      "Saran, Kritik & Pengaduan",
      "Lainnya"
    ]
  },
  gallery: [],
  majors: [
    {
      id: "major-tjkt",
      code: "TJKT/TKJ",
      category: "tik",
      name: "Teknik Jaringan Komputer dan Telekomunikasi",
      duration: "3 Tahun",
      desc: "Mempelajari instalasi jaringan LAN/WAN, administrasi server Linux/Windows, fiber optik, keamanan jaringan, serta cloud computing.",
      careers: ["Network Engineer", "System Administrator", "IT Support Specialist", "Teknisi Fiber Optik"],
      order: 1
    },
    {
      id: "major-tm",
      code: "TM / TPm",
      category: "teknologi",
      name: "Teknik Pemesinan & Simulasi CNC",
      duration: "3 Tahun",
      desc: "Menguasai pengoperasian mesin bubut, frais, gerinda, gambar teknik manufaktur CAD/CAM, serta pemrograman mesin CNC presisi tinggi.",
      careers: ["Operator Mesin CNC", "Drafter CAD/CAM", "Quality Control Manufaktur", "Teknisi Produksi"],
      order: 2
    },
    {
      id: "major-to",
      code: "TO / TSM",
      category: "teknologi",
      name: "Teknik Otomotif",
      duration: "3 Tahun",
      desc: "Perawatan dan perbaikan sistem kelistrikan, mesin injeksi modern, sasis, serta diagnosa kendaraan berbasis komputer.",
      careers: ["Mekanik Otomotif", "Service Advisor", "Teknisi Kelistrikan Kendaraan", "Wirausaha Bengkel"],
      order: 3
    }
  ],
  news: [
    {
      id: "news-1",
      title: "Informasi PCMB / PPDB SMKN 1 PATROL Tahun Pelajaran Baru",
      category: "PCMB / PPDB",
      date: "Juni 2026",
      summary: "Pendaftaran calon peserta didik baru dibuka melalui jalur Afirmasi, Prestasi, Perpindahan Tugas, dan Domisili/Rapor sesuai ketentuan Disdik Jawa Barat.",
      content: "Calon peserta didik diharapkan menyiapkan dokumen Kartu Keluarga (KK), Akta Kelahiran, Ijazah/SKL SMP/MTs, serta buku rapor semester 1–5. Panitia PCMB SMKN 1 Patrol membuka layanan konsultasi langsung di ruang sekretariat setiap hari kerja pukul 08.00–14.00 WIB.",
      isNewUpload: true,
      uploadedAt: 1780000003
    },
    {
      id: "news-2",
      title: "Sertifikasi Kompetensi Keahlian melalui LSP-P1 SMKN 1 PATROL",
      category: "Akademik & LSP",
      date: "Mei 2026",
      summary: "Pelaksanaan Uji Kompetensi Keahlian (UKK) berstandar BNSP guna membekali lulusan dengan sertifikat kompetensi yang diakui industri.",
      content: "Lembaga Sertifikasi Profesi (LSP-P1) SMKN 1 PATROL melaksanakan asesmen mandiri dengan melibatkan asesor kompetensi tersertifikasi untuk memastikan setiap lulusan siap terserap di dunia usaha dan dunia industri (DUDI).",
      isNewUpload: false,
      uploadedAt: 1780000002
    },
    {
      id: "news-3",
      title: "Rekrutmen & Penyaluran Alumni Bersama BKK SMKN 1 PATROL",
      category: "BKK & Karir",
      date: "April 2026",
      summary: "Bursa Kerja Khusus (BKK) menjalin kemitraan strategis dengan perusahaan manufaktur dan teknologi di kawasan industri Jawa Barat.",
      content: "BKK SMKN 1 PATROL secara rutin menyelenggarakan tes rekrutmen kampus, pembekalan kesiapan kerja, serta penelusuran tamatan (tracer study) untuk mempercepat penempatan kerja alumni.",
      isNewUpload: false,
      uploadedAt: 1780000001
    }
  ]
};

export function cloneDefaultSiteConfig() {
  return structuredClone({
    profile: DEFAULT_WEBSITE_DATA.profile,
    site: DEFAULT_WEBSITE_DATA.site,
    navLinks: DEFAULT_WEBSITE_DATA.navLinks,
    heroStats: DEFAULT_WEBSITE_DATA.heroStats,
    quickLinks: DEFAULT_WEBSITE_DATA.quickLinks,
    features: DEFAULT_WEBSITE_DATA.features,
    footerNavLinks: DEFAULT_WEBSITE_DATA.footerNavLinks,
    footerServiceLinks: DEFAULT_WEBSITE_DATA.footerServiceLinks,
    profilPage: DEFAULT_WEBSITE_DATA.profilPage,
    spmbPage: DEFAULT_WEBSITE_DATA.spmbPage,
    kontakPage: DEFAULT_WEBSITE_DATA.kontakPage
  });
}

function mergeSiteConfigWithDefaults(remote) {
  const base = cloneDefaultSiteConfig();
  if (!remote || typeof remote !== "object") return base;
  return {
    profile: { ...base.profile, ...(remote.profile || {}) },
    site: { ...base.site, ...(remote.site || {}) },
    navLinks: Array.isArray(remote.navLinks) ? remote.navLinks : base.navLinks,
    heroStats: Array.isArray(remote.heroStats) ? remote.heroStats : base.heroStats,
    quickLinks: Array.isArray(remote.quickLinks) ? remote.quickLinks : base.quickLinks,
    features: Array.isArray(remote.features) ? remote.features : base.features,
    footerNavLinks: Array.isArray(remote.footerNavLinks) ? remote.footerNavLinks : base.footerNavLinks,
    footerServiceLinks: Array.isArray(remote.footerServiceLinks) ? remote.footerServiceLinks : base.footerServiceLinks,
    profilPage: { ...base.profilPage, ...(remote.profilPage || {}) },
    spmbPage: { ...base.spmbPage, ...(remote.spmbPage || {}) },
    kontakPage: { ...base.kontakPage, ...(remote.kontakPage || {}) }
  };
}

async function testConnection(db) {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

export async function initFirebase() {
  if (!firebaseServicesPromise) {
    firebaseServicesPromise = (async () => {
      const response = await fetch("/firebase-applet-config.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Gagal memuat konfigurasi Firebase.");
      const cfg = await response.json();
      const app = getApps().length ? getApp() : initializeApp(cfg);
      const auth = getAuth(app);
      cachedAuth = auth;
      const db = getFirestore(app, cfg.firestoreDatabaseId);
      const googleProvider = new GoogleAuthProvider();
      googleProvider.setCustomParameters({ prompt: "select_account" });
      testConnection(db);
      return { app, auth, db, googleProvider };
    })();
  }
  return firebaseServicesPromise;
}

export function formatIndonesianTimestampLabel(date = new Date()) {
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")} WIB`;
}

export function subscribePublicWebsiteData(onUpdate, onError) {
  let active = true;
  let unsubs = [];

  const state = {
    config: cloneDefaultSiteConfig(),
    majors: structuredClone(DEFAULT_WEBSITE_DATA.majors),
    news: structuredClone(DEFAULT_WEBSITE_DATA.news),
    gallery: [],
    hasRemoteMajors: false,
    hasRemoteNews: false
  };

  const emit = () => {
    if (!active) return;
    onUpdate({
      ...state.config,
      majors: state.majors,
      news: state.news,
      gallery: state.gallery
    });
  };

  initFirebase()
    .then(({ db }) => {
      if (!active) return;

      emit();

      const unsubConfig = onSnapshot(
        doc(db, "siteConfig", "main"),
        (snap) => {
          state.config = mergeSiteConfigWithDefaults(snap.exists() ? snap.data() : null);
          emit();
        },
        (error) => {
          if (onError) onError(error);
          try {
            handleFirestoreError(error, OperationType.GET, "siteConfig/main");
          } catch {
            // logged
          }
        }
      );

      const unsubMajors = onSnapshot(
        query(collection(db, "majors"), orderBy("order", "asc"), limit(50)),
        (snap) => {
          if (!snap.empty || state.hasRemoteMajors) {
            state.hasRemoteMajors = true;
            state.majors = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          }
          emit();
        },
        (error) => {
          if (onError) onError(error);
          try {
            handleFirestoreError(error, OperationType.LIST, "majors");
          } catch {
            // logged
          }
        }
      );

      const unsubNews = onSnapshot(
        query(collection(db, "news"), orderBy("uploadedAt", "desc"), limit(50)),
        (snap) => {
          if (!snap.empty || state.hasRemoteNews) {
            state.hasRemoteNews = true;
            state.news = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          }
          emit();
        },
        (error) => {
          if (onError) onError(error);
          try {
            handleFirestoreError(error, OperationType.LIST, "news");
          } catch {
            // logged
          }
        }
      );

      const unsubGallery = onSnapshot(
        query(collection(db, "gallery"), orderBy("order", "asc"), limit(50)),
        (snap) => {
          state.gallery = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          emit();
        },
        (error) => {
          if (onError) onError(error);
          try {
            handleFirestoreError(error, OperationType.LIST, "gallery");
          } catch {
            // logged
          }
        }
      );

      unsubs = [unsubConfig, unsubMajors, unsubNews, unsubGallery];
    })
    .catch((err) => {
      console.error("Gagal inisialisasi listener publik:", err);
      emit();
    });

  return () => {
    active = false;
    unsubs.forEach((u) => {
      try { u(); } catch { /* ignore */ }
    });
  };
}

export async function submitGuestbookEntry({ nama, kontak, keperluan = "Informasi Umum", pesan }) {
  const { db } = await initFirebase();
  const payload = {
    nama: String(nama || "").trim().slice(0, 120),
    kontak: String(kontak || "").trim().slice(0, 120),
    keperluan: String(keperluan || "Informasi Umum").trim().slice(0, 120),
    pesan: String(pesan || "").trim().slice(0, 2000),
    status: "Baru",
    dateLabel: formatIndonesianTimestampLabel(new Date()).slice(0, 80),
    createdAt: serverTimestamp()
  };
  if (payload.nama.length < 2 || payload.kontak.length < 3 || payload.pesan.length < 3) {
    throw new Error("Nama, kontak, dan pesan wajib diisi dengan lengkap.");
  }
  try {
    const docRef = await addDoc(collection(db, "guestbook"), payload);
    return { id: docRef.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, "guestbook");
  }
}

export async function submitSpmbRegistration({
  namaLengkap,
  asalSekolah,
  nisn = "",
  kontak,
  jalur,
  jurusanPilihan,
  catatan = ""
}) {
  const { db } = await initFirebase();
  const cleanNisn = String(nisn || "").replace(/\D/g, "").slice(0, 20);
  const payload = {
    namaLengkap: String(namaLengkap || "").trim().slice(0, 120),
    asalSekolah: String(asalSekolah || "").trim().slice(0, 160),
    nisn: cleanNisn,
    kontak: String(kontak || "").trim().slice(0, 80),
    jalur: String(jalur || "").trim().slice(0, 80),
    jurusanPilihan: String(jurusanPilihan || "").trim().slice(0, 160),
    catatan: String(catatan || "").trim().slice(0, 1000),
    status: "Menunggu Verifikasi",
    dateLabel: formatIndonesianTimestampLabel(new Date()).slice(0, 80),
    createdAt: serverTimestamp()
  };
  if (
    payload.namaLengkap.length < 2 ||
    payload.asalSekolah.length < 2 ||
    payload.kontak.length < 6 ||
    payload.jalur.length < 2 ||
    payload.jurusanPilihan.length < 2
  ) {
    throw new Error("Mohon lengkapi seluruh kolom wajib pada formulir PCMB.");
  }
  try {
    const docRef = await addDoc(collection(db, "spmbRegistrations"), payload);
    return { id: docRef.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, "spmbRegistrations");
  }
}

export async function isUserAdmin(user) {
  if (!user || !user.emailVerified) return false;
  if (user.email === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  const { db } = await initFirebase();
  try {
    const snap = await getDoc(doc(db, "admins", user.uid));
    return snap.exists() && snap.data()?.role === "admin";
  } catch {
    return false;
  }
}

export async function signInAdminWithGoogle() {
  const { auth, googleProvider } = await initFirebase();
  const result = await signInWithPopup(auth, googleProvider);
  const allowed = await isUserAdmin(result.user);
  if (!allowed) {
    await signOut(auth);
    throw new Error(
      `Akun ${result.user.email || "ini"} tidak memiliki hak akses Admin SMKN 1 Patrol.`
    );
  }
  return result.user;
}

export async function signOutAdmin() {
  const { auth } = await initFirebase();
  await signOut(auth);
}

export function watchAdminAuthState(callback) {
  let active = true;
  let unsub = null;
  initFirebase().then(({ auth }) => {
    if (!active) return;
    unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (!user) {
        callback({ ready: true, user: null, isAdmin: false });
        return;
      }
      const adminOk = await isUserAdmin(user);
      if (!active) return;
      callback({ ready: true, user, isAdmin: adminOk });
    });
  });
  return () => {
    active = false;
    if (unsub) unsub();
  };
}

export async function ensureSeededForAdmin() {
  const { db } = await initFirebase();
  try {
    const configRef = doc(db, "siteConfig", "main");
    const configSnap = await getDoc(configRef);
    const batch = writeBatch(db);
    let hasWrites = false;

    if (!configSnap.exists()) {
      batch.set(configRef, {
        ...cloneDefaultSiteConfig(),
        updatedAt: serverTimestamp()
      });
      hasWrites = true;
    }

    const majorsSnap = await getDocs(query(collection(db, "majors"), limit(1)));
    if (majorsSnap.empty) {
      DEFAULT_WEBSITE_DATA.majors.forEach((m, idx) => {
        const ref = doc(db, "majors", m.id);
        batch.set(ref, {
          code: m.code,
          category: m.category,
          name: m.name,
          duration: m.duration,
          desc: m.desc,
          careers: m.careers,
          order: idx + 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });
      hasWrites = true;
    }

    const newsSnap = await getDocs(query(collection(db, "news"), limit(1)));
    if (newsSnap.empty) {
      DEFAULT_WEBSITE_DATA.news.forEach((n) => {
        const ref = doc(db, "news", n.id);
        batch.set(ref, {
          title: n.title,
          category: n.category,
          date: n.date,
          summary: n.summary,
          content: n.content,
          isNewUpload: Boolean(n.isNewUpload),
          uploadedAt: Number(n.uploadedAt) || Date.now(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "siteConfig/main");
  }
}

export async function loadAdminAllData() {
  const { db } = await initFirebase();
  try {
    const [configSnap, majorsSnap, newsSnap, gallerySnap] = await Promise.all([
      getDoc(doc(db, "siteConfig", "main")),
      getDocs(query(collection(db, "majors"), orderBy("order", "asc"), limit(50))),
      getDocs(query(collection(db, "news"), orderBy("uploadedAt", "desc"), limit(50))),
      getDocs(query(collection(db, "gallery"), orderBy("order", "asc"), limit(50)))
    ]);
    const config = mergeSiteConfigWithDefaults(configSnap.exists() ? configSnap.data() : null);
    return {
      ...config,
      majors: majorsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      news: newsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      gallery: gallerySnap.docs.map((d) => ({ id: d.id, ...d.data() }))
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, "siteConfig/main");
  }
}

export async function saveSiteConfig(configData) {
  const { db } = await initFirebase();
  const payload = {
    profile: configData.profile,
    site: configData.site,
    navLinks: (configData.navLinks || []).slice(0, 15),
    heroStats: (configData.heroStats || []).slice(0, 10),
    quickLinks: (configData.quickLinks || []).slice(0, 15),
    features: (configData.features || []).slice(0, 12),
    footerNavLinks: (configData.footerNavLinks || []).slice(0, 12),
    footerServiceLinks: (configData.footerServiceLinks || []).slice(0, 12),
    profilPage: configData.profilPage || cloneDefaultSiteConfig().profilPage,
    spmbPage: configData.spmbPage || cloneDefaultSiteConfig().spmbPage,
    kontakPage: configData.kontakPage || cloneDefaultSiteConfig().kontakPage,
    updatedAt: serverTimestamp()
  };
  try {
    await setDoc(doc(db, "siteConfig", "main"), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "siteConfig/main");
  }
}

export async function saveMajorItem(id, item) {
  const { db } = await initFirebase();
  const docId = id || `major-${Date.now()}`;
  const payload = {
    code: String(item.code || "").trim().slice(0, 40),
    category: ["tik", "teknologi", "bisnis", "pariwisata"].includes(item.category) ? item.category : "tik",
    name: String(item.name || "").trim().slice(0, 150),
    duration: String(item.duration || "3 Tahun").trim().slice(0, 40),
    desc: String(item.desc || "").trim().slice(0, 1000),
    careers: (Array.isArray(item.careers) ? item.careers : []).slice(0, 12).map((c) => String(c).trim().slice(0, 100)).filter(Boolean),
    order: Number(item.order) || Date.now(),
    updatedAt: serverTimestamp()
  };
  try {
    if (id) {
      await updateDoc(doc(db, "majors", docId), payload);
    } else {
      await setDoc(doc(db, "majors", docId), { ...payload, createdAt: serverTimestamp() });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `majors/${docId}`);
  }
}

export async function deleteMajorItem(id) {
  const { db } = await initFirebase();
  try {
    await deleteDoc(doc(db, "majors", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `majors/${id}`);
  }
}

export async function saveNewsItem(id, item) {
  const { db } = await initFirebase();
  const docId = id || `news-${Date.now()}`;
  const payload = {
    title: String(item.title || "").trim().slice(0, 240),
    category: String(item.category || "").trim().slice(0, 80),
    date: String(item.date || "").trim().slice(0, 80),
    summary: String(item.summary || "").trim().slice(0, 600),
    content: String(item.content || "").trim().slice(0, 5000),
    isNewUpload: Boolean(item.isNewUpload),
    uploadedAt: Number(item.uploadedAt) || Date.now(),
    updatedAt: serverTimestamp()
  };
  try {
    if (id) {
      await updateDoc(doc(db, "news", docId), payload);
    } else {
      await setDoc(doc(db, "news", docId), { ...payload, createdAt: serverTimestamp() });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `news/${docId}`);
  }
}

export async function clearLatestNewsFlag(exceptId) {
  const { db } = await initFirebase();
  try {
    const snap = await getDocs(query(collection(db, "news"), limit(50)));
    const batch = writeBatch(db);
    let dirty = false;
    snap.docs.forEach((d) => {
      if (d.id !== exceptId && d.data().isNewUpload) {
        batch.update(d.ref, { isNewUpload: false, updatedAt: serverTimestamp() });
        dirty = true;
      }
    });
    if (dirty) await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, "news");
  }
}

export async function deleteNewsItem(id) {
  const { db } = await initFirebase();
  try {
    await deleteDoc(doc(db, "news", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `news/${id}`);
  }
}

export async function saveGalleryItem(id, item) {
  const { db } = await initFirebase();
  const docId = id || `gallery-${Date.now()}`;
  const payload = {
    title: String(item.title || "").trim().slice(0, 160),
    category: String(item.category || "Kegiatan Sekolah").trim().slice(0, 80),
    date: String(item.date || "").trim().slice(0, 80),
    caption: String(item.caption || "").trim().slice(0, 600),
    image: String(item.image || "").trim().slice(0, 600000),
    order: Number(item.order) || Date.now(),
    updatedAt: serverTimestamp()
  };
  try {
    if (id) {
      await updateDoc(doc(db, "gallery", docId), payload);
    } else {
      await setDoc(doc(db, "gallery", docId), { ...payload, createdAt: serverTimestamp() });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `gallery/${docId}`);
  }
}

export async function deleteGalleryItem(id) {
  const { db } = await initFirebase();
  try {
    await deleteDoc(doc(db, "gallery", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `gallery/${id}`);
  }
}

export async function fetchGuestbookEntries() {
  const { db } = await initFirebase();
  try {
    const snap = await getDocs(
      query(collection(db, "guestbook"), orderBy("createdAt", "desc"), limit(100))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "guestbook");
  }
}

export async function updateGuestbookStatus(id, status) {
  const { db } = await initFirebase();
  try {
    await updateDoc(doc(db, "guestbook", id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `guestbook/${id}`);
  }
}

export async function deleteGuestbookEntry(id) {
  const { db } = await initFirebase();
  try {
    await deleteDoc(doc(db, "guestbook", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `guestbook/${id}`);
  }
}

export async function clearAllGuestbookEntries() {
  const { db } = await initFirebase();
  try {
    const snap = await getDocs(query(collection(db, "guestbook"), limit(200)));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, "guestbook");
  }
}

export async function importGuestbookList(incoming) {
  const { db } = await initFirebase();
  if (!Array.isArray(incoming)) throw new Error("Data impor tidak valid.");
  let imported = 0;
  try {
    const batch = writeBatch(db);
    for (const raw of incoming.slice(0, 100)) {
      if (!raw || typeof raw !== "object" || !raw.nama || !raw.pesan) continue;
      const ref = doc(collection(db, "guestbook"));
      batch.set(ref, {
        nama: String(raw.nama).trim().slice(0, 120),
        kontak: String(raw.kontak || "-").trim().slice(0, 120),
        keperluan: String(raw.keperluan || "Informasi Umum").trim().slice(0, 120),
        pesan: String(raw.pesan).trim().slice(0, 2000),
        status: ["Baru", "Dibaca", "Selesai"].includes(raw.status) ? raw.status : "Baru",
        dateLabel: String(raw.dateLabel || formatIndonesianTimestampLabel(new Date())).slice(0, 80),
        createdAt: serverTimestamp()
      });
      imported += 1;
    }
    if (imported > 0) await batch.commit();
    return imported;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, "guestbook");
  }
}

export async function fetchSpmbRegistrations() {
  const { db } = await initFirebase();
  try {
    const snap = await getDocs(
      query(collection(db, "spmbRegistrations"), orderBy("createdAt", "desc"), limit(100))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "spmbRegistrations");
  }
}

export async function updateSpmbStatus(id, status) {
  const { db } = await initFirebase();
  try {
    await updateDoc(doc(db, "spmbRegistrations", id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `spmbRegistrations/${id}`);
  }
}

export async function deleteSpmbRegistration(id) {
  const { db } = await initFirebase();
  try {
    await deleteDoc(doc(db, "spmbRegistrations", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `spmbRegistrations/${id}`);
  }
}

export async function resetWebsiteToDefaults() {
  const { db } = await initFirebase();
  try {
    const [majorsSnap, newsSnap, gallerySnap] = await Promise.all([
      getDocs(query(collection(db, "majors"), limit(100))),
      getDocs(query(collection(db, "news"), limit(100))),
      getDocs(query(collection(db, "gallery"), limit(100)))
    ]);

    const batch = writeBatch(db);
    majorsSnap.docs.forEach((d) => batch.delete(d.ref));
    newsSnap.docs.forEach((d) => batch.delete(d.ref));
    gallerySnap.docs.forEach((d) => batch.delete(d.ref));

    batch.set(doc(db, "siteConfig", "main"), {
      ...cloneDefaultSiteConfig(),
      updatedAt: serverTimestamp()
    });

    DEFAULT_WEBSITE_DATA.majors.forEach((m, idx) => {
      batch.set(doc(db, "majors", m.id), {
        code: m.code,
        category: m.category,
        name: m.name,
        duration: m.duration,
        desc: m.desc,
        careers: m.careers,
        order: idx + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    DEFAULT_WEBSITE_DATA.news.forEach((n) => {
      batch.set(doc(db, "news", n.id), {
        title: n.title,
        category: n.category,
        date: n.date,
        summary: n.summary,
        content: n.content,
        isNewUpload: Boolean(n.isNewUpload),
        uploadedAt: Number(n.uploadedAt) || Date.now(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    await batch.commit();
    return loadAdminAllData();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "siteConfig/main");
  }
}
