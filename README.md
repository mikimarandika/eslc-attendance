# ESLC — English as Second Language Course Attendance

Aplikasi presensi siswa berbasis QR Code untuk ESLC. Aplikasi ini menggunakan Next.js, Supabase PostgreSQL, pemindaian kamera browser, ekspor CSV yang dapat dibuka di Excel, dan integrasi opsional WhatsApp Business Cloud API.

## Fitur

- Login portal administrator dengan cookie HTTP-only.
- Tambah siswa, nomor WhatsApp orang tua, dan QR unik per siswa.
- Tampilkan, unduh, cetak, dan buat ulang QR siswa.
- Scan QR dengan kamera belakang HP/tablet atau webcam.
- Tanggal dan jam presensi dibuat oleh server dengan zona `Asia/Jakarta`.
- Satu presensi per siswa per tanggal; scan ulang ditolak sebagai duplikat.
- Rekap presensi berdasarkan tanggal dan ekspor CSV berformat UTF-8 (dapat dibuka di Excel).
- Notifikasi template WhatsApp sesudah presensi, bila Cloud API sudah dikonfigurasi.
- Data uji Marcel dengan nomor orang tua `081280788600` (disimpan sebagai `6281280788600`).

## 1. Persiapan

- Node.js 20.9 atau lebih baru.
- Akun Supabase dan satu project PostgreSQL.
- Akun Vercel (opsional untuk hosting) atau server Node.js.
- WhatsApp Business Platform Cloud API (opsional, hanya diperlukan untuk mengirim notifikasi otomatis).

## 2. Siapkan database Supabase

1. Buat project baru di Supabase.
2. Buka **SQL Editor** pada dashboard Supabase.
3. Salin seluruh isi `supabase/schema.sql`, lalu jalankan.
4. Buka **Project Settings → API Keys** atau menu Connect, lalu salin Project URL dan Supabase **Secret key** (`sb_secret_...`). Jika project Anda masih memakai key lama, `service_role` juga dapat digunakan.
5. Aplikasi membaca key tersebut dari variabel server bernama `SUPABASE_SERVICE_ROLE_KEY`. Nama variabel dipertahankan agar sesuai dengan kode; nilainya boleh berupa Supabase Secret key terbaru. Jangan pernah memasukkannya ke kode browser, GitHub, atau variabel yang diawali `NEXT_PUBLIC_`.

SQL tersebut membuat tabel `students` dan `attendance`, mengaktifkan RLS tanpa memberi akses publik, dan menambahkan siswa uji Marcel. Jangan jalankan seed berulang kali bila ingin menghindari banyak data uji; perintah seed memeriksa nama Marcel dan kelas Trial Class.

## 3. Jalankan di komputer

Di folder proyek ini:

```bash
npm install
```

Salin `.env.example` menjadi `.env.local`, lalu isi sekurangnya:

```env
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_GANTI_DENGAN_SECRET_KEY_SUPABASE
ADMIN_PASSWORD=GANTI_DENGAN_PASSWORD_ADMIN_YANG_KUAT
SESSION_SECRET=GANTI_DENGAN_SECRET_ACAK_MINIMAL_32_KARAKTER
```

Buat nilai `SESSION_SECRET` acak panjang (minimal 32 karakter). Jangan gunakan contoh placeholder di atas sebagai password sungguhan.

Kemudian jalankan:

```bash
npm run dev
```

Buka `http://localhost:3000`. Masuk dengan nilai `ADMIN_PASSWORD` yang sudah Anda isi. Di menu **Data Siswa**, pilih QR pada baris Marcel untuk menampilkan QR percobaannya.

## 4. Aktifkan notifikasi WhatsApp otomatis (opsional)

Aplikasi menggunakan endpoint WhatsApp Business Cloud API dengan `Phone Number ID`, access token, dan template pesan yang disetujui. Nomor telepon pengirim `085863517173` saja tidak cukup untuk autentikasi API. Nomor tersebut harus benar-benar terdaftar pada akun WhatsApp Business Platform yang Anda kelola.

Isi environment berikut di `.env.local` setelah konfigurasi Meta selesai:

