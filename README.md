# ESLC — English as Second Language Course Attendance

## Catatan pembaruan v1.2.4

- Menambahkan mode **Rentang Tanggal** pada Rekap Presensi. Klik tanggal pertama sebagai awal, lalu klik tanggal kedua sebagai akhir; kedua tanggal ikut dihitung.
- Klik tanggal yang sama dua kali untuk menghasilkan rekap satu hari. Pilihan tanggal akhir yang lebih awal otomatis ditukar agar rentang tetap berurutan.
- Tabel rekap yang ditampilkan dan file Excel menggunakan filter tanggal yang sama.
- Mengubah versi cache Service Worker agar browser/PWA mengambil versi aset terbaru setelah deployment.

## Catatan audit paket 1.2.2

- Penomoran siswa lama mengikuti urutan nama pada daftar versi sebelumnya; nomor yang sudah terisi tidak ditimpa.
- Pendeteksian duplikat menyamakan nomor WhatsApp dengan awalan `08`, `8`, atau `62`.
- Build produksi harus tetap dikonfirmasi melalui `npm run build` di lingkungan yang dapat mengunduh dependency.

Aplikasi presensi siswa berbasis QR Code untuk ESLC. Aplikasi ini menggunakan Next.js, Supabase PostgreSQL, pemindaian kamera browser, impor data siswa dari Excel, ekspor laporan `.xlsx` berformat profesional, kalender rekap harian/mingguan/bulanan serta rentang tanggal bebas, dan integrasi opsional WhatsApp Business Cloud API.

## Fitur

- Login portal administrator dengan cookie HTTP-only.
- Tambah siswa manual atau impor massal dari workbook Excel `.xlsx`; nomor siswa dibuat otomatis melanjutkan nomor terakhir di database.
- Tampilkan, unduh, cetak, dan buat ulang QR siswa.
- Scan QR dengan kamera belakang HP/tablet atau webcam; pemilihan kamera belakang otomatis dengan fallback ke kamera lingkungan perangkat.
- Area scan menyesuaikan ukuran layar/video kamera dan menampilkan petunjuk jika HTTPS atau izin kamera bermasalah.
- Tampilan responsif untuk HP, termasuk navigasi bawah dan tombol instal aplikasi.
- Edit nama siswa, kelas, nama orang tua, dan nomor WhatsApp tanpa mengganti QR lama.
- PWA installable: dapat ditambahkan ke layar utama Android dan iPhone; menyediakan halaman offline informatif (fitur presensi tetap membutuhkan internet).
- Tanggal dan jam presensi dibuat oleh server dengan zona `Asia/Jakarta`.
- Satu presensi per siswa per tanggal; scan ulang ditolak sebagai duplikat.
- Rekap presensi dengan kalender, filter harian/mingguan/bulanan atau rentang tanggal bebas dengan dua klik (tanggal awal dan akhir; tanggal yang sama dua kali menghasilkan laporan satu hari), ringkasan per bulan, dan ekspor workbook Excel `.xlsx` berformat profesional (judul, ringkasan, tabel, filter, freeze header, dan pengaturan cetak).
- Notifikasi template WhatsApp sesudah presensi, bila Cloud API sudah dikonfigurasi.
- Data uji Marcel dengan nomor orang tua `083848444763` (disimpan sebagai `6283848444763`).

## 1. Persiapan

- Node.js 22.x (sesuai versi yang ditetapkan pada project Vercel).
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

### Migrasi database yang sudah ada (wajib sebelum update ini)

Versi 1.2.0 memperkenalkan kolom nomor siswa permanen (`student_number`). Paket 1.2.2 menyempurnakan migrasi agar nomor siswa lama mengikuti urutan nama pada daftar versi sebelumnya. Database lama perlu dimigrasikan sebelum versi aplikasi ini digunakan:

