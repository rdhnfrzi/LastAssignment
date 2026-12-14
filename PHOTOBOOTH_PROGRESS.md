# PHOTOBOOTH_PROGRESS

## Tahap 0 — Aset & fondasi data  ✅ selesai
- Aset frame diterima (aframe.zip): 7 overlay PNG disalin **byte-identik** ke `yeaaaa/flowers-for-someone/assets/frames/` (diverifikasi `cmp`). PNG asli (non-overlay) tidak dipakai di web, tidak disalin.
- Baru: `js/photobooth-frames.js` (koordinat slot dari `frame-slots.draft.json`, tidak diubah; wbmodern + 2 blok teks), `js/photobooth-stickers.js` (12 sticker SVG, dimuat malas).
- Validasi visual slot `bwcp` & `neutralm` dengan overlay: slot pas di lubang.
- Temuan: teks "TEKS BISA DI EDIT" pada wbmodern ada 4x di PNG (3 baris atas + 1 baris bawah). Diimplementasikan sebagai 2 blok teks (atas/bawah); bila diedit, area teks asli ditutup patch warna krem (255,249,241) lalu teks baru digambar. PNG tidak diubah.
- Keputusan teknis (aman, sesuai konsep): foto kamera 4:3 landscape (1280×960), filter via pipeline piksel Canvas yang sama untuk preview/capture/editor/export (tanpa ctx.filter, karena tidak ada di Safari lama).

## Tahap 1–7 — lihat bagian di bawah (diperbarui tiap tahap)

## Tahap 1 — Foundation & UI  ✅ (diuji)
- Baru: `js/photobooth.js`, `css/photobooth.css` (namespace `.pb-`), tombol "Live Photobooth" di bawah/atas CTA memori; modal full-screen mobile, panel terpusat di desktop. Dimuat lewat `flower.html` (yeaaaa) — `memory.js/css`, `build.py`, `shell-pages.js` **tidak diubah** (dicek `cmp`).
- Berubah: `yeaaaa/flowers-for-someone/flower.html` (+css/js photobooth, +font), `js/router.js` (hanya `allow="fullscreen; camera"`).
- Tes: halaman termuat tanpa error (satu-satunya error: Google Fonts tidak terjangkau di sandbox → fallback serif/sans).

## Tahap 2 — Kamera & capture  ✅ (diuji via kamera palsu Chromium)
- Auto (countdown 3 dtk, jeda 1 dtk, pause/batal, progress 1/6–6/6), Manual (shutter), front/back, preview mirror & capture TIDAK mirror, tepat 6 foto, kamera dimatikan saat keluar langkah kamera/modal/tab tersembunyi, fallback Upload (6 foto) bila kamera ditolak/tidak ada.
- Perbaikan: countdown memakai waktu nyata (sebelumnya drift saat main thread sibuk).

## Tahap 3 — Filter  ✅ (diuji)
- 8 filter persis (Natural, Warm, Cool, Mono, Noir, Vintage, Soft, Vivid) + slider intensitas 0–100%. Satu pipeline piksel Canvas (`filterCtx`) dipakai preview langsung, capture, editor, dan export → konsisten. Tanpa `ctx.filter` (tidak ada di Safari lama).

## Tahap 4 — Komposisi frame  ✅ (diuji, 7/7 frame)
- Foto digambar DI BAWAH overlay PNG asli (bleed 3px, slot dirotasi untuk neutralm); koordinat tidak diubah. 6 slot = 6 foto; 3/4/1 slot = langkah "Pilih foto favorit".
- Export tiap frame diverifikasi ukurannya = dimensi PNG asli (600×1800, 600×1800, 1080×1920, 1333×2000, 1080×1920, 1600×900, 1080×1350).

## Tahap 5 — Photo Editor  ✅ (diuji)
- Pilih slot, ganti foto per slot (swap bila bentrok), crop via pan + zoom (slider, scroll, pinch, panah keyboard), stiker (12 vektor, dimuat malas), teks custom, drag/resize/rotate/hapus, skala global (seluruh frame) atau per-foto, undo/redo (60 langkah, Ctrl+Z/Y).
- wbmodern: teks "TEKS BISA DI EDIT" (di PNG ada 4× → 2 blok: atas 3 baris, bawah 1 baris) bisa diedit isi/ukuran/posisi (drag)/alignment; ketuk teks di kanvas → fokus ke kolom edit. Tidak diedit = pixel identik dengan PNG asli (diuji diff = 0); diedit = area lama ditutup patch warna krem lalu teks baru digambar. PNG tidak dimodifikasi.

