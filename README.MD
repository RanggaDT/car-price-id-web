# AutoClass ID — Klasifikasi Kelas Harga Mobil Bekas Indonesia

Aplikasi web berbasis **Machine Learning (Random Forest)** dan **FastAPI** untuk mengklasifikasikan kategori harga mobil bekas di Indonesia (**Murah**, **Menengah**, **Mahal**) berdasarkan merek, tahun produksi, jarak tempuh (km), lokasi, dan tipe transmisi.

## Struktur Folder
```text
car-price-id-web/
├── app/
│   └── main.py              # Backend REST API (FastAPI)
├── ml/
│   └── train.py             # Pipeline preprocessing, training & export model
├── artifacts/
│   └── model_bundle.joblib  # Model terlatih & metadata dropdown
├── static/
│   └── index.html           # Antarmuka pengguna (Web UI)
├── requirements.txt         # Daftar dependensi Python
└── README.md