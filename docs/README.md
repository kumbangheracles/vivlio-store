# Dokumentasi Vivlio Store (ViviBook)

Hasil pemindaian (scan) menyeluruh terhadap repository `vivlio-store`.

Project ini adalah aplikasi e-commerce buku fullstack yang terdiri dari **3 aplikasi terpisah** dalam satu repository:

| Aplikasi | Folder | Teknologi | Port dev | Peran |
| --- | --- | --- | --- | --- |
| REST API / Server | `back-end/` | Node.js, Express 4, Sequelize 6, MySQL, Redis, BullMQ | `3000` | Business logic, auth, pembayaran, upload, antrian |
| CMS Admin | `cms/` | React 18, Vite 6, TypeScript, Ant Design 5, Tailwind 4 | `3001` | Panel admin (kelola buku, kategori, genre, user, artikel, review) |
| Client / Frontend | `front-end/` | Next.js 15 (App Router), React 19, TypeScript, Ant Design 5, Tailwind 4 | `3002` | Toko untuk pembeli (katalog, cart, checkout, akun) |

> Nama produk di kode masih campur: **ViviBook / Vivlio Store / vivlio-store**.

## Daftar Dokumen

1. [`architecture.md`](./architecture.md) — arsitektur sistem, layer backend, auth flow, deployment, model data.
2. [`features.md`](./features.md) — daftar fitur per aplikasi dan per modul backend.
3. [`shortcomings.md`](./shortcomings.md) — kekurangan, bug, dan risiko (dengan tingkat keparahan + lokasi file).
4. [`api.md`](./api.md) — ringkasan seluruh endpoint REST API.
5. [`database.md`](./database.md) — tabel, relasi, migration, caching, dan background job.

## Ringkasan Cepat

**Kekuatan**
- Sudah terpisah rapi menjadi 3 aplikasi (API + CMS + Client) yang realistis.
- Autentikasi JWT access + refresh token, RBAC 3 role (`super_admin`, `admin`, `customer`).
- Integrasi payment gateway Midtrans (single & bulk checkout + webhook tervalidasi signature).
- Upload media ke Cloudinary, verifikasi email OTP, cache Redis, background job cleanup, Docker Compose.

**Masalah paling kritis (lihat `shortcomings.md` untuk detail)**
- **Login menerima password apa pun** untuk user yang sudah ada (bug verifikasi hash di `encrypt`).
- **Reset password tanpa token/OTP** lewat `PATCH /auth/forgot-password/:id` (account takeover).
- **Customer bisa mengubah/menghapus user lain** dan melakukan mass-assignment `roleId` (privilege escalation).
- **Harga pembayaran dipercaya dari body request**, bukan dari database (price tampering).
- Review bisa diubah/dihapus oleh user mana pun; endpoint `getOneReview` tidak bisa diakses karena `checkRole` tanpa `authMiddleware`.
- Fungsi `getAll` duplikat di `book.controller.js` (definisi kedua menimpa yang pertama).
