# Arsitektur Sistem

## 1. Gambaran Besar

```text
                 +---------------------------+
                 |        Browser            |
                 +------------+--------------+
                              |
          +-------------------+--------------------+
          |                                        |
   +------v-------+                        +-------v--------+
   | front-end    |                        |   cms          |
   | Next.js 15   |                        | React + Vite   |
   | :3002        |                        | :3001          |
   +------+-------+                        +-------+--------+
          |  HTTP (axios / NextAuth)               | HTTP (axios)
          |  Bearer access token                   | Bearer access token
          +-------------------+--------------------+
                              |
                    +---------v----------+
                    | back-end           |
                    | Express REST API   |
                    | :3000              |
                    +----+----+----+-----+
                         |    |    |
             +-----------+    |    +------------------+
             |                |                       |
      +------v-----+   +------v------+          +------v-------+
      | MySQL 8    |   | Redis 7     |          | Cloudinary   |
      | (Sequelize)|   | cache/queue |          | (media)      |
      +------------+   +------+------+          +--------------+
                              |
                       +------v------+   +-------------+
                       | BullMQ      |   | Midtrans    |
                       | workers/jobs|   | (Snap API)  |
                       +-------------+   +-------------+
```

Komunikasi:
- `front-end` dan `cms` **hanya** berbicara dengan `back-end` melalui REST API.
- Autentikasi memakai **JWT access token** (header `Authorization: Bearer <token>`) + **refresh token** (cookie `httpOnly`).
- Media disimpan di Cloudinary (bukan disk lokal).
- Pembayaran memakai Midtrans Snap; status final masuk lewat **webhook** `POST /midtrans/webhook`.

## 2. Struktur Repository

```text
vivlio-store/
├── back-end/        # REST API
├── cms/             # Admin panel (SPA)
├── front-end/       # Client store (SSR/SSG)
├── docker-compose.yaml
├── backup.sql
└── docs/            # dokumentasi ini
```

Tidak ada workspace manager/root `package.json` — ketiga aplikasi punya `package.json` dan `node_modules` masing-masing.

## 3. Backend (`back-end/`)

### 3.1 Stack
- Runtime: Node.js (CommonJS), Express 4
- ORM: Sequelize 6 + `mysql2` (MySQL 8)
- Auth: `jsonwebtoken`, `cookie-parser`, `bcryptjs` (di beberapa tempat) + crypto PBKDF2
- Validasi: `yup`
- Upload: `multer` (memory storage) → `cloudinary`
- Cache/queue: `redis` 6, `bullmq` 6, `node-cron`
- Email: `nodemailer` (Gmail)
- Payment: `midtrans-client`
- Dokumentasi: `swagger-jsdoc` + `swagger-ui-express` (UI saat ini di-comment)
- Test: `jest`, `supertest`, `k6` (load)

### 3.2 Lapisan (layering)
```text
server.js  -> bootstrap: connect DB, sequelize.sync(), start queue worker, listen
app.js     -> express app: CORS, cookie, json, mount semua route, error handler
routes/    -> definisi endpoint + middleware (authMiddleware, checkRole, upload)
controller/-> business logic (query Sequelize, transaksi, response)
models/    -> definisi tabel Sequelize + asosiasi (models/index.js)
middleware/-> authMiddleware.js, uploadMiddleware.js
service/   -> email.service.js (kirim OTP)
helpers/   -> deleteCloudinary, updatePopularityBook
utils/     -> generateId, redisClient, verificationCode
config/    -> database, config (sequelize-cli), encryption, uploader, tokenGenerator
jobs/      -> cleanup unverified users (node-cron)
queues/    -> connection.queue, cleanup.queue, email.queue
workers/   -> cleanup.worker, email.worker
docs/      -> swagger
migrations/seeders -> skema + data awal
```

> Catatan: sebagian besar endpoint `users` dan `book-category` justru ditulis **inline di file route**, bukan di controller — jadi pola layering tidak konsisten.

