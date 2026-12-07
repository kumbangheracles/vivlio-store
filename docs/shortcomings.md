# Kekurangan, Bug, dan Risiko

Disusun berdasarkan hasil pemindaian kode. Tingkat keparahan: **KRITIS**, **TINGGI**, **SEDANG**, **RENDAH**.

---

## A. Keamanan (Security)

### A1. KRITIS — Login menerima password apa pun
**Lokasi:** `back-end/controller/auth.controller.js:296-298`, `back-end/config/encryption.js:3-8`

```js
const validPassword = await encrypt(password, user.password);
if (!validPassword) return res.status(403).json({ message: INVALID });
```

Fungsi `encrypt(password)` hanya menerima **satu** argumen; argumen kedua (`user.password`) diabaikan dan salt selalu `process.env.ACCESS_TOKEN`. Hasil `encrypt()` selalu berupa string hex yang **truthy**, sehingga `if (!validPassword)` **tidak pernah true**. Artinya: untuk user yang ada, **password salah tetap lolos login**. Ini melumpuhkan autentikasi.

**Perbaikan:** gunakan `bcrypt.compare(password, user.password)` (atau `crypto.timingSafeEqual` dengan hash tersimpan), dan hapus pemakaian `encrypt` untuk verifikasi.

**Status: ✅ Diperbaiki.** `encryption.js` kini punya `hashPassword` (bcrypt) + `verifyPassword` (bcrypt & PBKDF2 legacy via `timingSafeEqual`); login memakainya. Password baru (register/reset) di-hash bcrypt.

### A2. KRITIS — Reset password tanpa verifikasi (Account Takeover)
**Lokasi:** `back-end/routes/auth.js` (`PATCH /forgot-password/:id`), `back-end/controller/auth.controller.js:498`

Endpoint publik menerima `:id` di URL dan langsung mengganti password tanpa membuktikan kepemilikan (tidak memakai OTP/token hasil `verify-email`). Siapa pun yang mengetahui UUID user dapat mengganti password-nya.

**Perbaikan:** buat alur reset via token/OTP berumur pendek yang diikat ke user, jangan pernah menerima `id` mentah dari client.

**Status: ✅ Diperbaiki.** `verify-email` tipe `forgotPassword` mengembalikan `resetToken` JWT berumur 15 menit (fingerprint password = single-use). `PATCH /auth/forgot-password` (tanpa `:id`) wajib `token` dan menolak tanpa OTP terverifikasi. Frontend & CMS diperbarui.

### A3. KRITIS — IDOR + Privilege Escalation pada User
**Lokasi:** `back-end/routes/user.js:315-319` (`PATCH /:id`), `:448-452` (`PATCH /cms/:id`), `:585-589` (`DELETE /:id`), `:356`

- Role `customer` diizinkan memanggil `PATCH /:id` dan `DELETE /:id` untuk **id user mana pun** (tidak ada cek `req.id === id`).
- `const updateData = { ...req.body }` (mass assignment) memungkinkan pengubahan `roleId`, `isActive`, dll. Customer dapat menaikkan dirinya/orang lain menjadi `super_admin`.
- `PATCH /cms/:id` juga mengizinkan `customer` (padahal endpoint CMS seharusnya admin-only).

**Perbaikan:** batasi endpoint ke admin, terapkan whitelist field, dan verifikasi kepemilikan untuk endpoint self-service.

### A4. TINGGI — Price Tampering pada Pembayaran
**Lokasi:** `back-end/controller/midtrans.controller.js:175-213` dan `:236-272`

Harga & gross amount dihitung dari `req.body` (`price`, `books[].price`), bukan dari tabel `books`. Client dapat mengirim harga palsu (mis. Rp1) dan tetap membuat transaksi/`userpurchases` dengan harga tersebut.

**Perbaikan:** selalu ambil `price` dari DB berdasarkan `bookId`, validasi stok & quantity, hitung total di server.

