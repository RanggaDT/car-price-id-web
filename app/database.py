import hashlib
import json
from pathlib import Path
import secrets
import sqlite3

BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATH = BASE_DIR / "carprice.db"


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    with conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS user_predictions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            brand TEXT NOT NULL,
            model TEXT DEFAULT 'Lainnya',
            year INTEGER NOT NULL,
            kilometer REAL NOT NULL,
            location TEXT NOT NULL,
            machine_type TEXT NOT NULL,
            kategori TEXT NOT NULL,
            rentang_harga TEXT NOT NULL,
            confidence REAL NOT NULL,
            probabilitas TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """)
        # Migrasi kolom model jika belum ada
        cols = [c[1] for c in conn.execute("PRAGMA table_info(user_predictions)").fetchall()]
        if "model" not in cols:
            conn.execute("ALTER TABLE user_predictions ADD COLUMN model TEXT DEFAULT 'Lainnya'")
    conn.close()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    key = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 100_000)
    return salt.hex() + "$" + key.hex()


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, key_hex = stored_hash.split("$")
        salt = bytes.fromhex(salt_hex)
        expected_key = bytes.fromhex(key_hex)
        actual_key = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt, 100_000
        )
        return secrets.compare_digest(expected_key, actual_key)
    except Exception:
        return False


def create_user(name: str, email: str, password: str):
    email_clean = email.strip().lower()
    name_clean = name.strip()
    hashed = hash_password(password)

    conn = get_db()
    try:
        with conn:
            cursor = conn.execute(
                "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
                (name_clean, email_clean, hashed),
            )
            user_id = cursor.lastrowid
            return {
                "id": user_id,
                "name": name_clean,
                "email": email_clean,
            }
    except sqlite3.IntegrityError:
        return None
    finally:
        conn.close()


def authenticate_user(email: str, password: str):
    email_clean = email.strip().lower()
    conn = get_db()
    cursor = conn.execute(
        "SELECT id, name, email, password_hash FROM users WHERE email = ?",
        (email_clean,),
    )
    row = cursor.fetchone()
    conn.close()

    if not row or not verify_password(password, row["password_hash"]):
        return None

    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
    }


def create_session(user_id: int) -> str:
    token = secrets.token_hex(32)
    conn = get_db()
    with conn:
        conn.execute(
            "INSERT INTO sessions (token, user_id) VALUES (?, ?)",
            (token, user_id),
        )
    conn.close()
    return token


def get_user_by_token(token: str):
    if not token:
        return None
    conn = get_db()
    cursor = conn.execute(
        """
        SELECT u.id, u.name, u.email, u.created_at
        FROM sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.token = ?
        """,
        (token,),
    )
    row = cursor.fetchone()
    conn.close()
    if row:
        return dict(row)
    return None


def delete_session(token: str):
    conn = get_db()
    with conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    conn.close()


def save_prediction(user_id: int | None, input_data: dict, result_data: dict):
    conn = get_db()
    with conn:
        cursor = conn.execute(
            """
            INSERT INTO user_predictions 
            (user_id, brand, model, year, kilometer, location, machine_type, kategori, rentang_harga, confidence, probabilitas)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                input_data.get("brand"),
                input_data.get("model", "Lainnya"),
                input_data.get("year"),
                input_data.get("kilometer"),
                input_data.get("location"),
                input_data.get("machine_type"),
                result_data.get("kategori"),
                result_data.get("rentang_harga"),
                result_data.get("confidence"),
                json.dumps(result_data.get("probabilitas", {})),
            ),
        )
        row_id = cursor.lastrowid
    conn.close()
    return row_id


def get_user_history(user_id: int, limit: int = 20):
    conn = get_db()
    cursor = conn.execute(
        """
        SELECT id, brand, model, year, kilometer, location, machine_type, 
               kategori, rentang_harga, confidence, probabilitas, created_at
        FROM user_predictions
        WHERE user_id = ?
        ORDER BY id DESC
        LIMIT ?
        """,
        (user_id, limit),
    )
    rows = cursor.fetchall()
    conn.close()

    history = []
    for r in rows:
        item = dict(r)
        try:
            item["probabilitas"] = json.loads(item["probabilitas"])
        except Exception:
            item["probabilitas"] = {}
        history.append(item)
    return history
