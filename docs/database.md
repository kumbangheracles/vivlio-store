# Database, Model, Cache, dan Job

Database: **MySQL 8** via Sequelize. Koneksi di `back-end/config/database.js`.
Konfigurasi CLI di `back-end/config/config.js` (development/test/production).

> ⚠️ `server.js` memanggil `sequelize.sync()` sehingga skema dapat berubah otomatis dari model. Folder `migrations/` juga ada. Sebaiknya pilih satu sumber kebenaran (migration saja).

## 1. Daftar Tabel / Model

| Tabel | Model file | PK | Kolom penting |
| --- | --- | --- | --- |
| `roles` | `role.js` | `id` (UUID string) | `name` (super_admin/admin/customer), `description` |
| `users` | `user.js` | `id` (UUID) | `fullName`, `username` (unique), `email` (unique), `password`, `roleId`, `address` (JSON), `category_preference` (JSON), `isActive`, `isVerified`, `verificationCode`, `verificationCodeCreatedAt`, `createdByAdminId` |
| `book_category` | `book_category.js` | `categoryId` (UUID) | `name` (unique), `description`, `status`, `isPopular`, `isSuggested`, `createdByAdminId` |
| `books` | `books.js` | `id` (UUID) | `title` (unique), `author`, `price` DECIMAL(10,2), `quantity`, `book_type`, `description` TEXT, `status` ENUM(PUBLISHED/UNPUBLISHED/OUT_OF_STOCK), `isRecomend`, `isPopular`, `categoryId`, `createdByAdminId` |
| `bookimages` | `bookImage.js` | `id` | `bookId`, `imageUrl`, `public_id` |
| `genre` | `genre.js` | `genreId` (UUID) | `genre_title` (unique), `description`, `status` ENUM, `createdByAdminId` |
| `book_genres` | `bookgenres.js` | — | pivot `bookId` × `genreId` |
| `bookstats` | `bookStats.js` | `id` (UUID) | `bookId`, `views`, `wishlistCount`, `cartCount`, `purchases` |
| `userwishlist` | `userWishlist.js` | `id` (UUID) | `userId`, `bookId` |
| `usercart` | `userCart.js` | `id` (UUID) | `userId`, `bookId`, `quantity`, `status` ENUM(DRAFT/CHECKED_OUT) |
| `userpurchases` | `userPurchases.js` | `id` (UUID string) | `bookId`, `userId`, `orderId`, `orderGroupId`, `order_number`, `quantity`, `priceAtPurchases`, `paymentStatus` ENUM(PENDING/PAID/FAILED/EXPIRED/CANCELLED), `midtransToken`, `purchaseDate`, `expiry_time`, `gross_amount`, `payment_type`, `transaction_status`, dll (kolom webhook Midtrans) |
| `bookreviews` | `BookReviews.js` | `id` (UUID) | `bookId`, `userId`, `rating` (1-5), `comment`, `status` ENUM(APPROVED/IS_UNDER_APPROVAL/REJECTED) |
| `articles` | `Articles.js` | `id` (UUID) | `title` (unique), `description` TEXT, `status` ENUM(PUBLISHED/UNPUBLISHED), `isPopular`, `createdByAdminId` |
| `articleimages` | `ArticleImages.js` | `id` | `articleId`, `imageUrl`, `public_id` |
| `categoryimages` | `categoryImage.js` | `id` | `categoryId`, `imageUrl`, `public_id` |
| `userimages` | `UserImage.js` | `id` | `userId`, `imageUrl`, `public_id` |

> Nama tabel aktual mengikuti `tableName` di model (mis. `userimages`, `articleimages`) sementara sebagian migration memakai nama berbeda. Periksa `back-end/migrations/` bila terjadi ketidakcocokan.

## 2. Relasi Utama (`models/index.js`)