1. Buka Supabase → **SQL Editor**.
2. Buka file `supabase/migrations/20261209_student_number.sql` dari paket ini.
3. Salin seluruh SQL dan jalankan satu kali.
4. Pada source code versi sebelumnya, tabel siswa belum memiliki kolom nomor permanen; “No” pada tabel presensi hanya nomor urut tampilan. Migrasi memberi nomor permanen kepada siswa lama mengikuti urutan nama yang digunakan daftar siswa sebelumnya, mempertahankan nomor `student_number` yang sudah terisi jika ada, lalu melanjutkan nomor otomatis untuk siswa baru. Jika database Anda memiliki kolom nomor khusus lain bernama `no` yang tidak ada pada schema sumber, periksa dan cocokkan terlebih dahulu sebelum migrasi. UUID siswa, QR token, dan riwayat presensi tidak diubah.

Jangan menghapus tabel `students` atau `attendance`, dan jangan menjalankan perintah reset database. File `supabase/schema.sql` juga sudah diperbarui agar pembuatan database baru menyertakan nomor siswa.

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

Buka `http://localhost:3000`. Masuk dengan nilai `ADMIN_PASSWORD` yang sudah Anda isi. Di menu **Data Siswa**, pilih QR pada baris Marcel untuk menampilkan QR percobaannya. Gunakan perangkat kedua untuk menampilkan QR saat mengetes kamera HP petugas.

## 4. Scan kamera HP, ubah data siswa, dan instal aplikasi

### Scan kamera HP

1. Buka URL deployment Vercel yang menggunakan `https://` langsung melalui Chrome Android atau Safari iPhone (hindari browser di dalam aplikasi/chat).
2. Login ke portal admin, buka menu **Scan Presensi**, lalu tekan **Mulai Scan Kamera**.
3. Ketika browser meminta izin, pilih **Izinkan**. Kamera belakang dipilih otomatis jika browser dapat mengenali label kamera; bila pemilihan ID kamera gagal, scanner mencoba preferensi kamera belakang perangkat.
4. Arahkan QR siswa ke kotak scan. Kamera akan berhenti setelah satu hasil scan diproses; tekan Mulai Scan lagi untuk siswa berikutnya.

Jika kamera tidak terbuka, periksa izin situs: ikon gembok / Site settings → Camera → Allow, tutup aplikasi lain yang sedang memakai kamera, lalu muat ulang halaman. Scanner memerlukan HTTPS dan koneksi internet. `localhost` dapat digunakan untuk pengembangan lokal.

### Impor siswa dari Excel

1. Buka menu **Data Siswa**.
2. Tekan **Unduh Template Excel** untuk mendapatkan format kolom yang sesuai.
3. Isi satu siswa per baris pada sheet **Data Siswa**. Kolom wajib: `Nama Siswa`, `Kelas/Level`, dan `No WhatsApp Orang Tua`. Nama orang tua/wali boleh dikosongkan.
4. Simpan sebagai **Excel Workbook (.xlsx)**.
5. Tekan **Pilih File Excel (.xlsx)**. Sistem memvalidasi nomor WhatsApp, mendeteksi baris duplikat, lalu menambahkan siswa baru ke Supabase.
6. Nomor siswa baru dibuat otomatis melanjutkan nomor paling akhir pada database. Setiap siswa baru mendapat QR unik. Siswa yang sudah ada dilewati agar UUID, QR, dan riwayat presensi lama tetap aman.

Batas impor adalah 4 MB dan 2.000 baris per file. Baris dengan nama, kelas, atau nomor WhatsApp yang tidak valid akan ditampilkan dalam ringkasan impor untuk diperbaiki.

### Ubah data siswa

1. Buka menu **Data Siswa**.
2. Pada baris siswa, tekan ikon pensil.
3. Ubah nama, kelas/level, nama orang tua, atau nomor WhatsApp.
4. Tekan **Simpan Perubahan**. QR Code tidak berubah, jadi QR yang sudah dicetak tetap berlaku.

### Instal aplikasi ke HP (PWA)

Aplikasi mempunyai Web App Manifest, ikon 192px/512px, dan service worker. Buka situs Vercel melalui HTTPS:

