# Ringkasan REST API

Base URL dev: `http://localhost:3000`
Auth: header `Authorization: Bearer <accessToken>` kecuali ditandai publik.
Refresh token: cookie `jwt` (httpOnly).

Legenda: 🔓 publik · 🔑 butuh login · 👑 `admin`/`super_admin` · 🦸 `super_admin` · ⚠️ celah keamanan (lihat `shortcomings.md`).

## Auth — `/auth`
| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| POST | `/register` | 🔓 | Registrasi + kirim OTP email |
| POST | `/verify-email` | 🔓 | Verifikasi OTP; tipe `forgotPassword` mengembalikan `resetToken` (15 menit) |
| POST | `/resend-code-verification` | 🔓 | Kirim ulang OTP |
| POST | `/login` | 🔓 | Login → access + refresh token |
| GET | `/me` | 🔑 | Profil user login |
| GET | `/refresh` | 🔑+cookie | Rotasi access token |
| POST | `/logout` | 🔓 | Hapus cookie refresh |
| PATCH | `/forgot-password` | 🔓 token | Ganti password; wajib `{ token, password, confirmPassword }` dari hasil verifikasi OTP |

## Buku — `/books`
| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/common-all` | 🔓 | List publik (filter, sort, pagination) |
| GET | `/` | 🔑 | List untuk client (flag wishlist/cart) |
| GET | `/client` | 🔑 | List untuk client (sort/filter lanjutan) |
| GET | `/admin` | 👑 | List CMS |
| GET | `/admin-dashboard` | 👑 | List dashboard (most wishes/purchased) |
| GET | `/:id` | 🔑 | Detail buku + review approved |
| POST | `/` | 👑 | Buat buku (multipart `images`) |
| PATCH | `/:id` | 👑 | Update buku + gambar |
| DELETE | `/:id` | 👑 | Hapus buku + gambar Cloudinary |

## Kategori — `/book-category`
| Method | Path | Akses |
| --- | --- | --- |
| GET | `/public` | 🔓 |
| GET | `/get-all` | 👑 |
| GET | `/` | 👑 |
| GET | `/:categoryId` | 🔓 |
| POST | `/` | 👑 |
| PATCH | `/:categoryId` | 👑 |
| DELETE | `/:categoryId` | 👑 (⚠️ gagal hapus jika tanpa gambar) |

## Genre — `/genres`
| Method | Path | Akses |
| --- | --- | --- |
| GET | `/` | 👑 |
| GET | `/get-all` | 👑 |
| GET | `/public` | 🔓 |
| GET | `/:genreId` | 🔓 |
| POST | `/` | 👑 |
| PATCH | `/:genreId` | 👑 |
| DELETE | `/:genreId` | 👑 |

## Review — `/book-reviews`
| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/` | 🔑 | Semua review (filter status/user) |
| GET | `/:id` | ⚠️ | Role check tanpa auth → selalu 403 |
| POST | `/:bookId` | 🔑 | Maks 3 review/user/buku |
| PATCH | `/:id` | 🔑 ⚠️ | Tanpa cek pemilik |
| DELETE | `/:id` | 🔑 ⚠️ | Tanpa cek pemilik |

## Cart — `/cart`
| Method | Path | Akses |
| --- | --- | --- |
| GET | `/` | 🔑 |
| GET | `/:id` | 🔑 |
| POST | `/` | 🔑 |
| PATCH | `/:id` | 🔑 (`type: add|remove`) |
| DELETE | `/bulk-remove` | 🔑 |
| DELETE | `/:bookId` | 🔑 |

## Wishlist — `/userWishlist`
| Method | Path | Akses |
| --- | --- | --- |
| GET | `/` | 🔑 |
| GET | `/:id` | 🔑 |
| POST | `/` | 🔑 |
| DELETE | `/:bookId` | 🔑 |

## User — `/users`
| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/public` | 👑 | List user publik (pagination) |
| GET | `/` | 👑 | List + filter role/aktif |
| GET | `/:id` | 👑/🔑 | Detail user |
| POST | `/` | 👑 | Buat user + foto |
| PATCH | `/:id` | ⚠️ | Mass assignment + IDOR (A3) |
| PATCH | `/cms/:id` | ⚠️ | Customer diizinkan (A3) |
| DELETE | `/:id` | ⚠️ | Customer bisa hapus user lain (A3) |

## Role — `/roles`
| Method | Path | Akses |
| --- | --- | --- |
| GET | `/` | 🔓 |
| GET | `/:id` | 🔓 |
| POST | `/` | 🦸 |
| PATCH | `/:id` | 🦸 |
| DELETE | `/:id` | 🦸 |

## Media — `/media`
| Method | Path | Akses |
| --- | --- | --- |
| POST | `/upload-single` | 🔑 (admin/customer/super) |
| POST | `/upload-multiple` | 🔑 |
| DELETE | `/remove` | 🔑 ⚠️ hapus file apa pun |

## Artikel — `/articles`
| Method | Path | Akses |
| --- | --- | --- |
| GET | `/` | 🔓 |
| GET | `/:id` | 🔓 |
| POST | `/` | 👑 |
| PATCH | `/:id` | 👑 |
| DELETE | `/:id` | 👑 |

## Transaksi — `/transactions`
| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/` | 🔑 | Riwayat pembelian (filter status/tanggal/judul), include `user` (fullName, username, email) |
| GET | `/:id` | 🔑 | Detail satu transaksi, include `book` + `user` |
| DELETE | `/:id` | 👑 | Hapus satu transaksi |
| DELETE | `/` | 👑 | Hapus massal (body: `{ ids: ["...", "..."] }`) |
| GET | `/admin/income` | 👑 | Laporan pendapatan (`type=weekly|monthly`) |

## Midtrans — `/midtrans`
| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| POST | `/checkout` | 🔑 | Single checkout |
| POST | `/bulk-checkout` | 🔑 | Bulk checkout dari cart |
| POST | `/webhook` | 🔓 (signature) | Callback status pembayaran |
| POST | `/cancel-payment` | 🔑 | Batalkan pembayaran |
| GET | `/detail-order/:orderId` | 🔑 | Status transaksi Midtrans |

## Root
| Method | Path | Akses |
| --- | --- | --- |
| GET | `/` | 🔓 (health sederhana) |

## Swagger
- Konfigurasi: `back-end/docs/swagger.js`.
- UI **dinonaktifkan** di `app.js` (`// app.use("/api-docs", ...)`). Untuk mengaktifkan, uncomment baris tersebut dan jalankan ulang server.