## Tahap 6 — Export  ✅ (diuji)
- 3 output PNG independen dari 6 foto yang sama: Frame Result, Photostrip vertikal (680×2940), Photo Grid 2×3 (1240×1466). Preview = render yang sama dengan export. Fallback "Buka gambar" (tekan-lama untuk simpan) bila unduhan diblokir. Peringatan keluar sesi (confirm di dalam modal + `beforeunload`) bila belum diunduh.

## Tahap 7 — Final testing  ✅
Playwright + Chromium headless, kamera palsu. Semua lulus:
- Izin & lifecycle kamera: stream `ended` setelah 6 foto, saat retake selesai, saat modal ditutup; kamera mati saat tab disembunyikan. Ditolak (NotAllowed) / tidak ada (NotFound) → pesan + Upload Photo.
- Countdown 3 dtk, jeda 1 dtk, Jeda/Lanjut (tertahan), Batal, progress 1/6–6/6, manual capture, tepat 6 foto, retake individual & seluruh sesi, preview mirror vs capture tidak mirror (teks kamera palsu terbaca terbalik di preview, normal di hasil).
- Upload fallback: tombol Lanjut aktif hanya saat 6 foto; ganti 1 foto dari review; sampai export.
- 8 filter, 7 frame, crop/zoom, stiker, teks, editable text wbmodern, undo/redo, 3 PNG × 7 frame = 21 unduhan valid.
- Touch (CDP): pinch-zoom slot, drag stiker 1 jari, pinch+rotate stiker 2 jari, handle hapus.
- Responsif: 360×640, 390×844, 768×1024, 1280×800 — tanpa horizontal overflow di setiap langkah (bug footer di layar sempit sudah diperbaiki). Desktop ≥860px: editor 2 kolom.
- Reduced motion: transisi/animasi dimatikan, countdown tetap berfungsi.
- Regresi: Upload Polaroid lama (upload, canvas, unduh `my-little-memory.png`, tutup) normal; CTA tidak bertumpuk di portrait/landscape/desktop; photobooth jalan di dalam iframe shell (`allow="fullscreen; camera"`); index, prelude, museum, letter, flower & halaman flowers-for-someone: 0 error/404.
- `diff` vs zip asli: hanya `js/router.js` (satu baris `allow`), `flower.html` (flowers-for-someone; tambah css/js/font) + file baru. `memory.js`, `memory.css`, `build.py`, `shell-pages.js` identik byte (cmp).

## Bug yang ditemukan & diperbaiki saat tes
1. Countdown drift saat main thread sibuk → memakai waktu nyata.
2. Tombol Kembali di langkah kamera/upload selalu ke Frame → diperbaiki.
3. Upload: slot awal `undefined` → NaN → foto tidak masuk; diberi default.
4. Footer langkah Hasil keluar layar di 360–390px → footer wrap.

## Masalah / catatan yang tersisa
- Belum diuji di perangkat nyata (iOS Safari, Android Chrome); hanya Chromium emulasi. Unduhan di iOS bergantung pada `download` atribut; cadangan "Buka gambar" disediakan. HEIC hanya terbaca di browser yang mendukungnya.
- Google Fonts (Cormorant Garamond/Inter) tidak terjangkau di sandbox; fallback Georgia/system-ui yang diuji. Tampilan font asli belum diverifikasi.
- Nama frame di UI (Receipt, Modern Mono, Blue Grid, Boarding Pass, Elegant Black, Neutral Moments, Beige Brown) saya beri sendiri; ubah di `js/photobooth-frames.js` bila perlu. Teks yang tertanam di PNG selain wbmodern (mis. "Person's Birthday" di bwc) tidak bisa diedit sesuai spesifikasi.
- 12 stiker adalah set vektor buatan baru (spesifikasi tidak menyediakan aset).
- Foto kamera disimpan 4:3 landscape (1280×960); frame portrait sempit (wbmodern/wmmodern) tampil kecil di editor mobile — gunakan gutter kiri/kanan kanvas untuk scroll.
- Hook uji `window.__pb` hanya aktif bila URL memuat `?pbtest`; aman dibiarkan.
- PNG asli non-overlay (aframe.zip) tidak disalin ke web; hanya 7 overlay (~6,5 MB total, dimuat malas satu per satu).
- Belum di-deploy (sesuai instruksi).


## Perbaikan final 14 Desember 2026
- Footer langkah Hasil memakai layout 2 kolom di layar mobile; teks tombol boleh membungkus dan tidak lagi keluar dari area tombol.
- Label unduhan dipersingkat menjadi `Unduh PNG` agar stabil pada lebar layar sempit.
- Saat tombol `sudah? click here yaa` ditekan, CTA `Create Your Memory` dan `Live Photobooth` langsung disembunyikan ketika urutan kejutan terakhir dimulai.
