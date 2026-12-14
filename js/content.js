/* Semua teks, nama, dan aset bisa diubah di sini. */
window.CONTENT = {
  name: "Salma",
  fullName: "Nadia Salma",
  from: "sincerely, a person",

  pages: [
    { id: "entrance", file: "index.html", title: "Pintu masuk" },
    { id: "prelude", file: "pages/prelude.html", title: "Prolog" },
    { id: "museum", file: "pages/museum.html", title: "Museum kecil" },
    { id: "letter", file: "pages/letter.html", title: "Sebuah surat" },
    { id: "garden", file: "flower.html", title: "Taman terakhir" }
  ],

  entrance: {
    lines: [
      "Hey.",
      "aku membuat satu sudut kecil di internet untukmu.",
      "nothing special, cuma beberapa hal yang ingin kubagi.",
      "Mau membukanya?"
    ],
    musicOn: "Masuk dengan musik",
    musicOff: "Masuk tanpa musik",
    musicNote: "musik bisa di pause di pojok kanan atas yaa.",
    musicFail: "Lagunya belum bisa diputar, tapi kamu tetap bisa menjelajah."
  },

  prelude: [
    "Sebelum kamu lanjut,",
    "semoga hari ini memperlakukanmu dengan lembut.",
    "semoga kamu menemukan alasan untuk tersenyum, hal-hal yang pantas dikenang, dan momen-momen kecil yang membuatmu bahagia.",
    "Karena hari ini milikmu. Dan aku ingin membuatnya sedikit lebih istimewa."
  ],

  museum: {
    quote: "Beberapa kenangan tidak butuh foto untuk tetap ada.",
    quoteEn: "Some memories don't need photographs to exist.",
    // Ganti img dengan foto di assets/images/. Kalau file belum ada, placeholder tampil otomatis.
    gallery: [
      { img: "assets/images/photo1.png", alt: "Foto 1", cap: "Koleksi No. 1", back: "Untukmu, yang hari ini telah melewatkan 365 hari perputaran semesta." },
      { img: "assets/images/photo2.png", alt: "Foto 2", cap: "Koleksi No. 2", back: "selamat bertambah usia, @nndiyeaa." },
      { img: "assets/images/photo3.png", alt: "Foto 3", cap: "Koleksi No. 3", back: "i also hope that everyone will be good to you, nad." },
      { img: "assets/images/photo4.png", alt: "Foto 4", cap: "Koleksi No. 4", back: "and i hope you'll love yourself as always." }
    ],
    details: [
      { s: "☕", t: "Sesuatu yang hangat", d: "Hal kecil yang membuat hari terasa lebih ramah." },
      { s: "☂", t: "Hujan sore", d: "Alasan untuk berhenti sebentar dan bernapas." },
      { s: "♪", t: "Lagu yang pas", d: "Datang tepat waktu, tanpa diminta." },
      { s: "✉", t: "Pesan yang tak terduga", d: "Sederhana, tapi bikin senyum sendirian." },
      { s: "❀", t: "Bunga di pinggir jalan", d: "Tumbuh tanpa ada yang menyuruh." }
    ],
    universe: [
      { s: "☾", t: "Bulan", d: "Selalu kembali, meski terkadang tak terlihat." },
      { s: "✦", t: "Bintang", d: "Jauh, namun cahayanya sampai juga." },
      { s: "✧", t: "Rasi", d: "Titik-titik biasa yang menjadi cerita jikalau dihubungkan." }
    ],
    unphoto: [
      "Ada momen yang hanya hidup di ingatan.",
      "Ada tawa yang tidak sempat difoto, tapi masih terdengar jelas.",
      "Ada hari biasa yang diam-diam jadi hari yang baik."
    ]
  },

  wishes: [
    { x: 14, y: 24, t: "Semoga kamu selalu menemukan orang-orang yang membuatmu merasa dihargai." },
    { x: 36, y: 12, t: "Semoga mimpi-mimpimu menemukan jalannya menjadi nyata." },
    { x: 58, y: 34, t: "Semoga kamu tidak pernah lupa bahwa kamu pantas mendapat hal-hal yang indah." },
    { x: 78, y: 22, t: "Semoga kamu selalu punya keberanian untuk tumbuh." },
    { x: 66, y: 66, t: "Semoga kamu selalu punya alasan untuk bangga pada dirimu sendiri." },
    { x: 30, y: 62, t: "Semoga hari-harimu lebih banyak ringan daripada berat." }
  ],
  secretMoon: "Kamu menemukan rahasia bulan. Semoga malam-malammu selalu tenang.",
  jar: [
    "Semoga hari ini ada hal kecil yang membuatmu tertawa.",
    "Semoga kamu tidur nyenyak malam ini.",
    "Semoga kamu bertemu kabar baik yang tidak kamu duga.",
    "Semoga kamu sabar pada dirimu sendiri.",
    "Semoga tahun ini penuh tempat baru dan orang baik.",
    "Semoga kamu selalu dikelilingi hal yang hangat.",
    "Semoga langkah kecilmu hari ini terasa cukup.",
    "Semoga kamu ingat untuk istirahat."
  ],

  letter: [
    "Nad,",
    "Jujur, aku ngga terlalu tahu bagaimana cara menuangkan semuanya ke dalam kata-kata.",
    "Untukmu, yang hari ini bertambah usia.",
    "Berbahagialah selalu, ya.",
    "Semoga bab baru ini membawamu lebih dekat pada hal-hal yang selama ini kamu harapkan.",
    "Semoga selalu bertemu orang-orang baik, melihat tempat-tempat indah, dan tak pernah kehabisan alasan untuk tersenyum.",
    "You deserve it, bukan hanya hari ini, namun di hari-hari biasa sesudahnya.",
    "Terima kasih sudah menjadi seseorang yang jalannya pernah bersinggungan dengan jalanku.",
    "Selamat ulang tahun. Sebab, di antara begitu banyak hal yang kamu perjuangkan untuk orang lain, semoga kali ini, kehidupan juga memperjuangkan kebahagiaanmu."
  ],

  // Lagu latar global (diputar di semua halaman, dikendalikan tombol bulat di pojok layar).
  music: {
    play: "Putar musik",
    pause: "Jeda musik",
    loading: "Memuat lagu…",
    error: "Lagunya belum bisa dimuat. Ketuk tombol musik untuk mencoba lagi.",
    blocked: "Browser menahan pemutaran. Ketuk tombol musik untuk memulai."
  },

  finale: {
    forName: "untuk Salma",
    title: "Happy Sweet Seventeen.",
    sub: "semoga semua yang kamu impikan menemukan jalannya untuk pulang kepadamu, dan semoga kemana pun hidup membawamu, selalu ada kebaikan yang menyertai langkahmu. selamat bertambah usia. semoga hidup selalu baik kepadamu..",
    line: "mekarlah selalu.",
    sign: "Dibuat dengan sedikit pikiran, sedikit waktu, dan tugas akhir semester.",
    hint: "Sentuh langit untuk menanam bunga."
  }
};
