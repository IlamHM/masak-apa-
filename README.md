# Masak Apa?

Masak Apa? adalah aplikasi Next.js yang membantu pengguna menghasilkan ide resep dari bahan yang tersedia menggunakan Claude AI, lalu menyimpan resep yang dihasilkan ke Firebase.

## A. Cara menyiapkan dan menjalankan aplikasi

### 1. Kloning proyek

```bash
git clone <url-repository-anda>
cd masak-apa-
```

### 2. Instal dependensi

```bash
npm install
```

### 3. Buat berkas environment

Buat berkas bernama `.env.local` di folder akar proyek, lalu isi nilai-nilai berikut.

```env
# Konfigurasi client Firebase (aman untuk disimpan di browser)
NEXT_PUBLIC_FIREBASE_API_KEY=nilai_api_key_firebase
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=project-anda.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=project-anda
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=project-anda.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=nomor_sender
NEXT_PUBLIC_FIREBASE_APP_ID=app_id_anda

# Konfigurasi API Claude / Anthropic (hanya untuk sisi server)
CLAUDE_API_KEY=kunci_api_claude_anda
# Nama alternatif yang juga didukung aplikasi:
# ANTHROPIC_API_KEY=kunci_api_claude_anda

# Opsi override model
CLAUDE_MODEL=claude-haiku-4-5
# Nama alternatif yang juga didukung aplikasi:
# ANTHROPIC_MODEL=claude-haiku-4-5

# Opsional: akun layanan Firebase Admin untuk penulisan Firestore di sisi server
# Nilai ini harus berupa string JSON yang telah di-encode ke base64.
FIREBASE_SERVICE_ACCOUNT_BASE64=
```

### 4. Isi nilai Firebase

1. Buat proyek Firebase di Firebase Console.
2. Aktifkan Authentication, lalu aktifkan penyedia login Google.
3. Buat database Firestore.
4. Buka Project Settings > General > Your apps > Web app, lalu salin nilai konfigurasi ke variabel `NEXT_PUBLIC_FIREBASE_*` di berkas `.env.local`.
5. Jika Anda ingin aplikasi menyimpan resep hasil generate melalui route server, buat akun layanan di Project Settings > Service accounts, unduh berkas JSON, lalu konversi ke format base64 sebelum dimasukkan ke `FIREBASE_SERVICE_ACCOUNT_BASE64`.

> Jangan pernah melakukan commit terhadap rahasia. Simpan `.env.local` secara lokal dan jangan sertakan dalam repository. Jika Anda melakukan deployment, atur variabel yang sama di pengaturan environment penyedia hosting.

### 5. Dapatkan kunci API Claude

1. Masuk ke Anthropic Console.
2. Buat kunci API.
3. Tempelkan kunci tersebut ke variabel `CLAUDE_API_KEY` di berkas `.env.local`.

### 6. Jalankan aplikasi

```bash
npm run dev
```

Buka http://localhost:3000 di browser Anda.

### 7. Fitur yang diharapkan

- Pengguna dapat masuk menggunakan akun Google.
- Pengguna dapat mengirimkan daftar bahan dan menerima saran resep dari Claude.
- Resep yang dihasilkan dapat disimpan ke Firestore jika konfigurasi Firebase Admin sudah tersedia.

## B. Keputusan teknis penting

- Aplikasi ini menggunakan Next.js App Router dengan route handler untuk endpoint generate AI. Pendekatan ini menjaga logika API Claude tetap berada di sisi server sehingga kunci API tidak terekspos di browser.
- Firebase digunakan dalam dua peran:
  - SDK klien menangani autentikasi dan inisialisasi aplikasi di sisi browser.
  - SDK admin digunakan di sisi server untuk penulisan data ke Firestore secara aman.
- Endpoint generate dirancang agar tahan terhadap respons Claude yang menyertakan teks percakapan tambahan. Karena itu, aplikasi mengekstrak array JSON dari respons sebelum mengirimkannya ke frontend.
- Variabel environment digunakan untuk seluruh konfigurasi sensitif, sehingga kode yang sama dapat dijalankan secara lokal maupun di lingkungan produksi tanpa menyimpan rahasia secara hardcoded.
- Penyimpanan data ke Firestore bersifat opsional saat runtime. Jika konfigurasi akun layanan admin tidak tersedia, aplikasi tetap dapat menghasilkan resep, tetapi penyimpanan resep akan dilewati secara aman.

## Catatan tambahan

- Untuk pengembangan lokal, pastikan berkas `.env.local` selalu tersedia sebelum menjalankan aplikasi.
- Jika terjadi error terkait API atau Firebase, periksa kembali nilai environment dan izin akun yang digunakan.

## C. Apa yang kamu skip karena keterbatasan waktu, dan kenapa.
- pada bagian styling terlewat karena penyesuaian ke claude dan masih terlalu lama ekplorasi, yang menjadi salah satu kelemahan saya ketika sudah menemukan hal baru.

## D. Apa yang akan kamu perbaiki kalau punya waktu lebih.
- perbaikan pada styling yang dirasa sangat kurang secara pemilihan warna dan beberapa tata letak.
- Merapihkan Project directory karena untuk saat ini fungsi core masih dalam 1 file 

## Screenshot App
![Masak apa?](https://github.com/IlamHM/masak-apa-/tree/development/public/app.png)