### 3.3 Bootstrap
`server.js`:
1. `connectDB()` (authenticate)
2. `sequelize.sync()` (bukan `migrate`) -- model disinkronkan otomatis ke DB
3. load `workers/cleanup.worker` dan `workers/email.worker`
4. jadwalkan BullMQ job scheduler: `delete-unverified-users` dan `delete-old-transactions`
5. `app.listen(PORT || 3000)`

> `jobs/cleanUpUnverifiedUsers` (node-cron lama) tidak dipakai; cleanup memakai BullMQ (`queues/cleanup.queue` + `workers/cleanup.worker`). Pengiriman email verifikasi tetap langsung (sinkron) di `auth.controller`; email status transaksi dikirim asinkron via BullMQ (`queues/email.queue` + `workers/email.worker`).

### 3.4 Autentikasi & Otorisasi
- **Register**: validasi Yup → cek duplikat email/username → hash password → buat kode OTP → kirim email.
- **Login**: cari user by username/email → verifikasi password → cek `isVerified` → ambil role → buat:
  - `accessToken` JWT, `expiresIn: 12h`, payload `UserInfo`
  - `refreshToken` JWT, `expiresIn: 1d`, disimpan di cookie `jwt` (httpOnly, sameSite Lax)
- **authMiddleware**: verifikasi access token, cari role & user di DB tiap request, isi `req.id`, `req.user`, `req.role`.
- **checkRole(roles[])**: cek `req.role` termasuk daftar role yang diizinkan.
- **Refresh**: baca cookie `jwt` → verifikasi refresh token → buat access token baru.
- **Roles**: `super_admin`, `admin`, `customer` (seed).

### 3.5 CORS & Cookie
- CORS hanya mengizinkan origin hardcoded: `localhost:3000/3001/3002`, `credentials: true`.
- Refresh token cookie `httpOnly`, `secure` hanya jika `NODE_ENV=production`, `sameSite: "Lax"`.

### 3.6 Redis (caching)
- `utils/redisClient.js` connect ke `REDIS_URL`.
- Cache daftar buku (`books:getAll:*`) TTL 5 menit dan wishlist (`wishlist:user:*`) TTL 5 menit.
- Cache di-invalidasi manual saat wishlist berubah (`clearWishlistCache`).
- Jika Redis error, beberapa endpoint fail-open (lanjut ke DB).

### 3.7 Background Job / Queue
- `queues/connection.queue.js`: koneksi Redis (IORedis) bersama untuk BullMQ (`REDIS_URL`, default `redis://127.0.0.1:6379`).
- `queues/cleanup.queue.js` + `workers/cleanup.worker.js`: BullMQ cleanup queue.
  - `delete-unverified-users` (scheduler `*/1 * * * *`): hapus user `isVerified=false` yang `verificationCodeCreatedAt` kedaluwarsa.
  - `delete-old-transactions` (scheduler `0 2 * * *`, harian 02:00): hapus `userpurchases` dengan `purchaseDate < now-2 bulan` untuk status `PAID/FAILED/EXPIRED/CANCELLED/PENDING`.
- `jobs/delete-unverified-users.js` + `jobs/delete-old-transactions.js`: mendaftarkan scheduler (upsert) saat server start.
- `queues/email.queue.js` + `workers/email.worker.js`: BullMQ email queue (aktif). Menangani job `transaction-status` (dan kompatibel `transaction-success`) untuk kirim email status transaksi.
- `utils/mailer.js`: transporter Nodemailer (Gmail, `EMAIL_USER`/`EMAIL_PASS`).
- Catatan operasi: BullMQ butuh Redis aktif dan proses server berjalan; job yang terlewat saat server mati tidak dikejar otomatis (jalankan manual via script).

