AutoClass ID — Sistem Klasifikasi Kelas Harga Mobil Bekas IndonesiaAplikasi web berbasis Machine Learning (Random Forest Classifier) dan FastAPI untuk mengklasifikasikan kategori harga pasar mobil bekas di Indonesia ke dalam tiga kelas utama (Murah, Menengah, dan Mahal) dalam satuan Rupiah berdasarkan spesifikasi kendaraan.Proyek ini disusun untuk memenuhi tugas akhir mata kuliah Kecerdasan Buatan Program Studi Informatika (S1), Fakultas Teknik dan Informatika, Universitas Bina Sarana Informatika (UBSI) Tahun Akademik Ganjil 2026/2027.Identitas KelompokMata Kuliah: Kecerdasan BuatanKelompok / Kelas: Kelompok 9 / 15.5A.31Program Studi: Informatika (S1) — Fakultas Teknik dan Informatika, Universitas Bina Sarana InformatikaDosen Pengampu: Mari RahmawatiRepository: https://github.com/RanggaDT/car-price-id-webAnggota KelompokNoNIMNama LengkapPeran115240667Bintang Maulana RohmatullahKetua Kelompok215241094Rangga Davandri TauhidAnggota315240348Syahrul RamdhaniAnggotaRingkasan Solusi & Model AIPenentuan harga wajar mobil bekas di Indonesia sering kali menyulitkan pembeli maupun penjual pemula karena dipengaruhi kombinasi merek, usia kendaraan, jarak tempuh, wilayah pemasaran, dan jenis transmisi. AutoClass ID menyelesaikan persoalan tersebut melalui pendekatan klasifikasi terawasi (supervised classification):Dataset: Data listing mobil bekas pasar Indonesia (car_data_cleaned.csv) dengan pembersihan nilai numerik, penghapusan outlier, dan pembagian label harga berbasis kuantil (pd.qcut) menjadi 3 kelas seimbang:MurahMenengahMahalFitur Input (5 Variabel):brand — Merek kendaraan (Toyota, Honda, Daihatsu, Mitsubishi, Suzuki, dll.)year — Tahun produksi kendaraankilometer — Jarak tempuh odometer (km)location — Kota/wilayah penjualanmachine_type — Tipe transmisi / sistem mesinPipeline Preprocessing & Algoritma:Fitur numerik (year, kilometer): SimpleImputer(strategy="median") + StandardScaler()Fitur kategorikal (brand, location, machine_type): SimpleImputer(strategy="most_frequent") + OneHotEncoder(handle_unknown="ignore")Classifier: RandomForestClassifier dengan serialisasi model dan metadata menggunakan joblib (artifacts/model_bundle.joblib).Struktur Repositorycar-price-id-web/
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
Dokumentasi Endpoint APIBackend menyediakan dokumentasi interaktif otomatis melalui Swagger UI di /docs serta endpoint utama berikut:MethodEndpointDeskripsiGET/Menyajikan halaman utama aplikasi web (static/index.html)GET/api/metadataMengambil daftar merek, lokasi, tipe mesin, rentang harga Rupiah, dan akurasi modelPOST/api/predictMenerima spesifikasi mobil (JSON) dan mengembalikan kategori harga serta probabilitas tiap kelasContoh Request POST /api/predict{
  "brand": "Toyota",
  "year": 2020,
  "kilometer": 45000,
  "location": "Jakarta",
  "machine_type": "Automatic"
}
Contoh Response 200 OK{
  "kategori": "Menengah",
  "rentang_harga": "Rp 145 Jt - Rp 240 Jt",
  "confidence": 78.4,
  "probabilitas": {
    "Murah": 12.1,
    "Menengah": 78.4,
    "Mahal": 9.5
  }
}
Panduan Instalasi & Menjalankan di LokalClone repository ini:git clone https://github.com/RanggaDT/car-price-id-web.git
cd car-price-id-web
Buat dan aktifkan virtual environment:# Windows (PowerShell)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
Install seluruh dependensi:pip install -r requirements.txt
Latih model dan hasilkan artefak .joblib (jika belum tersedia di folder artifacts/):python ml/train.py
Jalankan server FastAPI:uvicorn app.main:app --reload
Akses aplikasi di browser:Aplikasi Web: http://127.0.0.1:8000Swagger API Docs: http://127.0.0.1:8000/docs