### A5. TINGGI — Review bisa diubah/dihapus siapa pun
**Lokasi:** `back-end/routes/book_review.js:19-23`, `back-end/controller/bookreview.controller.js` (`updateReview`, `deleteReview`)

`PATCH /:id` dan `DELETE /:id` hanya memakai `authMiddleware`; tidak ada cek pemilik review maupun role admin. User mana pun dapat mengubah/menghapus review orang lain.

### A6. TINGGI — Endpoint detail review tidak bisa diakses (bug otorisasi)
**Lokasi:** `back-end/routes/book_review.js:9-13`

`GET /:id` memakai `checkRole(...)` **tanpa** `authMiddleware`, sehingga `req.role` tidak pernah diisi → selalu 403. Endpoint praktis mati.

### A7. SEDANG — Upload/hapus media Cloudinary terbuka untuk customer
**Lokasi:** `back-end/routes/media.js:12,22,30`, `back-end/controller/media.controller.js` (`remove`)

Customer dapat meng-upload dan **menghapus file Cloudinary mana pun** hanya dengan `fileUrl` (tidak ada cek kepemilikan/ownership). Risiko penghapusan aset.

### A8. SEDANG — Mass assignment di banyak endpoint
- `Genre.create({ ...req.body })`, `Genre.update(req.body, ...)` (`genre.controller.js`)
- `Book.update(req.body, ...)` (`book.controller.js`)
- `BookReview.update(req.body, ...)`, `Role.create(req.body)`, `BookCategory.create({ ...req.body })`
- Inline route `book_category` POST/PATCH.

Client bisa menyisipkan field sensitif (mis. `createdByAdminId`, `isPopular`, `status`) yang tidak seharusnya.

### A9. SEDANG — Kode OTP & data sensitif di-log
- `auth.controller.js:207` log `Stored: <code> Input: <code>`.
- `authMiddleware.js` log `decoded.UserInfo`.
- `auth.controller.js` (login/refresh) log `req.cookies`, `decoded`, user.
- `transaction.controller`, `book.controller`, dll banyak `console.log(req.query)`.

Log produksi berpotensi membocorkan token/OTP/data pribadi.

**Status: ⚠️ Sebagian.** Log OTP di `verifyEmail` sudah dihapus; log cookie/decoded di login/refresh masih ada.

### A10. SEDANG — Tidak ada rate limiting
Tidak ada proteksi brute-force di `/auth/login`, `/auth/register`, `/auth/verify-email`, `/auth/resend-code-verification`, dan endpoint upload. Rentan spam OTP/brute force.

### A11. SEDANG — Secret/crypto lemah
- `encrypt` memakai `ACCESS_TOKEN` (secret JWT) sebagai salt PBKDF2 statis (bukan salt acak per-user) + hanya 1000 iterasi.
- `config/tokenGenerator.js` membuat `crypto.randomBytes(32)` **setiap boot** dan men-`console.log`-nya; tidak dipakai (mematikan rotasi/invalidasi token yang tidak terduga bila dipakai).
- `register` & `forgotPassword` memanggil `encrypt(password, 10)` — angka 10 dianggap salt pada pola lain tapi di sini diabaikan.

**Status: ✅ Sebagian.** Password baru (register/reset) kini bcrypt salt acak (12 rounds); hash lama tetap terverifikasi lewat `verifyPassword`. `encrypt` dipertahankan hanya untuk kompatibilitas seed/data lama.

### A12. RENDAH — CORS hardcoded & logout cookie tidak konsisten
- CORS hanya origin `localhost` (tidak configurable via env), `credentials: true`.
- `logout` memakai `clearCookie` dengan `sameSite: "None", secure: false` sementara cookie diset `sameSite: "Lax"`, sehingga cookie mungkin tidak terhapus di beberapa browser.

### A13. RENDAH — Data seed & kredensial default
- Seeder membuat super admin `herkalsuperadmin@admin.com` / `superadmin123` dengan password lemah.
- CMS menyimpan kredensial default login di `cms/src/types/user.type.ts` (`initialLogin`) — termasuk email & password super admin.
- File `backup.sql` (root & `back-end/`) ikut ter-track di git dan kemungkinan memuat data nyata.

