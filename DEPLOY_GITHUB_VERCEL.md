# Pembaruan ESLC Attendance v1.2.4 — GitHub, Supabase, dan Vercel

## 1. Sebelum mengganti source code

- Pastikan Anda membuka repository GitHub yang saat ini terhubung ke project Vercel ESLC Attendance.
- Backup tabel `students` dan `attendance` di Supabase.
- Untuk database lama yang belum memiliki kolom `student_number`, jalankan migrasi `supabase/migrations/20261209_student_number.sql` satu kali di Supabase → SQL Editor.
- Jika migrasi nomor siswa sudah berhasil dijalankan sebelumnya, jangan jalankan ulang hanya untuk memasang versi aplikasi ini.
- Jangan menjalankan `supabase/schema.sql` pada database ESLC lama dan jangan menghapus/reset tabel.

## 2. Unggah source code v1.2.4 ke GitHub

1. Unduh dan ekstrak ZIP pembaruan.
2. Buka folder `eslc-attendance-app`.
3. Unggah **isi folder tersebut** ke root repository GitHub pada branch produksi (umumnya `main`). Jangan mengunggah file ZIP sebagai satu file dan jangan membuat folder bersarang `eslc-attendance-app/eslc-attendance-app`.
4. Pastikan `package.json` berada langsung di root repository, berdampingan dengan folder `app/`, `lib/`, `public/`, dan `supabase/`.
5. Ganti file lama dengan file v1.2.4, lalu commit dengan pesan `Update ESLC Attendance v1.2.4`.
6. Jangan mengunggah `.env.local`, token, password, atau file rahasia ke GitHub.

## 3. Pastikan konfigurasi Vercel

Buka Vercel → project ESLC Attendance → Settings.

- Framework Preset: Next.js.
- Root Directory: `./` apabila `package.json` ada langsung di root repository.
- Node.js Runtime: `22.x`.
- Environment Variables lama harus tetap tersedia. Jangan menghapus atau mengganti nilai Supabase dan admin yang masih dipakai.

Variabel server yang diperlukan:

| Nama | Wajib |
|---|---|
| `SUPABASE_URL` | Ya |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya |
| `ADMIN_PASSWORD` | Ya |
| `SESSION_SECRET` | Ya |
| `WHATSAPP_BUSINESS_NUMBER` | Opsional untuk label nomor pengirim |
| `WHATSAPP_ACCESS_TOKEN` | Opsional untuk integrasi WhatsApp |
| `WHATSAPP_PHONE_NUMBER_ID` | Opsional untuk integrasi WhatsApp |
| `WHATSAPP_TEMPLATE_NAME` | Opsional untuk template pesan |
| `WHATSAPP_TEMPLATE_LANGUAGE` | Opsional, default `id` |
| `WHATSAPP_API_VERSION` | Opsional |

Paket menggunakan `exceljs`; Vercel memasangnya dari `package.json` selama build.

## 4. Deploy ulang

- Bila repository GitHub sudah terhubung ke Vercel, commit pada branch produksi biasanya memulai deployment otomatis.
- Buka Vercel → project ESLC Attendance → Deployments.
- Tunggu sampai deployment terbaru berstatus `Ready`.
- Jika tidak ada deployment otomatis, pilih deployment terbaru lalu gunakan menu `Redeploy`.
- Jika build `Error`, buka Build Logs dan periksa pesan error sebelum mencoba lagi.

## 5. Verifikasi setelah deployment

1. Buka website ESLC dan login menggunakan `ADMIN_PASSWORD`.
2. Di menu Data Siswa, pastikan panel **Impor Data Siswa dari Excel** tampil di atas formulir tambah siswa.
3. Unduh template Excel, isi satu siswa per baris, lalu unggah file `.xlsx`.
4. Pastikan ringkasan impor menampilkan jumlah data ditambahkan, duplikat, dan baris yang perlu diperbaiki.
5. Di menu Rekap Presensi, pastikan pilihan **Per Hari**, **Per Minggu**, **Per Bulan**, dan **Rentang** muncul.
6. Pilih tanggal pada kalender. Mode mingguan menggunakan rentang Senin–Minggu dari tanggal terpilih. Mode Rentang memakai dua klik kalender: tanggal pertama sebagai awal dan tanggal kedua sebagai akhir (inklusif); tanggal yang sama dua kali menghasilkan laporan satu hari.
7. Pastikan tombol unduh menghasilkan file `.xlsx` untuk periode yang dipilih; pada mode Rentang, data yang diekspor harus sama dengan tanggal awal sampai tanggal akhir yang tampil.
8. Lakukan hard refresh browser (`Ctrl + Shift + R`). Jika masih melihat tampilan lama, tutup lalu buka kembali PWA/browser dan pastikan deployment yang terbaru berstatus `Ready`.

## Catatan keamanan dan data

- Migrasi `student_number` mempertahankan UUID siswa dan `qr_token`; jangan menghapus data lama.
- Impor Excel menerima `.xlsx`, maksimal 4 MB dan 2.000 baris per unggahan.
- Nomor WhatsApp orang tua adalah data pribadi. Batasi akses file dan portal kepada petugas yang berwenang.
- Build produksi harus dikonfirmasi dari status deployment Vercel; pemeriksaan source lokal saja tidak membuktikan deployment berhasil.