```text
Role 1 --- N User
User 1 --- N Book            (createdByAdminId)
User 1 --- 1 UserImage       (profileImage)
User 1 --- N Genre           (createdByAdminId)
User 1 --- N BookCategory    (createdByAdminId)

BookCategory 1 --- N Book    (categoryId)
BookCategory 1 --- 1 CategoryImage
Book 1 --- N BookImage
Book 1 --- 1 BookStats
Book N --- N Genre           (through book_genres)

User N --- N Book            (through userwishlist)
User N --- N Book            (through usercart)     + kolom quantity
User N --- N Book            (through userpurchases) + status pembayaran
User 1 --- N UserCart / UserWishlist / UserPurchases (belongsTo/hasMany)

Book 1 --- N BookReview
User 1 --- N BookReview

Articles 1 --- 1 ArticleImages
```

## 3. Migration

Daftar migration (`back-end/migrations/`), berurutan:
```text
20250322000000-create-role
20250323212844-create-book-category
20250324152026-create-books
20250329143044-create-user
20250725071756-create-genre-table
20250725071853-create-book-genres-table
20250804005700-update-description-to-text
20250823054249-create-book-stats
20250824145421-drop-book-stats
20250824145517-create-book-stats-new
20250824145852-create-user-wishlist
20250824150253-create-user-cart
20250824152038-create-user-purchases
20251004042533-add-quantity-book
20251110025727-articles
20260119092810-add-address-user
20260120012003-change-address-to-json
20260120114708-create-bookreviews
20260127052554-add-status-bookreviews
20260209075127-add_is-redomend-field-to-books
20260214130546-add-orderId_midtranstoken_paymentstatus-to-userpurchases
20260215030807-add-orderGroupId-to-userPurchases
20260219044044-add-midtrans-fields-to-userPurchases
20260219085908-add_numbers_order_to_userpurchase
20260221144749-add-category_prefrence-to-user
20260224074136-add-isSuggest-category
```

Seeders (`back-end/seeders/`):
- `20220602010200-role_and_user` — role + super admin/admin/customer.
- `20250319214243-book-category`, `20250324191511-demo-books`, `20250805145722-demo-genre`.
- `seedArticle.js`, `seedBooks.js`, `seedCategory.js`, `seedGenres.js`.

## 4. Caching (Redis)

| Key | TTL | Invalidasi | Lokasi |
| --- | --- | --- | --- |
| `books:getAll:<sorted query JSON>` | 300s | TTL | `book.controller.js` `getAll` |
| `books:getAll:<query>:user:<id>` | 300s | `clearWishlistCache` (pola `books:getAll:*:user:<id>`) | versi `getAll` yang tertimpa |
| `wishlist:user:<id>:<query JSON>` | 300s | `clearWishlistCache` | `wishlist.controller.js` |

Catatan: `redisClient` connect saat modul di-load; jika `REDIS_URL` tidak diset akan error (di-catch `console.error`) dan operasi cache dapat melempar error ke controller (sebagian tidak fail-open).

## 5. Background Job / Queue

| Komponen | File | Status |
| --- | --- | --- |
| Cleanup user belum verifikasi (cron) | `jobs/delete-unverified-users.js` | Aktif (dijadwalkan di `app.js`) |
| Cleanup unverified (job lama) | `jobs/cleanUpUnverifiedUsers.js` | Tidak dipakai (di-comment di `server.js`) |
| BullMQ connection | `queues/connection.queue.js` | — |
| BullMQ cleanup queue | `queues/cleanup.queue.js` | Dipakai worker |
| BullMQ email queue | `queues/email.queue.js` | Tidak aktif |
| Cleanup worker | `workers/cleanup.worker.js` | Aktif (di-load `server.js`) |
| Email worker | `workers/email.worker.js` | Tidak aktif (di-comment) |

> Email verifikasi saat ini dikirim **sinkron** lewat `service/email.service.js` (Nodemailer/Gmail), bukan lewat queue.

## 6. Statistik Buku
- `BookStats` diperbarui saat wishlist (`updateBookPopularity`) dan saat webhook pembayaran sukses (`increment("purchases")`).
- `views` dan `cartCount` tersedia di model, tetapi penambahan `views`/`cartCount` tidak terlihat dipanggil di controller utama (perlu verifikasi lanjutan bila fitur ini diharapkan aktif).