```env
WHATSAPP_BUSINESS_NUMBER=085863517173
WHATSAPP_ACCESS_TOKEN=YOUR_META_ACCESS_TOKEN
WHATSAPP_PHONE_NUMBER_ID=YOUR_PHONE_NUMBER_ID
WHATSAPP_API_VERSION=v27.0
WHATSAPP_TEMPLATE_NAME=eslc_attendance_notice
WHATSAPP_TEMPLATE_LANGUAGE=id
```

Buat template pesan di WhatsApp Manager dengan nama `eslc_attendance_notice`, bahasa yang cocok dengan kode template yang Anda pilih, dan isi body dengan tiga parameter berurutan:

```text
Halo Bapak/Ibu, kami informasikan bahwa {{1}} telah hadir di ESLC pada {{2}} pukul {{3}} WIB. Terima kasih.
```

Pastikan template sudah disetujui, nomor pengirim sudah aktif pada Cloud API, access token memiliki izin pengiriman pesan yang diperlukan, dan orang tua telah memberikan persetujuan untuk menerima notifikasi. Cocokkan `WHATSAPP_TEMPLATE_LANGUAGE` dengan kode bahasa yang ditampilkan pada template di Meta. Setelah mengubah environment, restart aplikasi atau redeploy.

Ketika konfigurasi belum lengkap, presensi tetap tersimpan dan status WhatsApp ditandai **Belum terhubung**. Jika API menolak pengiriman, kehadiran tetap tersimpan dan status pesan menjadi **Gagal** beserta ringkasan error.

## 5. Deploy ke Vercel

1. Buat repository GitHub baru. Unggah **isi folder proyek ini** ke root repository (agar `package.json`, `app/`, `lib/`, `public/`, dan `supabase/` berada langsung di root).
2. Pastikan `.env.local` tidak ikut diunggah; `.gitignore` proyek sudah mengecualikan file ini.
3. Di Vercel, pilih **Add New → Project**, import repository GitHub, dan biarkan Framework Preset terdeteksi sebagai **Next.js**. Root Directory gunakan `./` jika isi proyek berada di root repository.
4. Pilih Node.js `22.x` pada Project Settings → Build and Deployment jika pengaturan runtime perlu dipilih.
5. Tambahkan environment variables yang wajib dan opsional WhatsApp pada Project Settings → Environment Variables. Pilih environment Production; tambahkan Preview/Development hanya bila memang akan digunakan.
6. Tekan Deploy. Setelah berhasil, buka URL HTTPS Vercel. Kamera scanner memerlukan secure context (HTTPS; localhost untuk pengembangan).
7. Setiap push baru ke branch produksi yang terhubung akan memicu deployment otomatis.
8. Jangan commit `.env.local` ke GitHub. Jika secret pernah terunggah, segera cabut/rotasi key/token tersebut.

## Keamanan dan privasi

- Data siswa dan nomor orang tua adalah data pribadi. Berikan akses portal hanya kepada petugas ESLC yang berwenang dan minta persetujuan orang tua/wali sebelum mengirim notifikasi.
- Gunakan password admin yang kuat dan simpan secret hanya sebagai environment variable server.
- Jangan membagikan screenshot QR siswa ke publik. Siapa pun yang memiliki QR dapat mencoba melakukan check-in selama memiliki akses scanner admin.
- Gunakan HTTPS pada hosting, batasi siapa yang dapat masuk ke portal, dan hapus data yang tidak lagi diperlukan sesuai kebijakan ESLC.
- Implementasi awal ini menggunakan satu password admin bersama; belum menyediakan akun individual, log audit admin, pencatatan pulang, koreksi presensi, atau pengaturan hak akses bertingkat.

## Catatan fungsi

Aplikasi ini adalah paket source code dan konfigurasi. Database online baru aktif setelah project Supabase dibuat dan environment diisi. Pesan WhatsApp sungguhan tidak dikirim sebelum Cloud API, nomor bisnis, token, dan template disiapkan. Fitur ekspor menghasilkan `.csv` yang dapat dibuka langsung dengan Microsoft Excel atau LibreOffice Calc.