---

## B. Bug Fungsional / Logika

### B1. TINGGI — `getAll` duplikat menimpa implementasi
**Lokasi:** `back-end/controller/book.controller.js:383` dan `:626`
Ada dua `async getAll` dalam satu objek `module.exports`. Definisi kedua menimpa yang pertama; implementasi pertama (yang memakai cache per-user) menjadi dead code. Perilaku akhir bergantung pada versi kedua (cache publik + flag user terpisah).

### B2. TINGGI — Password tidak bisa diubah lewat endpoint user
**Lokasi:** `back-end/routes/user.js:359-365`
`isSamePassword` selalu truthy (bug A1), sehingga cabang `else` menghapus `password` dari `updateData`; password tidak pernah diperbarui.

### B3. SEDANG — Masa berlaku OTP tidak sesuai komentar
**Lokasi:** `auth.controller.js:195`
`EXPIRATION_TIME = 60 * 60 * 1000; //1 menit` → sebenarnya **1 jam**, bukan 1 menit. Mengubah risiko keamanan dan UX.

**Status: ✅ Diperbaiki.** OTP kini berlaku **10 menit** (`OTP_EXPIRATION_MS`), dan kode + `verificationCodeCreatedAt` dibersihkan setelah dipakai.

### B4. SEDANG — `verifyEmail` tidak selalu mengirim response
Jika `type` bukan `"verifiedUser"`/`"forgotPassword"` (mis. undefined), tidak ada `res` yang dikirim → request menggantung.

**Status: ✅ Diperbaiki.** Tipe tidak dikenal kini dibalas `400 Invalid verification type`.

### B5. SEDANG — Field statistik buku salah saat create
**Lokasi:** `book.controller.js` (`createBook`)
Membuat `BookStats` dengan `purchaseCount` & `popularityScore`, padahal model `bookStats.js` hanya punya `views`, `wishlistCount`, `cartCount`, `purchases`. Field yang tidak ada diabaikan; nilai default tidak konsisten dengan penamaan yang dipakai di endpoint.

### B6. SEDANG — Harga & expiry diturunkan janggal
`transaction.controller.js` menambahkan `expiry_time = purchaseDate + 2 menit` saat membaca data, sementara `userPurchases` punya kolom `expiry_time` sendiri. Sumber kebenaran ganda.

### B7. SEDANG — Stok tidak direservasi saat checkout
Stok baru dikurangi saat webhook `settlement`. Dua pembeli dapat checkout melebihi stok; penolakan baru terjadi setelah bayar (pengalaman buruk, potensi refund manual).

### B8. RENDAH — Inconsistency response shape
Endpoint mengembalikan campuran `status`, `result`, `results`, `data`, `message`, dan kadang langsung objek (mis. `GET /book-category/:categoryId` mengembalikan objek mentah). Menyulitkan client.

### B9. RENDAH — Typo & sisa kode
- `helpers/deleteCoudinary.js` (typo "Coudinary").
- Banyak blok comment mati (percobaan `bcrypt`, query lama, dsb).
- Import tak terpakai (`Op, or`, `where`).
- `book_category` delete hanya menghapus kategori di dalam `if (categoryImage.length > 0)`; jika kategori tanpa gambar, **kategori tidak terhapus**.

### B10. RENDAH — Pencarian `isRecomend` tidak berpengaruh
`book.controller.js` `getAllClient`: `if (isRecomend) { filters.isRecomend; }` — statement tanpa assignment, filter tidak diterapkan.

---

## C. Arsitektur & Kualitas Kode

### C1. TINGGI — Tidak ada layer service/repository
Business logic menumpuk di controller, sebagian besar endpoint `users` & `book-category` ditulis **inline di file route**. Sulit dites dan dipelihara.