### 3.8 Payment Flow (Midtrans)
1. Client kirim data checkout -> `POST /midtrans/checkout` atau `/midtrans/bulk-checkout`.
2. Backend membuat transaksi Snap -> simpan `userpurchases` status `PENDING`.
3. Frontend menampilkan Snap (`MidtransSnapScript`) -> user bayar.
4. Midtrans memanggil `POST /midtrans/webhook`:
   - validasi `signature_key` (SHA512 `order_id+status_code+gross_amount+serverKey`)
   - lookup order by `orderGroupId` / `orderId` / `id` (kompatibel single & bulk checkout)
   - `settlement` / `capture+accept` -> update `PAID`, kurangi stok, increment statistik, hapus cart, update popularitas, enqueue email status `PAID`
   - `expire` / `cancel` -> update `CANCELLED`, hapus cart, enqueue email status `CANCELLED`
   - `deny` / `failure` -> update `FAILED`, hapus cart, enqueue email status `FAILED`
   - idempotent: status/order yang sudah diproses di-skip; email job pakai `jobId` per order+status
5. Ada endpoint `/midtrans/cancel-payment` dan `/midtrans/detail-order/:orderId`.

> Detail risiko: harga diambil dari body request, stok tidak direservasi (lihat shortcomings). Email transaksi dikirim lewat queue (butuh Redis + worker aktif + kredensial Gmail).

## 4. Frontend Client (`front-end/`)

### 4.1 Stack
- Next.js 15 App Router, React 19, TypeScript
- Ant Design 5 (+ patch React 19), Tailwind 4, styled-components, twin.macro
- State: Zustand (`user.store`, `wishlist.store`, `useOverlay`, `useLoadingStore`, `isWishlist`)
- Auth: NextAuth v4 Credentials provider (`src/libs/authOptions.ts`)
- Data fetching: **Server Actions** (`app/actions/*`) untuk SSR, axios client (`myAxios`) untuk interaksi.

### 4.2 Auth Flow
- NextAuth `CredentialsProvider.authorize` memanggil backend `/auth/login`.
- Session strategy `jwt`, access token disimpan di session, refresh token **tidak** dikirim ke client.
- `jwt` callback memperbarui access token via `/auth/refresh` (mengirim cookie refresh manual) saat mendekati expiry.
- `middleware.ts` (`withAuth`) redirect halaman terproteksi ke `/unoutherized`.
- `myAxios` interceptor mengambil `getSession()` dan menempelkan `Authorization: Bearer`.

### 4.3 Routing (App Router)
```text
/                              Home (katalog + artikel + rekomendasi)
/book/[id]                     Detail buku + review
/category, /category/[slug]/[id]
/genre/[slug]/[id]
/search-books, /search-books-mobile
/cart                          Keranjang
/payment                       Pembayaran Midtrans
/result                        Hasil pembayaran
/articles, /articles/detail/[id]
/account                       Akun (desktop)
/account-mobile/{profile,transactions,wishlist,book-reviews}
/auth/{login,register,forgot-password,register/verification-code,forgot-password/change-password}
/unoutherized
```

### 4.4 Rendering
- `app/page.tsx` adalah Server Component: `Promise.all` memanggil beberapa `fetch*` (server action) lalu meneruskan data ke `components/Home` (client component).
- Rekomendasi berbasis `category_preference` user.

## 5. CMS Admin (`cms/`)

### 5.1 Stack
- React 18 + Vite 6 + TypeScript
- Ant Design 5, Tailwind 4, `react-auth-kit` (auth), `react-router-dom` v7
- Chart: `chart.js` + `react-chartjs-2`
- Editor: `react-quill`, crop: `react-easy-crop` / `react-image-crop`, `aos`

### 5.2 Auth Flow
- `react-auth-kit` `AuthProvider` dengan `authType: "cookie"`, `createRefresh` interval.
- `myAxios` membaca token dari `localStorage.getItem("accessToken")` saat dibuat.
- Refresh otomatis memanggil `/auth/refresh` (interval 10).
- `ProtectedRoute` mengecek `useIsAuthenticated()` + role (`admin`, `super_admin`).
- `useSessionManager` menampilkan modal "Are you still there?" sebelum auto logout.

