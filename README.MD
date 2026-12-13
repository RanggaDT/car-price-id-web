# AutoClass ID — Sistem Klasifikasi Kelas Harga Mobil Bekas Indonesia

![Python](https://img.shields.io/badge/Python-3.11+-blue.svg)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1.6+-F7931E.svg)
![TailwindCSS](https://img.shields.io/badge/Frontend-HTML%20%2B%20Tailwind%20CSS-38B2AC.svg)

Aplikasi web berbasis **Machine Learning (Random Forest Classifier)** dan **FastAPI** untuk mengklasifikasikan kategori harga pasar mobil bekas di Indonesia ke dalam tiga kelas utama (**Murah**, **Menengah**, dan **Mahal**) dalam satuan Rupiah berdasarkan spesifikasi kendaraan.

Proyek ini disusun untuk memenuhi tugas akhir mata kuliah **Kecerdasan Buatan** Program Studi Informatika (S1), Fakultas Teknik dan Informatika, **Universitas Bina Sarana Informatika (UBSI)** Tahun Akademik Ganjil 2026/2027.

---

## Identitas Kelompok

* **Mata Kuliah:** Kecerdasan Buatan
* **Kelompok / Kelas:** Kelompok 9 / `15.5A.31`
* **Program Studi:** Informatika (S1) — Fakultas Teknik dan Informatika, Universitas Bina Sarana Informatika
* **Dosen Pengampu:** Mari Rahmawati
* **Repository:** [https://github.com/RanggaDT/car-price-id-web](https://github.com/RanggaDT/car-price-id-web)

### Anggota Kelompok

| No | NIM | Nama Lengkap | Peran |
| :-: | :-: | :--- | :--- |
| 1 | `15240667` | **Bintang Maulana Rohmatullah** | Ketua Kelompok |
| 2 | `15241094` | **Rangga Davandri Tauhid** | Anggota |
| 3 | `15240348` | **Syahrul Ramdhani** | Anggota |

---

## Ringkasan Solusi & Model AI

Penentuan harga wajar mobil bekas di Indonesia sering kali menyulitkan pembeli maupun penjual pemula karena dipengaruhi kombinasi merek, usia kendaraan, jarak tempuh, wilayah pemasaran, dan jenis transmisi. **AutoClass ID** menyelesaikan persoalan tersebut melalui pendekatan klasifikasi terawasi (*supervised classification*):

* **Dataset:** Data listing mobil bekas pasar Indonesia (`car_data_cleaned.csv`) dengan pembersihan nilai numerik, penghapusan *outlier*, dan pembagian label harga berbasis kuantil (`pd.qcut`) menjadi 3 kelas seimbang:
  * **Murah**
  * **Menengah**
  * **Mahal**
* **Fitur Input (5 Variabel):**
  1. `brand` — Merek kendaraan (Toyota, Honda, Daihatsu, Mitsubishi, Suzuki, dll.)
  2. `year` — Tahun produksi kendaraan
  3. `kilometer` — Jarak tempuh odometer (km)
  4. `location` — Kota/wilayah penjualan
  5. `machine_type` — Tipe transmisi / sistem mesin
* **Pipeline Preprocessing & Algoritma:**
  * Fitur numerik (`year`, `kilometer`): `SimpleImputer(strategy="median")` + `StandardScaler()`
  * Fitur kategorikal (`brand`, `location`, `machine_type`): `SimpleImputer(strategy="most_frequent")` + `OneHotEncoder(handle_unknown="ignore")`
  * Classifier: `RandomForestClassifier` dengan serialisasi model dan metadata menggunakan `joblib` (`artifacts/model_bundle.joblib`).

---

## Struktur Repository

```text
car-price-id-web/
├── app/
│   ├── main.py              # Entry point FastAPI, konfigurasi CORS, & routing API
│   └── database.py          # Konfigurasi & koneksi database aplikasi
├── ml/
│   └── train.py             # Pipeline pengunduhan dataset, preprocessing, training, & export model
├── artifacts/
│   └── model_bundle.joblib  # File model terlatih beserta opsi dropdown & rentang harga
├── static/
│   ├── index.html           # Antarmuka pengguna responsif (HTML5 + Tailwind CSS)
│   └── script.js            # Logika komunikasi Fetch API & visualisasi probabilitas kelas
├── .gitignore               # Pengecualian file environment (.venv, __pycache__, .env)
├── requirements.txt         # Daftar dependensi Python proyek
└── README.md                # Dokumentasi proyek
```

---

## Dokumentasi Endpoint API

Backend menyediakan dokumentasi interaktif otomatis melalui **Swagger UI** di `/docs` serta endpoint utama berikut:

| Method | Endpoint | Deskripsi |
| :---: | :--- | :--- |
| `GET` | `/` | Menyajikan halaman utama aplikasi web (`static/index.html`) |
| `GET` | `/api/metadata` | Mengambil daftar merek, lokasi, tipe mesin, rentang harga Rupiah, dan akurasi model |
| `POST` | `/api/predict` | Menerima spesifikasi mobil (JSON) dan mengembalikan kategori harga serta probabilitas tiap kelas |

### Contoh Request `POST /api/predict`

```json
{
  "brand": "Toyota",
  "year": 2020,
  "kilometer": 45000,
  "location": "Jakarta",
  "machine_type": "Automatic"
}
```

### Contoh Response `200 OK`

```json
{
  "kategori": "Menengah",
  "rentang_harga": "Rp 145 Jt - Rp 240 Jt",
  "confidence": 78.4,
  "probabilitas": {
    "Murah": 12.1,
    "Menengah": 78.4,
    "Mahal": 9.5
  }
}
```

---

## Panduan Instalasi & Menjalankan di Lokal

1. **Clone repository ini:**
   ```bash
   git clone https://github.com/RanggaDT/car-price-id-web.git
   cd car-price-id-web
   ```

2. **Buat dan aktifkan virtual environment:**
   ```powershell
   # Windows (PowerShell)
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```

3. **Install seluruh dependensi:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Latih model dan hasilkan artefak `.joblib` (jika belum tersedia di folder `artifacts/`):**
   ```bash
   python ml/train.py
   ```

5. **Jalankan server FastAPI:**
   ```bash
   uvicorn app.main:app --reload
   ```

6. **Akses aplikasi di browser:**
   * **Aplikasi Web:** `http://127.0.0.1:8000`
   * **Swagger API Docs:** `http://127.0.0.1:8000/docs`