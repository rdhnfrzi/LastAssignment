# A Little Universe

Website ulang tahun multi-halaman (HTML/CSS/JS murni, tanpa framework).

## Menjalankan
Jalankan lewat server: `python3 -m http.server` lalu buka `localhost:8000` (atau deploy ke GitHub Pages/Netlify; semua path relatif).

> **Penting untuk musik:** agar lagu menyambung terus saat pindah halaman, situs harus dibuka lewat `http(s)://`.
> Kalau `index.html` dibuka langsung sebagai `file://`, browser melarang navigasi tanpa reload, sehingga
> situs tetap berjalan normal tetapi lagu berhenti setiap pindah halaman (tombol musik tetap bisa dipakai ulang).

## Mengubah isi
- **Semua teks, nama, ucapan, surat, bintang, lagu:** `js/content.js`
- **Foto:** `assets/images/photo1.png` … `photo4.png` (nama/ekstensi diatur di `content.js`). Kalau file tidak ada, placeholder tampil otomatis.
- **Lagu latar:** `assets/music/backsound.mp3` (path, judul, artis, dan teks tombol di `song`/`music` pada `content.js`). Tidak ada autoplay: lagu hanya mulai setelah pengunjung memilih *Masuk dengan musik* atau menekan tombol musik. Kalau file tidak bisa dimuat, muncul pesan ramah.
- **Warna & tipografi:** variabel `:root` di `css/style.css`
- **Bunga finale:** `js/flower.js` (palet `PAL`, jumlah & tinggi di `layout()`/`mk()`)
- **Tambah/hapus halaman:** edit `build.py` + daftar `pages` di `content.js`, lalu jalankan `python3 build.py` (ini juga membuat ulang `js/shell-pages.js` yang dipakai router).

## Alur
index (pilih musik) → prolog → museum → hal yang kuperhatikan → surat → taman terakhir → yeaaaa (animasi teks) → bunga.
Progres tersimpan di localStorage; link taman terakhir di menu terkunci sampai semua halaman dikunjungi. "Ulangi dari awal" ada di menu.

## Easter egg
Buka semua catatan di halaman "Hal yang kuperhatikan"; ketuk bulan 3x di semesta; sentuh langit di taman terakhir untuk menanam bunga.


## Sambungan YEAAAA
Setelah taman terakhir, pilih **Lanjutkan kejutan** untuk membuka `yeaaaa/index.html`. Dari sana alur berlanjut ke halaman bunga di `yeaaaa/flowers-for-someone/`.

## Musik global
- `js/music.js` — satu elemen `<audio>` + tombol bulat mengambang (putar/jeda, piringan hitam berputar saat bermain).
- `js/router.js` — pindah halaman tanpa memuat ulang dokumen (URL asli, back/forward tetap bekerja), sehingga lagu tidak putus.
- `js/shell-pages.js` — dibuat otomatis oleh `build.py`.
- "Lanjutkan kejutan" membuka `yeaaaa/index.html` di dalam iframe layar penuh (URL: `flower.html#kejutan`) supaya lagu tetap berjalan di pengalaman bunga terakhir.

## Catatan peningkatan UI/UX (interaksi & animasi)
Lapisan ini ditambahkan di atas desain asli; konten, aset, musik, dan folder `yeaaaa/` tidak diubah.
- `css/style.css` — blok "ENHANCEMENT LAYER" di bagian paling bawah (token easing, hover/active/focus, ripple, menu, lightbox, ambient). Hapus blok itu untuk kembali ke tampilan sebelumnya.
- `js/main.js` — ripple (satu listener global), menu animasi, stagger scroll-reveal (`.rise`), cegah klik ganda saat pindah halaman.
- `js/pages.js` — kelas `rise` pada kartu, status loading tombol masuk, lightbox beranimasi + fokus terkunci, kursor ketik di surat.
- `js/router.js` — scroll ke atas saat pindah halaman kini instan (sebelumnya ikut `scroll-behavior:smooth`).
Semua animasi hanya memakai transform/opacity dan dimatikan oleh `prefers-reduced-motion`.