### 5.3 Routing
```text
/login, /register, /register/verification-code
/                          Dashboard (chart most wished & most purchased)
/book, /book/add, /book/:id/edit, /book/:id/detail
/category, /genre, /user (index/add/edit/detail)
/article (index/add/edit/detail)
/book-reviews (index; +add/edit/detail memakai komponen Article* — copy-paste bug)
/unauthorized, *
```

## 6. Deployment

`docker-compose.yaml`:
| Service | Image/Build | Port | Catatan |
| --- | --- | --- | --- |
| backend | `back-end/Dockerfile.dev` | 3000:3000 | volume bind `./back-end:/app`, env `back-end/.env.stg` |
| frontend | `front-end/Dockerfile` (production) | 3002:3002 | env `front-end/.env.local` |
| mysql | `mysql:8` | internal 3306 | volume `mysql_data`, healthcheck |
| redis | `redis:7-alpine` | 6380:6379 | AOF `appendonly yes`, healthcheck |
| cms | **(di-comment)** | 3001 | `Dockerfile.stg` |

Dockerfile backend memakai `docker-entrypoint.sh` yang menjalankan `sequelize-cli db:migrate` (seeder masih di-comment) lalu `npm run start:prod`. Perlu dicatat `server.js` juga memanggil `sequelize.sync()` saat start, sehingga ada dua mekanisme perubahan skema. Frontend production memakai `npm run build && npm start`.

## 7. Konfigurasi Environment

Backend (`back-end/.env.example`):
```env
DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, DB_PORT
ACCESS_TOKEN, REFRESH_TOKEN
EMAIL_USER, EMAIL_PASS
CLIENT_ORIGIN
CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
MIDTRANS_SERVER_KEY, MIDTRANS_CLIENT_KEY, REDIRECT_URL_MIDTRANS
REDIS_URL
```

Frontend (`front-end/.env.example`):
```env
NEXTAUTH_URL, NEXTAUTH_SECRET
API_BASE_URL, NEXT_PUBLIC_API_BASE_URL
MIDTRANS_SERVER_KEY, MIDTRANS_CLIENT_KEY
```

CMS (`cms/.env.example`):
```env
VITE_API_URL
```
## 8. Catatan Penyesuaian (Sesi 2026-12-07)

### 8.1 Cleanup transaksi lama (`userpurchases`)
- Menambah `back-end/jobs/delete-old-transactions.js`: scheduler BullMQ (`cleanupQueue.upsertJobScheduler`) dengan cron `0 2 * * *` (harian 02:00) untuk job `delete-old-transactions`.
- Menambah handler `delete-old-transactions` di `back-end/workers/cleanup.worker.js`: hapus `userpurchases` dengan `purchaseDate < (now - 2 bulan)`.
- Filter status yang dihapus: `PAID`, `FAILED`, `EXPIRED`, `CANCELLED`, `PENDING` (PENDING ikut dihapus sesuai penyesuaian user; transaksi lama dianggap tidak relevan).
- `back-end/server.js`: load worker cleanup + jadwalkan `delete-unverified-users` dan `delete-old-transactions` saat startup (setelah DB connect).
- `back-end/app.js`: scheduling cleanup dihapus dari module-load agar tidak dobel/satu sumber eksekusi.
- `back-end/package.json`: tambah script manual `cleanup:old-transactions` untuk enqueue job sekali jalan (`npm run cleanup:old-transactions`, butuh Redis + worker/server aktif).
- Verifikasi manual: trigger script berhasil (`enqueued delete-old-transactions`), data turun 137 -> 53 row; sisa awal adalah row `PENDING` lama, lalu filter disesuaikan agar `PENDING` juga terhapus.

