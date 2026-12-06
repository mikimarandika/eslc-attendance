# Panduan singkat GitHub → Vercel untuk ESLC

## A. Unggah ke GitHub

1. Ekstrak ZIP.
2. Buka folder `eslc-attendance` dan unggah **isi di dalamnya** ke root repository GitHub. Jangan unggah ZIP sebagai file tunggal.
3. Pastikan `package.json` terlihat langsung di halaman utama repository. Struktur root minimal berisi `app/`, `lib/`, `public/`, `supabase/`, `package.json`, dan `next.config.ts`.
4. Jangan unggah `.env.local` atau nilai API key/password. `.gitignore` sudah mengecualikan `.env.local`.

## B. Siapkan database Supabase

1. Buat project Supabase.
2. Buka SQL Editor, jalankan seluruh isi `supabase/schema.sql` satu kali. Ini membuat tabel siswa/presensi dan memasukkan data uji Marcel.
3. Ambil Project URL dan Supabase Secret key (`sb_secret_...`) dari pengaturan API Keys. Simpan key ini sebagai rahasia server. Project lama yang belum memakai key baru dapat memakai `service_role` lama.

## C. Hubungkan GitHub ke Vercel

1. Buka Vercel Dashboard → Add New → Project.
2. Import repository GitHub ESLC.
3. Framework Preset: Next.js. Root Directory: `./` bila file `package.json` ada langsung di root repository.
4. Pilih Node.js `22.x` pada pengaturan Build and Deployment.
5. Tambahkan Environment Variables berikut untuk Production:

| Name | Value | Wajib? |
|---|---|---|
| `SUPABASE_URL` | Project URL dari Supabase | Ya |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Secret key (`sb_secret_...`) atau key lama `service_role` | Ya |
| `ADMIN_PASSWORD` | Password admin kuat buatan ESLC | Ya |
| `SESSION_SECRET` | String acak rahasia minimal 32 karakter | Ya |
| `WHATSAPP_ACCESS_TOKEN` | Token Cloud API dari Meta | Opsional |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone Number ID ESLC dari Meta | Opsional |
| `WHATSAPP_TEMPLATE_NAME` | Nama template pesan yang sudah disetujui | Opsional |
| `WHATSAPP_TEMPLATE_LANGUAGE` | Kode bahasa template, default `id` | Opsional |
| `WHATSAPP_API_VERSION` | Versi Graph API yang digunakan akun Meta | Opsional |

Catatan: `WHATSAPP_BUSINESS_NUMBER` tidak dibaca oleh kode aplikasi. Nomor pengirim ESLC harus terdaftar pada WhatsApp Business Platform dan diwakili oleh `WHATSAPP_PHONE_NUMBER_ID`.

6. Klik Deploy. Setelah mengubah environment variables, lakukan redeploy agar deployment memuat nilai terbaru.

## D. Tes setelah deploy

1. Buka URL HTTPS Vercel dan login menggunakan `ADMIN_PASSWORD`.
2. Buka menu Data Siswa, pastikan siswa Marcel tampil dan QR miliknya bisa dibuka.
3. Izinkan kamera pada browser HP, lalu scan QR Marcel dari perangkat lain atau cetak QR-nya.
4. Pastikan tanggal/jam presensi tercatat dan rekap dapat diekspor. Scan ulang pada hari yang sama semestinya ditolak sebagai duplikat.
5. WhatsApp baru akan benar-benar terkirim setelah kredensial Cloud API, Phone Number ID, serta template yang disetujui sudah dikonfigurasi.

## Catatan privasi dan keamanan

- Simpan key Supabase, token Meta, `ADMIN_PASSWORD`, dan `SESSION_SECRET` hanya di Vercel Environment Variables atau `.env.local` lokal.
- Jangan beri awalan `NEXT_PUBLIC_` pada secret. Jangan kirim secret melalui chat atau menaruhnya di repository.
- Batasi akses portal admin. QR siswa bersifat pribadi; jangan bagikan ke publik. Dapatkan izin orang tua/wali sebelum menyimpan nomor dan mengirim notifikasi.
- Aplikasi awal memakai satu password admin bersama; belum ada akun admin individual atau pembagian hak akses.
