import os
import re
import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

DATA_URL = (
    "https://raw.githubusercontent.com/"
    "aliabdurrahman10/Used-Car-Analysis-in-Indonesia/main/car_data_cleaned.csv"
)
ARTIFACT_PATH = os.path.join("artifacts", "model_bundle.joblib")


def find_col(df: pd.DataFrame, candidates: list[str]):
    for col in candidates:
        if col in df.columns:
            return col
    return None


def clean_numeric(series: pd.Series) -> pd.Series:
    if pd.api.types.is_numeric_dtype(series):
        return pd.to_numeric(series, errors="coerce")
    cleaned = series.astype(str).apply(lambda x: re.sub(r"[^\d.]", "", x))
    return pd.to_numeric(cleaned, errors="coerce")


def format_rupiah_juta(value: float) -> str:
    juta = value / 1_000_000
    return f"Rp {juta:,.0f} Jt".replace(",", ".")


def main():
    print("1. Mengunduh dataset mobil bekas Indonesia...")
    df = pd.read_csv(DATA_URL)
    df.columns = [c.strip().lower() for c in df.columns]

    print(f"   Ukuran dataset : {df.shape[0]} baris, {df.shape[1]} kolom")
    print(f"   Kolom asli     : {df.columns.tolist()}\n")

    # Deteksi kolom utama
    price_col = find_col(df, ["price", "harga"])
    year_col  = find_col(df, ["year", "tahun"])
    brand_col = find_col(df, ["brand", "merk", "car_brand", "title", "car_name", "name"])
    brand_type_col = find_col(df, ["brand_type", "type", "tipe", "model", "varian"])
    loc_col   = find_col(df, ["location", "lokasi", "city", "kota"])
    trans_col = find_col(df, ["machine_type", "transmission", "transmisi", "gearbox"])

    if not price_col or not year_col:
        raise ValueError(f"Kolom wajib tidak ditemukan. Kolom tersedia: {df.columns.tolist()}")

    # Siapkan tabel bersih
    work_df = pd.DataFrame()
    work_df["price"] = clean_numeric(df[price_col])
    work_df["year"]  = clean_numeric(df[year_col])

    if "km_1" in df.columns and "km_2" in df.columns:
        km1 = clean_numeric(df["km_1"])
        km2 = clean_numeric(df["km_2"])
        work_df["kilometer"] = pd.concat([km1, km2], axis=1).mean(axis=1)
    else:
        km_col = find_col(df, ["kilometer", "km", "mileage", "odometer"])
        work_df["kilometer"] = clean_numeric(df[km_col]) if km_col else 0.0

    work_df["brand"]        = df[brand_col].astype(str).str.strip().str.title() if brand_col else "Unknown"
    work_df["location"]     = df[loc_col].astype(str).str.strip().str.title()   if loc_col  else "Unknown"
    work_df["machine_type"] = df[trans_col].astype(str).str.strip().str.title() if trans_col else "Unknown"

    def extract_model_name(bt_val):
        bt = str(bt_val).strip()
        if not bt or bt.lower() in ("nan", "none", "unknown"):
            return "Lainnya"
        
        multi_word_models = [
            'Kijang Innova', 'Grand Livina', 'Pajero Sport', 'CR-V', 'HR-V', 'BR-V', 'WR-V', 'CX-3', 'CX-5', 'CX-8', 'CX-9',
            'Corolla Cross', 'Corolla Altis', 'Yaris Cross', 'Kijang Kapsul', 'Land Cruiser', 'Hilux Double',
            'Innova Zenix', 'Innova Reborn', 'Gran Max', 'Sirion D-Cross', 'Rocky Neo', 'Xpander Cross',
            'Outlander Sport', 'Eclipse Cross', 'Ertiga Hybrid', 'Carry Futura', 'Grand Vitara', 'Ignis Sport',
            'Baleno Hatchback', 'Santa Fe', 'Ioniq 5', 'Ioniq 6', 'Palisade Prime', 'Wuling Almaz', 'Wuling Cortez',
            'Wuling Binguo', 'Wuling Air', 'Chery Omoda', 'Chery Tiggo'
        ]
        for mwm in multi_word_models:
            if bt.lower().startswith(mwm.lower()):
                return mwm
                
        m = re.match(r'^([A-Za-z0-9\-\s]+?)(?:\s+\d+\.\d+|\s+\d+L|\s+[A-Z]{1,3}\s+MPV|\s+[A-Z]{1,3}\s+SUV|\s+[A-Z]{1,3}\s+Sedan|\s+[A-Z]{1,3}\s+Hatchback|$)', bt)
        if m:
            cand = m.group(1).strip()
            words = cand.split()
            if len(words) >= 2 and words[0].lower() in ['grand', 'kijang', 'pajero', 'corolla', 'yaris', 'land', 'gran', 'santa', 'outlander', 'eclipse']:
                return ' '.join(words[:2]).title()
            elif len(words) >= 1:
                return words[0].title()
        return bt.split()[0].title() if bt else 'Lainnya'

    if brand_type_col:
        work_df["model"] = df[brand_type_col].apply(extract_model_name)
    else:
        work_df["model"] = "Lainnya"

    # Buang baris tanpa harga / tahun
    work_df = work_df.dropna(subset=["price", "year"])
    work_df = work_df[work_df["price"] > 0]
    print(f"2. Setelah pembersihan: {len(work_df)} baris\n")

    # Buat label klasifikasi harga (4 kelas)
    print("3. Membuat label kategori harga...")
    q1, q2, q3 = work_df["price"].quantile([0.25, 0.50, 0.75])

    def label_harga(p):
        if p <= q1: return "Murah"
        if p <= q2: return "Menengah Bawah"
        if p <= q3: return "Menengah Atas"
        return "Mahal"

    work_df["label"] = work_df["price"].apply(label_harga)

    price_ranges = {
        "Murah":          f"≤ {format_rupiah_juta(q1)}",
        "Menengah Bawah": f"{format_rupiah_juta(q1)} – {format_rupiah_juta(q2)}",
        "Menengah Atas":  f"{format_rupiah_juta(q2)} – {format_rupiah_juta(q3)}",
        "Mahal":          f"> {format_rupiah_juta(q3)}",
    }
    print(f"   Rentang harga  : {price_ranges}\n")

    # Fitur dan target
    FEATURES = ["brand", "model", "year", "kilometer", "location", "machine_type"]
    X = work_df[FEATURES]
    y = work_df["label"]

    # Koleksi opsi untuk dropdown cascading di frontend
    models_by_brand = {}
    for brand, group_df in work_df.groupby("brand"):
        model_counts = group_df["model"].value_counts()
        # Ambil model yang muncul minimal 2 kali agar tidak ada typo/noise, plus 'Lainnya'
        valid_models = [m for m, cnt in model_counts.items() if cnt >= 2]
        if "Lainnya" not in valid_models:
            valid_models.append("Lainnya")
        models_by_brand[brand] = sorted(valid_models)

    options = {
        "brand":           sorted(X["brand"].dropna().unique().tolist()),
        "models_by_brand": models_by_brand,
        "models":          sorted(X["model"].dropna().unique().tolist()),
        "location":        sorted(X["location"].dropna().unique().tolist()),
        "machine_type":    sorted(X["machine_type"].dropna().unique().tolist()),
    }

    # Pipeline preprocessing + model
    num_features = ["year", "kilometer"]
    cat_features = ["brand", "model", "location", "machine_type"]

    num_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler",  StandardScaler()),
    ])
    cat_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
    ])

    preprocessor = ColumnTransformer([
        ("num", num_pipeline, num_features),
        ("cat", cat_pipeline, cat_features),
    ])

    model_pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("classifier",   RandomForestClassifier(n_estimators=200, random_state=42, n_jobs=-1)),
    ])

    # Train / test split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    print("4. Melatih model RandomForest...")
    model_pipeline.fit(X_train, y_train)

    # Evaluasi
    y_pred = model_pipeline.predict(X_test)
    acc    = accuracy_score(y_test, y_pred)
    report = classification_report(y_test, y_pred, output_dict=True)

    metrics = {
        "accuracy": round(acc * 100, 2),
        "per_class": {
            cls: {
                "precision": round(v["precision"] * 100, 1),
                "recall":    round(v["recall"]    * 100, 1),
                "f1":        round(v["f1-score"]  * 100, 1),
            }
            for cls, v in report.items()
            if cls not in ("accuracy", "macro avg", "weighted avg")
        },
    }
    print(f"   Akurasi test   : {acc:.2%}\n")
    print(classification_report(y_test, y_pred))

    # Simpan bundle
    os.makedirs("artifacts", exist_ok=True)
    bundle = {
        "model":        model_pipeline,
        "options":      options,
        "price_ranges": price_ranges,
        "metrics":      metrics,
    }
    joblib.dump(bundle, ARTIFACT_PATH)
    print(f"5. Model disimpan ke → {ARTIFACT_PATH}")


if __name__ == "__main__":
    main()
