# Daftar Fitur

## 1. Client / Toko (`front-end/`)

### Autentikasi & Akun
- Register dengan validasi password kuat, lalu verifikasi email via kode OTP.
- Resend kode verifikasi (dengan jeda 2 menit).
- Login via NextAuth (username **atau** email).
- Lupa password: kirim OTP ke email → verifikasi → ganti password.
- Logout (menghapus cookie refresh di backend).
- Halaman akun desktop dan versi mobile (`/account`, `/account-mobile`).
- Edit profil, upload/ubah foto profil (cropper), kelola alamat.
- Riwayat transaksi/order.
- Daftar wishlist dan daftar review milik user.

### Katalog Buku
- Halaman home: banner, kategori, buku populer, buku terbaru, artikel/blog, rekomendasi berdasarkan preferensi kategori user.
- Daftar & detail buku (gambar, penulis, harga, stok, genre, rating, review).
- Filter & sort: kategori, genre, harga (min/max), ketersediaan stok, terbaru, terpopuler, rekomendasi.
- Pencarian buku (desktop & mobile) berdasarkan judul/penulis/deskripsi, dengan riwayat pencarian.
- Halaman kategori dan genre dengan slug.
- Artikel/blog (daftar + detail).
- Review & rating buku (submit via `/api/reviews`).

### Transaksi
- Wishlist (tambah/hapus/toggle).
- Cart: tambah, ubah quantity, hapus satuan, hapus massal.
- Checkout single item (`/midtrans/checkout`) dan bulk (`/midtrans/bulk-checkout`).
- Pembayaran Midtrans Snap (script di `MidtransSnapScript`).
- Halaman hasil pembayaran (`/result`).
- Halaman detail transaksi & pembatalan pembayaran.
- Badge/flag `isWishlisted` dan `isInCart` pada daftar buku.

### UX
- Responsif desktop/mobile (deteksi `useDeviceType`).
- Global loading bar, overlay, custom states (Zustand).
- Animasi AOS & fade-up on scroll.
- Ant Design + Tailwind + styled-components.

## 2. CMS Admin (`cms/`)

### Autentikasi
- Login admin (role `admin` / `super_admin`).
- Register + verifikasi OTP.
- Session timeout dengan modal peringatan dan opsi refresh sesi.
- Route protection berdasarkan role.

### Dashboard
- Grafik (bar chart) buku paling banyak di-wishlist.
- Grafik buku paling banyak dibeli.
- Tabel ringkas buku.

### Manajemen Buku
- List dengan pagination, search judul, filter kategori/status/popular/rekomendasi, sort harga & tanggal.
- Tambah/edit buku: judul, penulis, harga, tipe, status, deskripsi (rich text / Quill), banyak gambar + cropper, genre (multi-select), quantity/stok, `isPopular`, `isRecomend`.
- Detail buku.
- Hapus buku (termasuk hapus gambar di Cloudinary).
- Upload gambar via endpoint media.

### Manajemen Kategori
- CRUD kategori dengan gambar, `isPopular`, `isSuggested` (maksimal 6 suggested), status.
- List + pagination + search + sort.

### Manajemen Genre
- CRUD genre.
- Ambil semua genre untuk form buku.

### Manajemen User
- List user dengan pagination, search username, filter role (`roleName`), filter aktif.
- Tambah user (oleh admin), edit, detail.
- Upload foto profil.
- User "herkalsuperadmin" dilindungi dari penonaktifan.

### Manajemen Artikel/Blog
- CRUD artikel (judul, konten, status publish/draft, gambar).
- List + pagination + filter status + sort tanggal.

### Manajemen Transaksi
- List transaksi dengan pagination, search order number, filter status pembayaran (Pending/Paid/Canceled).
- Detail transaksi via modal: order number, book title, **fullName, username, email user pembeli**, quantity, price, status (badge warna), order ID, order group ID, purchase date (timestamp), expiry time.
- Hapus satu transaksi (modal konfirmasi).
- Hapus massal (bulk delete) melalui row selection di tabel + modal konfirmasi.
- Route CMS: `/transaction` (diakses oleh `admin` / `super_admin`).
- Sidebar menu: item "Transactions" ditambahkan.

### Manajemen Review
- List review dengan filter status & user, sort.
- (Endpoint update/delete review tersedia di backend.)