### 8.2 Email notifikasi status transaksi Midtrans
- Menambah `back-end/utils/mailer.js`: util Nodemailer Gmail (`EMAIL_USER`/`EMAIL_PASS`) dengan fungsi `sendEmail({to,subject,html,text})`.
- `back-end/workers/email.worker.js`: diaktifkan/dilengkapi untuk queue `email`, job `transaction-status` (kompatibel `transaction-success`), kirim email status `PAID`/`CANCELLED`/`FAILED` (ringkasan order, item, total); skip aman jika email kosong.
- `back-end/server.js`: aktifkan `require("./workers/email.worker")`.
- `back-end/controller/midtrans.controller.js` (webhook):
  - enqueue email saat status menjadi `PAID` (`settlement` / `capture` + `fraud_status=accept`), `CANCELLED` (`expire`/`cancel`), atau `FAILED` (`deny`/`failure`);
  - lookup order mencakup `orderGroupId` / `orderId` / `id`;
  - ambil email user + detail item lewat relasi Sequelize;
  - idempotent via `jobId` `transaction-status:<order_id>:<status>`;
  - enqueue setelah commit; error enqueue hanya di-log agar webhook tetap sukses.
- `back-end/models/index.js`: tambah asosiasi `User.hasMany(UserPurchases, {as:"purchases"})` dan `UserPurchases.belongsTo(User, {as:"user"})`.
- Prasyarat runtime: Redis aktif, server berjalan (worker aktif), kredensial Gmail valid.

### 8.3 Investigasi (tanpa perubahan kode) - Midtrans Snap tidak muncul di cart
- Root cause: `front-end/src/components/Layout.tsx` me-render `<MidtransSnapScript />` hanya jika prop `isAuthenticated` truthy, tetapi `front-end/src/app/layout.tsx` tidak pernah mengirim prop tersebut -> script Snap tidak pernah dimuat -> `window.snap` undefined.
- Dampak: `front-end/src/components/Cart/index.tsx` memanggil `window?.snap?.pay(token)` dengan optional chaining sehingga gagal diam-diam (tanpa error UI) meski API bulk-checkout sukses mengembalikan token.
- Rekomendasi perbaikan: ambil status auth dari `useAuth()` di Layout (bukan prop tak terisi), dan tambahkan fallback `redirect_url` saat `window.snap` belum tersedia.

### 8.4 Fitur List Transaksi di CMS (`cms/`)
- Menambah halaman CMS `cms/src/screens/transaction/index.tsx`: list transaksi dengan `AppTable`, pagination, search order number, filter status pembayaran, row selection untuk bulk delete.
- Detail transaksi ditampilkan via **Modal** (bukan halaman terpisah): order number, book title, image, **fullName / username / email user pembeli**, quantity, price, status (badge warna), order ID, order group ID, purchase date (timestamp), expiry time.
- Tombol aksi per baris (Dropdown): **Detail** (buka modal) dan **Delete** (modal konfirmasi hapus satu).
- Tombol bulk delete muncul di header saat ada row yang terpilih: **Delete {n} Selected** (modal konfirmasi hapus massal).
- Route CMS baru: `/transaction` (diakses oleh `admin` / `super_admin`), ditambahkan di `cms/src/navigation/RouteNavigation.tsx`.
- Sidebar menu: item "Transactions" (`ShopOutlined`) ditambahkan di `cms/src/components/Layouts/items.tsx`.
- Backend: `GET /transactions/:id`, `DELETE /transactions/:id`, `DELETE /transactions` (bulk, body `{ ids: [] }`) ditambahkan di `back-end/routes/transaction.js`.
- Backend controller: `getById`, `deleteOne`, `deleteBulk` ditambahkan di `back-end/controller/transaction.controller.js`; `getAll` diupdate include relasi `user` (fullName, username, email).
- Asosiasi model: `UserPurchases.belongsTo(User, { foreignKey: "userId", as: "user" })` ditambahkan di `back-end/models/index.js`.
- Type CMS: `user?: UserProperties` ditambahkan ke `TransactionProps` di `cms/src/types/transaction.type.ts`.