### C2. TINGGI — `sequelize.sync()` dipakai di runtime
`server.js` memanggil `sequelize.sync()` padahal sudah ada folder `migrations`. Sync dapat mengubah skema tanpa jejak, konflik dengan migration, dan berbahaya di produksi. Seharusnya `migrate` via CLI/entrypoint saja.

### C3. SEDANG — Penamaan tidak konsisten
`book_category.js` vs `bookImage.js` vs `BookReviews.js` vs `userWishlist.js`; controller `bookreview.controller.js` vs route `book_review.js`. Menyulitkan navigasi.

### C4. SEDANG — Error handling berulang & tidak konsisten
Setiap controller mengulang `try/catch` dengan bentuk response berbeda; tidak ada `express-async-errors`/error middleware terpusat. Beberapa `catch` mengabaikan `t.rollback()` (mis. `user.js` DELETE).

### C5. SEDANG — Tidak ada validasi request terpusat
Hanya register yang memakai Yup. Endpoint lain menerima `req.body` mentah. Tidak ada validasi tipe/pagination (mis. `limit` bisa sangat besar/negatif di beberapa tempat).

### C6. SEDANG — Logging produksi berlebihan
Ratusan `console.log`/`console.error` tanpa logger terstruktur (level, request-id). Tidak ada observability (metrics/tracing).

### C7. RENDAH — Swagger tidak aktif
`app.js:77` `// app.use("/api-docs", ...)` di-comment, dan dokumentasi JSDoc hanya sebagian. Kontrak API tidak tersedia.

### C8. RENDAH — Duplikasi logika upload/gambar
Logika parse `images`/`profileImage`/`categoryImage` dari string JSON diulang di banyak tempat.

---

## D. Testing & Kualitas

### D1. TINGGI — Cakupan test sangat minim
- Backend: `tests/book.test.js` (mock model, satu kasus `getAllCommon`), `tests/health.test.js` (GET `/`), dan `tests/load.test.js` (k6). Tidak ada test auth, pembayaran, cart, dll.
- CMS: hanya `src/App.test.tsx`.
- Frontend: **tidak ada** test (meski `test` script ada di CMS).

### D2. SEDANG — Test bergantung pada mock, bukan DB
Test backend mem-mock `../models`, sehingga bug nyata (mis. A1, A4) tidak terdeteksi.

### D3. RENDAH — Tidak ada lint/typecheck gate di CI
Backend tidak punya script lint. CMS/Frontend punya ESLint, tetapi tidak ada konfigurasi CI yang menjalankannya.

---

## E. Frontend Client (`front-end/`)

### E1. SEDANG — Middleware route protection salah
**Lokasi:** `front-end/src/middleware.ts`
- Matcher `/book/:path` seharusnya `/book/:path*`; `/book/[id]` bisa tidak terproteksi.
- Daftar route terproteksi menyebut `/blog`, `/shop`, `/about-us`, `/contact-us` yang **tidak ada** di aplikasi; halaman penting lain (mis. `/payment`, `/result`) tidak dilindungi.
- `authorized: () => true` membuat `withAuth` tidak benar-benar memblokir; semua logika bergantung pada pengecekan manual di dalam middleware.

### E2. SEDANG — Panggilan `getSession()` di setiap request
`myAxios` request interceptor memanggil `getSession()` (async) untuk setiap request, menambah latensi. Timeout request diset 1 jam (`1000 * 60 * 60`) yang tidak wajar.

### E3. SEDANG — Dua mekanisme auth bercampur
NextAuth (server) + hook `useAuth` custom + Zustand user store. Sumber kebenaran status login tersebar dan berpotensi tidak sinkron.

### E4. RENDAH — Campuran styling berlapis
Tailwind 4 + styled-components + `twin.macro` + Ant Design sekaligus → bundle lebih besar, potensi konflik style, dan `twin.macro` tidak lagi aktif dikembangkan.

### E5. RENDAH — Banyak `any` dan `console.log`
Komponen besar (mis. `components/Home/index.tsx`) dengan tipe longgar dan log debug.

---

## F. CMS (`cms/`)

