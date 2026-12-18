# Website SMKN 1 Patrol

Website statis SMKN 1 Patrol menggunakan HTML, CSS, dan JavaScript. Proyek ini siap diunggah langsung ke Cloudflare Pages tanpa folder `functions`, Worker, atau database D1.

## Struktur utama

- `index.html`, `login.html`, `admin.html`: halaman utama, login, dan dashboard admin.
- `pages/`: halaman profil, informasi PCMB, dan kontak.
- `assets/css/`: stylesheet website.
- `assets/js/`: interaksi, autentikasi statis, dashboard, dan buku tamu.
- `data/school-data.js`: data awal website.

## Deploy ke Cloudflare Pages

1. Buka proyek Cloudflare Pages.
2. Pilih upload langsung atau hubungkan repository.
3. Unggah seluruh isi folder proyek sebagai situs statis.
4. Tidak perlu mengatur binding D1, environment variable, build command, atau output directory.

Cloudflare Pages hanya perlu menyajikan file statis. Semua data konten dan buku tamu disimpan pada browser pengguna melalui `localStorage` dan `IndexedDB`.

## Login admin

- Username: `smk0171`
- Password: `Azzura06`

Sesi admin disimpan lokal pada browser selama maksimal 8 jam. Setelah logout, sesi dihapus dari browser tersebut.

## Catatan penting

Autentikasi statis ini hanya sesuai untuk situs statis tanpa backend. Kredensial dan logika login dapat dilihat oleh pengguna yang memeriksa source code. Untuk perlindungan admin yang kuat, gunakan autentikasi server/Cloudflare Access atau Pages Functions.

Perubahan konten pada dashboard hanya tersimpan pada browser yang digunakan untuk mengedit. Untuk menampilkan perubahan pada semua perangkat, gunakan backend atau sinkronisasi database terpisah.