## 3. Backend / REST API (`back-end/`)

### Modul Auth (`/auth`)
- `POST /register` — registrasi + kirim OTP.
- `POST /verify-email` — verifikasi OTP (register/forgot-password).
- `POST /resend-code-verification` — kirim ulang OTP.
- `POST /login` — login, return access + refresh token.
- `GET /me` — profil user login.
- `GET /refresh` — rotasi access token dari cookie refresh.
- `POST /logout` — hapus cookie.
- `PATCH /forgot-password/:id` — ganti password (⚠️ tanpa verifikasi).

### Modul Buku (`/books`)
- `GET /common-all` (publik), `GET /` (client auth), `GET /client` (auth), `GET /admin` (admin), `GET /admin-dashboard` (admin).
- `GET /:id` — detail buku.
- `POST /` — buat buku + upload gambar (admin).
- `PATCH /:id` — update buku + manajemen gambar (admin).
- `DELETE /:id` — hapus buku + gambar Cloudinary (admin).
- Reward caching Redis untuk list publik.

### Modul Kategori Buku (`/book-category`)
- `GET /public`, `GET /get-all`, `GET /` (admin), `GET /:categoryId`.
- `POST /`, `PATCH /:categoryId` (validasi max 6 suggested), `DELETE /:categoryId`.

### Modul Genre (`/genres`)
- `GET /` (admin), `GET /get-all` (admin), `GET /public`, `GET /:genreId`.
- `POST /`, `PATCH /:genreId`, `DELETE /:genreId`.

### Modul Review (`/book-reviews`)
- `GET /` — semua review (auth).
- `GET /:id` — detail review (⚠️ role check tanpa auth).
- `POST /:bookId` — buat review (maks 3 per user per buku).
- `PATCH /:id`, `DELETE /:id` — update/hapus (⚠️ tanpa cek pemilik).

### Modul Cart (`/cart`)
- `GET /`, `GET /:id`, `POST /`, `PATCH /:id` (add/remove qty), `DELETE /bulk-remove`, `DELETE /:bookId`.

### Modul Wishlist (`/userWishlist`)
- `GET /`, `GET /:id`, `POST /`, `DELETE /:bookId`.
- Invalidate cache Redis per user.

### Modul User (`/users`) — semua inline di route
- `GET /public`, `GET /` (admin), `GET /:id`.
- `POST /` (admin) — buat user + foto.
- `PATCH /:id`, `PATCH /cms/:id`, `DELETE /:id`.
- Proteksi akun `herkalsuperadmin`, validasi panjang nama/username.

### Modul Role (`/roles`)
- `GET /`, `GET /:id` (publik).
- `POST /`, `PATCH /:id`, `DELETE /:id` (super_admin).

### Modul Media (`/media`)
- `POST /upload-single`, `POST /upload-multiple`, `DELETE /remove` (Cloudinary).

### Modul Artikel (`/articles`)
- `GET /`, `GET /:id` (publik).
- `POST /`, `PATCH /:id`, `DELETE /:id` (admin/super_admin).

### Modul Transaksi (`/transactions`)
- `GET /` — riwayat pembelian user (filter status/tanggal/judul).
- `GET /admin/income` — laporan pendapatan (weekly/monthly).

### Modul Midtrans (`/midtrans`)
- `POST /checkout` — transaksi single.
- `POST /bulk-checkout` — transaksi banyak buku sekaligus.
- `POST /webhook` — callback status pembayaran (validasi signature).
- `POST /cancel-payment` — batalkan pembayaran.
- `GET /detail-order/:orderId` — cek status ke Midtrans.

### Fitur Pendukung
- Verifikasi email via SMTP Gmail (Nodemailer) (OTP register/forgot-password).
- Email notifikasi status transaksi Midtrans (PAID / CANCELLED / FAILED) via BullMQ + worker (`transaction-status`).
- Cleanup user belum terverifikasi (BullMQ scheduler/worker).
- Cleanup otomatis transaksi lama (>2 bulan) via BullMQ scheduler/worker + script manual `npm run cleanup:old-transactions`.
- Cache Redis untuk buku & wishlist.
- Swagger JSDoc (UI dinonaktifkan di `app.js`).
- Health/root endpoint `GET /`.
- Rate-limit? **tidak ada**.