- **Android / Chrome:** tekan tombol **Instal App** di header, atau menu tiga titik Chrome → Install app / Add to Home screen → konfirmasi.
- **iPhone / Safari:** tekan tombol **Instal App** untuk melihat petunjuk, lalu Share → Add to Home Screen → Add.

Instalasi menghasilkan ikon ESLC di layar utama dan aplikasi terbuka dalam tampilan mandiri. Saat offline aplikasi menampilkan halaman informasi offline; scan QR, login, database, dan pengiriman WhatsApp tetap memerlukan koneksi internet.

## 4. Aktifkan notifikasi WhatsApp otomatis (opsional)

Aplikasi menggunakan endpoint WhatsApp Business Cloud API dengan `Phone Number ID`, access token, dan template pesan yang disetujui. Nomor pengirim ESLC yang ditampilkan adalah `081280788600` (format API: `6281280788600`). Nomor ini harus benar-benar terdaftar pada akun WhatsApp Business Platform dan cocok dengan `WHATSAPP_PHONE_NUMBER_ID`. Nomor orang tua Marcel sebagai penerima adalah `083848444763` (format database/API: `6283848444763`).

Isi environment berikut di `.env.local` setelah konfigurasi Meta selesai:

```env
WHATSAPP_BUSINESS_NUMBER=081280788600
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

### Perubahan nomor pada database yang sudah berjalan

Jika project Supabase sebelumnya sudah menjalankan `supabase/schema.sql`, jalankan satu kali file `supabase/update_marcel_parent_phone.sql` di SQL Editor untuk mengganti nomor orang tua Marcel menjadi `083848444763`. Perubahan `schema.sql` hanya memengaruhi database baru atau baris seed yang belum ada.

Pengirim tampilan di portal ESLC adalah `081280788600`. Atur `WHATSAPP_BUSINESS_NUMBER=081280788600` di Vercel agar nomor yang ditampilkan sesuai. Untuk pengiriman sungguhan, pastikan nomor tersebut sudah terdaftar di WhatsApp Cloud API dan ubah `WHATSAPP_PHONE_NUMBER_ID` ke Phone Number ID yang benar-benar milik nomor pengirim tersebut.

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

Aplikasi ini adalah paket source code dan konfigurasi. Database online baru aktif setelah project Supabase dibuat dan environment diisi. Pesan WhatsApp sungguhan tidak dikirim sebelum Cloud API, nomor bisnis, token, dan template disiapkan. Impor siswa menerima workbook Excel `.xlsx`. Ekspor rekap menghasilkan workbook Excel `.xlsx` berformat laporan, bukan CSV.


## Rekap presensi mingguan (v1.2.2)
Pilih mode **Per Minggu** pada kalender. Tanggal yang dipilih menjadi acuan minggu Senin–Minggu; tabel dan ekspor Excel mengambil seluruh presensi dalam rentang tersebut.


## Fitur v1.2.2
- Panel impor data siswa dari Excel ditempatkan di atas formulir agar langsung terlihat.
- Template impor Excel (.xlsx) dan ringkasan jumlah data berhasil, duplikat, serta baris tidak valid.
- Kalender rekap dengan mode per hari, per minggu (Senin–Minggu), dan per bulan.
- Ekspor rekap hanya dalam format Excel (.xlsx) untuk ketiga periode.


## Rentang tanggal bebas (v1.2.4)

- Pada menu Rekap Presensi pilih **Rentang**.
- Klik tanggal pertama sebagai tanggal awal, lalu klik tanggal kedua sebagai tanggal akhir.
- Kedua tanggal dihitung inklusif. Jika tanggal akhir diklik sebelum tanggal awal, aplikasi otomatis mengurutkan rentangnya.
- Klik tanggal yang sama dua kali untuk membuat laporan satu hari.
- Klik **Reset** untuk memulai pilihan rentang baru.
- Data tabel dan ekspor Excel menggunakan rentang tanggal yang sama.
- Endpoint ekspor menggunakan `GET /api/export?mode=range&from=YYYY-MM-DD&to=YYYY-MM-DD`; apabila `from` dan `to` sama, nama laporan/file menjadi laporan harian.
