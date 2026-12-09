## Catatan update ESLC Attendance v1.2.1

Sebelum deploy versi ini ke Vercel, jalankan SQL migrasi `supabase/migrations/20261209_student_number.sql` pada Supabase SQL Editor. Migrasi menambahkan nomor siswa permanen (siswa lama mengikuti urutan nama daftar sebelumnya) dan menjaga UUID, QR token, serta riwayat presensi lama. Jangan reset atau menghapus tabel database. Setelah migrasi berhasil, push seluruh isi folder proyek ke GitHub dan deploy ulang di Vercel.

Versi ini juga memerlukan dependency `exceljs`, yang akan dipasang otomatis oleh `npm install` saat build.

---

# Panduan singkat GitHub → Vercel untuk ESLC

## A. Unggah ke GitHub

1. Ekstrak ZIP.
2. Buka folder `eslc-attendance` dan unggah **isi di dalamnya** ke root repository GitHub. Jangan unggah ZIP sebagai file tunggal.
3. Pastikan `package.json` terlihat langsung di halaman utama repository. Struktur root minimal berisi `app/`, `lib/`, `public/`, `supabase/`, `package.json`, dan `next.config.ts`. Versi pembaruan ini adalah ESLC Attendance 1.2.1. Nomor bisnis/pengirim yang ditampilkan: `081280788600`; nomor orang tua Marcel: `083848444763`.
4. Jangan unggah `.env.local` atau nilai API key/password. `.gitignore` sudah mengecualikan `.env.local`.

## B. Siapkan database Supabase

1. Buat project Supabase bila belum memilikinya.
2. **Database baru:** buka SQL Editor, jalankan seluruh isi `supabase/schema.sql` satu kali. Ini membuat tabel siswa/presensi dan memasukkan data uji Marcel.
3. **Database dari ESLC versi sebelumnya:** jangan jalankan reset database. Jalankan hanya `supabase/migrations/20261209_student_number.sql` satu kali untuk menambahkan `student_number` dan mempertahankan seluruh UUID, QR token, serta riwayat presensi lama.
3. Ambil Project URL dan Supabase Secret key (`sb_secret_...`) dari pengaturan API Keys. Simpan key ini sebagai rahasia server. Project lama yang belum memakai key baru dapat memakai `service_role` lama.

## C. Hubungkan GitHub ke Vercel

Pastikan migrasi database sudah selesai terlebih dahulu jika Anda memakai database lama. Versi 1.2.1 juga memakai `exceljs`; dependency ini dipasang otomatis ketika Vercel menjalankan instalasi paket dari `package.json`.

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
| `WHATSAPP_BUSINESS_NUMBER` | Nomor pengirim untuk ditampilkan pada portal, `081280788600` | Opsional |
| `WHATSAPP_ACCESS_TOKEN` | Token Cloud API dari Meta | Opsional |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone Number ID ESLC dari Meta | Opsional |
| `WHATSAPP_TEMPLATE_NAME` | Nama template pesan yang sudah disetujui | Opsional |
| `WHATSAPP_TEMPLATE_LANGUAGE` | Kode bahasa template, default `id` | Opsional |
| `WHATSAPP_API_VERSION` | Versi Graph API yang digunakan akun Meta | Opsional |

Catatan: `WHATSAPP_BUSINESS_NUMBER` hanya mengatur nomor pengirim yang ditampilkan di portal. Pengiriman API sebenarnya memakai `WHATSAPP_PHONE_NUMBER_ID`; pastikan Phone Number ID tersebut milik nomor bisnis ESLC `081280788600`. Nomor orang tua Marcel yang dituju adalah `083848444763`.

6. Klik Deploy. Setelah mengubah environment variables, lakukan redeploy agar deployment memuat nilai terbaru.

### Update nomor orang tua Marcel pada database yang sudah ada

Jika tabel sudah dibuat dari versi sebelumnya, buka Supabase → SQL Editor dan jalankan isi `supabase/update_marcel_parent_phone.sql` satu kali. Script ini mengubah nomor orang tua Marcel menjadi `083848444763` (nilai database: `6283848444763`). Untuk data uji pada instalasi baru, `supabase/schema.sql` sekarang sudah memakai nomor yang baru.

Di Vercel, tambahkan/perbarui `WHATSAPP_BUSINESS_NUMBER=081280788600` lalu redeploy. Jika nomor pengirim Cloud API juga berubah, daftarkan nomor tersebut di Meta dan gunakan Phone Number ID miliknya; jangan memakai Phone Number ID nomor lama.

## D. Tes setelah deploy

1. Buka URL HTTPS Vercel dan login menggunakan `ADMIN_PASSWORD`.
2. Buka menu Data Siswa, pastikan siswa Marcel tampil dan QR miliknya bisa dibuka.
3. Untuk mengubah data, tekan ikon pensil pada baris siswa. Perubahan data tidak merotasi QR sehingga QR yang sudah dicetak tetap berlaku.
4. Buka menu Scan Presensi di HP melalui Chrome Android atau Safari iPhone (bukan browser dalam aplikasi). Tekan Mulai Scan Kamera dan pilih Izinkan saat diminta.
5. Scanner akan mencoba memilih kamera belakang; jika ID kamera tak dapat dipakai, scanner fallback ke `facingMode: environment`. Kotak scan dibuat dinamis sesuai dimensi video.
6. Pastikan tanggal/jam presensi tercatat dan rekap dapat diekspor. Scan ulang pada hari yang sama semestinya ditolak sebagai duplikat.
7. Tombol Instal App di header menyediakan prompt instalasi di browser yang mendukung. Di iPhone gunakan Safari → Share → Add to Home Screen.
8. WhatsApp baru akan benar-benar terkirim setelah kredensial Cloud API, Phone Number ID, serta template yang disetujui sudah dikonfigurasi.

### Jika kamera HP tidak terbuka

- Pastikan URL dimulai `https://` dan halaman dibuka langsung di Chrome/Safari.
- Buka Site settings / pengaturan situs pada browser, ubah Camera menjadi Allow, kemudian muat ulang.
- Tutup aplikasi lain yang sedang memakai kamera.
- Periksa apakah browser mendapat izin kamera dari pengaturan sistem HP.
- Instalasi PWA tidak menghilangkan kebutuhan izin kamera; izin kamera tetap diberikan oleh browser/perangkat.

## Catatan privasi dan keamanan

- Simpan key Supabase, token Meta, `ADMIN_PASSWORD`, dan `SESSION_SECRET` hanya di Vercel Environment Variables atau `.env.local` lokal.
- Jangan beri awalan `NEXT_PUBLIC_` pada secret. Jangan kirim secret melalui chat atau menaruhnya di repository.
- Batasi akses portal admin. QR siswa bersifat pribadi; jangan bagikan ke publik. Dapatkan izin orang tua/wali sebelum menyimpan nomor dan mengirim notifikasi.
- Aplikasi awal memakai satu password admin bersama; belum ada akun admin individual atau pembagian hak akses.