### F1. SEDANG — Route review memakai komponen artikel
**Lokasi:** `cms/src/navigation/RouteNavigation.tsx`
Route `/book-reviews/add`, `/:id/edit`, `/:id/detail` me-render `ArticleEdit`/`ArticleDetail` (copy-paste). Fitur review di CMS tidak berfungsi benar.

### F2. SEDANG — Kredensial default di source
`cms/src/types/user.type.ts` (`initialLogin`) memuat email & password super admin. Hapus sebelum publikasi.

### F3. SEDANG — Token dibaca sekali saat modul dimuat
`cms/src/helper/myAxios.ts` mengambil `localStorage.getItem("accessToken")` **saat instance dibuat**; setelah refresh token, header bisa memakai token lama sampai reload.

### F4. RENDAH — `useSessionManager` kompleks
Terdapat `setInterval` di level modul plus duplikasi konstanta `SESSION_DURATION`/`MODAL_BEFORE` di dalam dan luar hook; berpotensi timer ganda/leak.

### F5. RENDAH — Duplikasi komponen
Banyak komponen generik duplikat antara `cms` dan `front-end` (`AppButton`, `AppTable`, `AppInput`, `AppSelect`, `DetailItem`, `RichText`, `GlobalLoading`, `StarLabel`, dll). Idealnya dipisah ke paket shared.

---

## G. DevOps & Operasional

### G1. SEDANG — CMS tidak ikut docker-compose
Service `cms` di-comment; `env_file` untuk CMS salah menunjuk ke `front-end/.env.local`. Build stack tidak lengkap.

### G2. SEDANG — Backend memakai Dockerfile.dev di compose
Compose menjalankan backend dengan `Dockerfile.dev` + volume bind dan entrypoint, bukan image produksi. Ada `Dockerfile.stg` tetapi tidak dipakai di compose.

### G3. SEDANG — Tidak ada CI/CD
Tidak ada workflow GitHub Actions/GitLab CI untuk lint, test, build, atau image scan. Tidak ada healthcheck aplikasi (hanya MySQL/Redis).

### G4. SEDANG — `backup.sql` ter-track di git
Dua file `backup.sql` (root dan `back-end/`) masuk repository. Berisiko membocorkan data/struktur dan menambah ukuran repo.

### G5. RENDAH — Tidak ada workspace/root scripts
Tiga `node_modules` terpisah, tidak ada perintah agregat (mis. `pnpm -w`, Turborepo) untuk dev/build/test seluruh project.

### G6. RENDAH — Dockerfile CMS `preview`
`cms/Dockerfile.stg` menjalankan `npm run preview` (server preview Vite) setelah build, bukan server statis produksi yang semestinya (nginx/`serve`).

---

## H. Dokumentasi

### H1. RENDAH — README tidak lengkap & duplikatif
README root berisi versi EN & ID yang isinya sama, tanpa langkah setup per aplikasi, skema env, atau perintah migration/seed. README frontend masih template `create-next-app`.

### H2. RENDAH — Tidak ada ERD/API contract
Tidak ada diagram relasi database maupun spesifikasi API resmi (Swagger dinonaktifkan).

---

## I. Prioritas Perbaikan yang Disarankan

1. **Perbaiki verifikasi password login** (A1) — tanpa ini seluruh keamanan runtuh.
2. **Amankan reset password** (A2) dan **IDOR/privilege user** (A3).
3. **Hitung harga di server** untuk Midtrans (A4).
4. **Batasi review & media berdasarkan kepemilikan** (A5, A7).
5. **Hapus `sequelize.sync()`**, gunakan migration; perbaiki `getAll` duplikat (C2, B1).
6. **Aktifkan rate limiting, hentikan log sensitif, ganti salt PBKDF2** (A9-A11).
7. **Tambahkan test integrasi** untuk auth, cart, checkout, dan webhook (D1-D2).
8. **Rapikan deployment** (CMS di compose, Dockerfile produksi, CI) dan **hapus `backup.sql`** dari repo (G1-G5).
