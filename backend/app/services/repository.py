import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DEFAULT_PLATFORMS = [
    ("zomato", "Zomato", 1),
    ("swiggy", "Swiggy", 2),
    ("blinkit", "Blinkit", 3),
    ("zepto", "Zepto", 4),
    ("rapido", "Rapido", 5),
    ("independent", "Independent", 6),
]


class LocalRepository:
    """SQLite-backed user-isolated repository for local development and tests."""

    def __init__(self, db_path: str | Path = "kamaisetu_local.db") -> None:
        self.db_path = str(db_path)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS platforms (
                    id TEXT PRIMARY KEY,
                    slug TEXT NOT NULL UNIQUE,
                    name TEXT NOT NULL,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    sort_order INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS rider_profiles (
                    user_id TEXT PRIMARY KEY,
                    email TEXT NOT NULL DEFAULT '',
                    full_name TEXT NOT NULL DEFAULT '',
                    city TEXT NOT NULL DEFAULT 'Indore',
                    preferred_language TEXT NOT NULL DEFAULT 'en',
                    onboarding_completed INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS earnings_records (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    platform_slug TEXT NOT NULL,
                    record_date TEXT NOT NULL,
                    gross_paise INTEGER NOT NULL,
                    incentives_paise INTEGER NOT NULL DEFAULT 0,
                    bonuses_paise INTEGER NOT NULL DEFAULT 0,
                    other_payout_paise INTEGER NOT NULL DEFAULT 0,
                    completed_orders INTEGER NOT NULL DEFAULT 0,
                    source TEXT NOT NULL DEFAULT 'manual',
                    is_demo INTEGER NOT NULL DEFAULT 0,
                    notes TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_earnings_user_date
                    ON earnings_records(user_id, record_date DESC);

                CREATE TABLE IF NOT EXISTS vehicle_details (
                    user_id TEXT PRIMARY KEY,
                    vehicle_type TEXT NOT NULL DEFAULT 'petrol_bike',
                    petrol_mileage_km_per_l REAL NOT NULL DEFAULT 45.0,
                    petrol_price_paise_per_l INTEGER NOT NULL DEFAULT 10500,
                    electricity_price_paise_per_kwh INTEGER NOT NULL DEFAULT 800,
                    ev_efficiency_km_per_kwh REAL NOT NULL DEFAULT 30.0,
                    daily_working_hours REAL NOT NULL DEFAULT 8.0,
                    daily_km REAL NOT NULL DEFAULT 70.0,
                    monthly_maintenance_paise INTEGER NOT NULL DEFAULT 130000,
                    monthly_mobile_data_paise INTEGER NOT NULL DEFAULT 26000,
                    working_days_per_month INTEGER NOT NULL DEFAULT 26,
                    min_desired_hourly_paise INTEGER NOT NULL DEFAULT 10000,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS uploaded_screenshots (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    file_hash TEXT NOT NULL,
                    image_hash TEXT NOT NULL,
                    mime_type TEXT NOT NULL,
                    file_size_bytes INTEGER NOT NULL,
                    ocr_status TEXT NOT NULL DEFAULT 'parsed',
                    keep_image INTEGER NOT NULL DEFAULT 0,
                    temp_path TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_screenshots_user_hashes
                    ON uploaded_screenshots(user_id, file_hash, image_hash);

                CREATE TABLE IF NOT EXISTS expense_records (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    expense_date TEXT NOT NULL,
                    category TEXT NOT NULL,
                    amount_paise INTEGER NOT NULL,
                    notes TEXT NOT NULL DEFAULT '',
                    is_demo INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_expenses_user_date
                    ON expense_records(user_id, expense_date DESC);

                CREATE TABLE IF NOT EXISTS working_sessions (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    session_date TEXT NOT NULL,
                    online_minutes INTEGER NOT NULL,
                    active_minutes INTEGER NOT NULL DEFAULT 0,
                    restaurant_wait_minutes INTEGER NOT NULL DEFAULT 0,
                    dark_store_wait_minutes INTEGER NOT NULL DEFAULT 0,
                    travel_without_order_minutes INTEGER NOT NULL DEFAULT 0,
                    work_km REAL NOT NULL DEFAULT 0,
                    empty_return_km REAL NOT NULL DEFAULT 0,
                    is_demo INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_sessions_user_date
                    ON working_sessions(user_id, session_date DESC);

                CREATE TABLE IF NOT EXISTS delivery_orders (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    platform_slug TEXT NOT NULL DEFAULT 'independent',
                    payout_paise INTEGER NOT NULL,
                    pickup_km REAL NOT NULL DEFAULT 0,
                    delivery_km REAL NOT NULL DEFAULT 0,
                    return_km REAL NOT NULL DEFAULT 0,
                    total_km REAL NOT NULL DEFAULT 0,
                    delivery_minutes INTEGER NOT NULL DEFAULT 0,
                    return_minutes INTEGER NOT NULL DEFAULT 0,
                    extra_cost_paise INTEGER NOT NULL DEFAULT 0,
                    operating_cost_paise INTEGER NOT NULL,
                    profit_paise INTEGER NOT NULL,
                    hourly_profit_paise INTEGER,
                    verdict TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_orders_user_created
                    ON delivery_orders(user_id, created_at DESC);

                CREATE TABLE IF NOT EXISTS monthly_reports (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    report_month TEXT NOT NULL,
                    total_gross_paise INTEGER NOT NULL,
                    total_expenses_paise INTEGER NOT NULL,
                    operating_profit_paise INTEGER NOT NULL,
                    net_hourly_paise INTEGER,
                    includes_demo INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_reports_user_month
                    ON monthly_reports(user_id, created_at DESC);

                CREATE TABLE IF NOT EXISTS user_preferences (
                    user_id TEXT PRIMARY KEY,
                    zone_contribution_opt_in INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS zone_contributions (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    city TEXT NOT NULL DEFAULT 'Indore',
                    zone_code TEXT NOT NULL,
                    time_slot TEXT NOT NULL,
                    platform_slug TEXT NOT NULL,
                    vehicle_type TEXT NOT NULL,
                    earnings_paise INTEGER NOT NULL,
                    distance_km REAL NOT NULL,
                    fuel_cost_paise INTEGER NOT NULL,
                    wait_minutes INTEGER NOT NULL,
                    net_hourly_paise INTEGER NOT NULL,
                    contribution_date TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_zone_contrib_lookup
                    ON zone_contributions(city, zone_code, time_slot, platform_slug, vehicle_type);

                CREATE TABLE IF NOT EXISTS active_shifts (
                    user_id TEXT PRIMARY KEY,
                    session_date TEXT NOT NULL,
                    start_time_ist TEXT NOT NULL,
                    odometer_start INTEGER,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS vehicle_snapshots (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    effective_month TEXT NOT NULL,
                    snapshot_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_snapshots_user_month
                    ON vehicle_snapshots(user_id, effective_month DESC);

                CREATE TABLE IF NOT EXISTS notification_preferences (
                    user_id TEXT PRIMARY KEY,
                    enabled INTEGER NOT NULL DEFAULT 0,
                    permission_granted INTEGER NOT NULL DEFAULT 0,
                    reminder_time TEXT NOT NULL DEFAULT '09:00',
                    quiet_start TEXT NOT NULL DEFAULT '22:00',
                    quiet_end TEXT NOT NULL DEFAULT '07:00',
                    subscription_json TEXT NOT NULL DEFAULT '',
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS privacy_preferences (
                    user_id TEXT PRIMARY KEY,
                    analytics_opt_in INTEGER NOT NULL DEFAULT 0,
                    heatmap_opt_in INTEGER NOT NULL DEFAULT 0,
                    voice_opt_in INTEGER NOT NULL DEFAULT 1,
                    sahayak_assisted INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS referral_codes (
                    user_id TEXT PRIMARY KEY,
                    code TEXT NOT NULL UNIQUE,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS referral_redemptions (
                    new_user_id TEXT PRIMARY KEY,
                    referrer_user_id TEXT NOT NULL,
                    code TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS notification_logs (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    sent_date_ist TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    sent_ok INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_notif_user_date
                    ON notification_logs(user_id, sent_date_ist);
                """
            )
            # Safe schema upgrades for existing local SQLite DBs
            for alter_sql in (
                "ALTER TABLE expense_records ADD COLUMN litres REAL NOT NULL DEFAULT 0",
                "ALTER TABLE working_sessions ADD COLUMN distance_source TEXT NOT NULL DEFAULT 'estimated'",
                "ALTER TABLE working_sessions ADD COLUMN start_time_ist TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE working_sessions ADD COLUMN end_time_ist TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE working_sessions ADD COLUMN odometer_start INTEGER",
                "ALTER TABLE working_sessions ADD COLUMN odometer_end INTEGER",
                "ALTER TABLE delivery_orders ADD COLUMN took_order INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE delivery_orders ADD COLUMN actual_profit_paise INTEGER",
            ):
                try:
                    conn.execute(alter_sql)
                except sqlite3.OperationalError:
                    pass
            for slug, name, sort_order in DEFAULT_PLATFORMS:
                conn.execute(
                    """
                    INSERT INTO platforms (id, slug, name, is_active, sort_order)
                    VALUES (?, ?, ?, 1, ?)
                    ON CONFLICT(slug) DO UPDATE SET name = excluded.name, sort_order = excluded.sort_order
                    """,
                    (str(uuid.uuid5(uuid.NAMESPACE_DNS, f"kamaisetu.platform.{slug}")), slug, name, sort_order),
                )

    def list_platforms(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, slug, name, is_active, sort_order FROM platforms WHERE is_active = 1 ORDER BY sort_order ASC"
            ).fetchall()
        return [
            {
                "id": r["id"],
                "slug": r["slug"],
                "name": r["name"],
                "is_active": bool(r["is_active"]),
                "sort_order": r["sort_order"],
            }
            for r in rows
        ]

    def get_or_create_profile(self, user_id: str, email: str = "") -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM rider_profiles WHERE user_id = ?", (user_id,)
            ).fetchone()
            if row is None:
                conn.execute(
                    """
                    INSERT INTO rider_profiles (user_id, email, full_name, city, preferred_language, onboarding_completed, updated_at)
                    VALUES (?, ?, '', 'Indore', 'en', 0, ?)
                    """,
                    (user_id, email, now),
                )
                row = conn.execute(
                    "SELECT * FROM rider_profiles WHERE user_id = ?", (user_id,)
                ).fetchone()
        return {
            "user_id": row["user_id"],
            "email": row["email"],
            "full_name": row["full_name"],
            "city": row["city"],
            "preferred_language": row["preferred_language"],
            "onboarding_completed": bool(row["onboarding_completed"]),
            "updated_at": row["updated_at"],
        }

    def update_profile(
        self,
        user_id: str,
        email: str,
        full_name: str,
        city: str,
        preferred_language: str,
        onboarding_completed: bool | None = None,
    ) -> dict[str, Any]:
        existing = self.get_or_create_profile(user_id, email)
        now = datetime.now(timezone.utc).isoformat()
        next_onboarding = (
            existing["onboarding_completed"]
            if onboarding_completed is None
            else onboarding_completed
        )
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE rider_profiles
                SET email = ?, full_name = ?, city = ?, preferred_language = ?, onboarding_completed = ?, updated_at = ?
                WHERE user_id = ?
                """,
                (
                    email or existing["email"],
                    full_name,
                    city,
                    preferred_language,
                    int(next_onboarding),
                    now,
                    user_id,
                ),
            )
        return self.get_or_create_profile(user_id, email)

    def create_earning(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        record_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO earnings_records (
                    id, user_id, platform_slug, record_date, gross_paise,
                    incentives_paise, bonuses_paise, other_payout_paise,
                    completed_orders, source, is_demo, notes, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record_id,
                    user_id,
                    data["platform_slug"],
                    data["record_date"],
                    data["gross_paise"],
                    data.get("incentives_paise", 0),
                    data.get("bonuses_paise", 0),
                    data.get("other_payout_paise", 0),
                    data.get("completed_orders", 0),
                    data.get("source", "manual"),
                    int(data.get("is_demo", False)),
                    data.get("notes", ""),
                    now,
                    now,
                ),
            )
        return self.get_earning(user_id, record_id)  # type: ignore[return-value]

    def list_earnings(self, user_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM earnings_records WHERE user_id = ? ORDER BY record_date DESC, created_at DESC",
                (user_id,),
            ).fetchall()
        return [self._row_to_earning(r) for r in rows]

    def get_earning(self, user_id: str, record_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM earnings_records WHERE id = ? AND user_id = ?",
                (record_id, user_id),
            ).fetchone()
        return self._row_to_earning(row) if row else None

    def delete_earning(self, user_id: str, record_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM earnings_records WHERE id = ? AND user_id = ?",
                (record_id, user_id),
            )
        return cur.rowcount > 0

    @staticmethod
    def _row_to_earning(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "user_id": row["user_id"],
            "platform_slug": row["platform_slug"],
            "record_date": row["record_date"],
            "gross_paise": row["gross_paise"],
            "incentives_paise": row["incentives_paise"],
            "bonuses_paise": row["bonuses_paise"],
            "other_payout_paise": row["other_payout_paise"],
            "completed_orders": row["completed_orders"],
            "source": row["source"],
            "is_demo": bool(row["is_demo"]),
            "notes": row["notes"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def get_or_create_vehicle(self, user_id: str) -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM vehicle_details WHERE user_id = ?", (user_id,)
            ).fetchone()
            if row is None:
                conn.execute(
                    "INSERT INTO vehicle_details (user_id, updated_at) VALUES (?, ?)",
                    (user_id, now),
                )
                row = conn.execute(
                    "SELECT * FROM vehicle_details WHERE user_id = ?", (user_id,)
                ).fetchone()
        return {
            "user_id": row["user_id"],
            "vehicle_type": row["vehicle_type"],
            "petrol_mileage_km_per_l": row["petrol_mileage_km_per_l"],
            "petrol_price_paise_per_l": row["petrol_price_paise_per_l"],
            "electricity_price_paise_per_kwh": row["electricity_price_paise_per_kwh"],
            "ev_efficiency_km_per_kwh": row["ev_efficiency_km_per_kwh"],
            "daily_working_hours": row["daily_working_hours"],
            "daily_km": row["daily_km"],
            "monthly_maintenance_paise": row["monthly_maintenance_paise"],
            "monthly_mobile_data_paise": row["monthly_mobile_data_paise"],
            "working_days_per_month": row["working_days_per_month"],
            "min_desired_hourly_paise": row["min_desired_hourly_paise"],
            "updated_at": row["updated_at"],
        }

    def upsert_vehicle(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        self.get_or_create_vehicle(user_id)
        if "language" in data:
            self.get_or_create_profile(user_id)
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE vehicle_details
                SET vehicle_type = ?,
                    petrol_mileage_km_per_l = ?,
                    petrol_price_paise_per_l = ?,
                    electricity_price_paise_per_kwh = ?,
                    ev_efficiency_km_per_kwh = ?,
                    daily_working_hours = ?,
                    daily_km = ?,
                    monthly_maintenance_paise = ?,
                    monthly_mobile_data_paise = ?,
                    working_days_per_month = ?,
                    min_desired_hourly_paise = ?,
                    updated_at = ?
                WHERE user_id = ?
                """,
                (
                    data["vehicle_type"],
                    data["petrol_mileage_km_per_l"],
                    data["petrol_price_paise_per_l"],
                    data["electricity_price_paise_per_kwh"],
                    data["ev_efficiency_km_per_kwh"],
                    data["daily_working_hours"],
                    data["daily_km"],
                    data["monthly_maintenance_paise"],
                    data["monthly_mobile_data_paise"],
                    data["working_days_per_month"],
                    data["min_desired_hourly_paise"],
                    now,
                    user_id,
                ),
            )
            if "language" in data:
                conn.execute(
                    """
                    UPDATE rider_profiles
                    SET preferred_language = ?, onboarding_completed = 1, updated_at = ?
                    WHERE user_id = ?
                    """,
                    (data["language"], now, user_id),
                )
        return self.get_or_create_vehicle(user_id)

    def update_earning(self, user_id: str, record_id: str, data: dict[str, Any]) -> dict[str, Any] | None:
        existing = self.get_earning(user_id, record_id)
        if existing is None:
            return None
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE earnings_records
                SET platform_slug = ?,
                    record_date = ?,
                    gross_paise = ?,
                    incentives_paise = ?,
                    bonuses_paise = ?,
                    other_payout_paise = ?,
                    completed_orders = ?,
                    source = 'edited',
                    notes = ?,
                    updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (
                    data["platform_slug"],
                    data["record_date"],
                    data["gross_paise"],
                    data.get("incentives_paise", 0),
                    data.get("bonuses_paise", 0),
                    data.get("other_payout_paise", 0),
                    data.get("completed_orders", 0),
                    data.get("notes", ""),
                    now,
                    record_id,
                    user_id,
                ),
            )
        return self.get_earning(user_id, record_id)

    def create_screenshot(
        self,
        user_id: str,
        file_hash: str,
        image_hash: str,
        mime_type: str,
        file_size_bytes: int,
        temp_path: str | None = None,
    ) -> dict[str, Any]:
        sid = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO uploaded_screenshots (
                    id, user_id, file_hash, image_hash, mime_type, file_size_bytes,
                    ocr_status, keep_image, temp_path, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, 'parsed', 0, ?, ?, ?)
                """,
                (sid, user_id, file_hash, image_hash, mime_type, file_size_bytes, temp_path, now, now),
            )
        return {"id": sid, "file_hash": file_hash, "image_hash": image_hash}

    def find_duplicate_screenshot(self, user_id: str, file_hash: str, image_hash: str) -> list[str]:
        reasons: list[str] = []
        with self._connect() as conn:
            f_match = conn.execute(
                "SELECT id FROM uploaded_screenshots WHERE user_id = ? AND file_hash = ? AND ocr_status = 'confirmed' LIMIT 1",
                (user_id, file_hash),
            ).fetchone()
            i_match = conn.execute(
                "SELECT id FROM uploaded_screenshots WHERE user_id = ? AND image_hash = ? AND ocr_status = 'confirmed' LIMIT 1",
                (user_id, image_hash),
            ).fetchone()
        if f_match:
            reasons.append("file_hash")
        if i_match:
            reasons.append("image_hash")
        return reasons

    def find_duplicate_earning(
        self, user_id: str, platform_slug: str, record_date: str, gross_paise: int
    ) -> bool:
        if gross_paise <= 0:
            return False
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT id FROM earnings_records
                WHERE user_id = ? AND platform_slug = ? AND record_date = ? AND gross_paise = ?
                LIMIT 1
                """,
                (user_id, platform_slug, record_date, gross_paise),
            ).fetchone()
        return row is not None

    def confirm_screenshot(self, user_id: str, screenshot_id: str, keep_image: bool) -> str | None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT temp_path FROM uploaded_screenshots WHERE id = ? AND user_id = ?",
                (screenshot_id, user_id),
            ).fetchone()
            if not row:
                return None
            temp_path = row["temp_path"]
            next_path = temp_path if keep_image else None
            conn.execute(
                """
                UPDATE uploaded_screenshots
                SET ocr_status = 'confirmed', keep_image = ?, temp_path = ?, updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (int(keep_image), next_path, now, screenshot_id, user_id),
            )
        return temp_path if not keep_image else None

    # --- Expenses CRUD ---
    def create_expense(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        eid = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO expense_records (id, user_id, expense_date, category, amount_paise, litres, notes, is_demo, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    eid,
                    user_id,
                    data["expense_date"],
                    data["category"],
                    data["amount_paise"],
                    float(data.get("litres", 0.0) or 0.0),
                    data.get("notes", ""),
                    int(data.get("is_demo", False)),
                    now,
                    now,
                ),
            )
        return self.get_expense(user_id, eid)  # type: ignore[return-value]

    def list_expenses(self, user_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM expense_records WHERE user_id = ? ORDER BY expense_date DESC, created_at DESC",
                (user_id,),
            ).fetchall()
        return [self._row_to_expense(r) for r in rows]

    def get_expense(self, user_id: str, expense_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM expense_records WHERE id = ? AND user_id = ?",
                (expense_id, user_id),
            ).fetchone()
        return self._row_to_expense(row) if row else None

    def update_expense(self, user_id: str, expense_id: str, data: dict[str, Any]) -> dict[str, Any] | None:
        if self.get_expense(user_id, expense_id) is None:
            return None
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE expense_records
                SET expense_date = ?, category = ?, amount_paise = ?, notes = ?, updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (
                    data["expense_date"],
                    data["category"],
                    data["amount_paise"],
                    data.get("notes", ""),
                    now,
                    expense_id,
                    user_id,
                ),
            )
        return self.get_expense(user_id, expense_id)

    def delete_expense(self, user_id: str, expense_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM expense_records WHERE id = ? AND user_id = ?",
                (expense_id, user_id),
            )
        return cur.rowcount > 0

    @staticmethod
    def _row_to_expense(row: sqlite3.Row) -> dict[str, Any]:
        keys = row.keys()
        return {
            "id": row["id"],
            "user_id": row["user_id"],
            "expense_date": row["expense_date"],
            "category": row["category"],
            "amount_paise": row["amount_paise"],
            "litres": float(row["litres"]) if "litres" in keys and row["litres"] is not None else 0.0,
            "notes": row["notes"],
            "is_demo": bool(row["is_demo"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    # --- Working Sessions CRUD ---
    def create_session(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        sid = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO working_sessions (
                    id, user_id, session_date, online_minutes, active_minutes,
                    restaurant_wait_minutes, dark_store_wait_minutes, travel_without_order_minutes,
                    work_km, empty_return_km, distance_source, start_time_ist, end_time_ist,
                    odometer_start, odometer_end, is_demo, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    sid,
                    user_id,
                    data["session_date"],
                    data["online_minutes"],
                    data.get("active_minutes", 0),
                    data.get("restaurant_wait_minutes", 0),
                    data.get("dark_store_wait_minutes", 0),
                    data.get("travel_without_order_minutes", 0),
                    data.get("work_km", 0.0),
                    data.get("empty_return_km", 0.0),
                    data.get("distance_source", "estimated"),
                    data.get("start_time_ist", ""),
                    data.get("end_time_ist", ""),
                    data.get("odometer_start"),
                    data.get("odometer_end"),
                    int(data.get("is_demo", False)),
                    now,
                    now,
                ),
            )
        return self.get_session(user_id, sid)  # type: ignore[return-value]

    def list_sessions(self, user_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM working_sessions WHERE user_id = ? ORDER BY session_date DESC, created_at DESC",
                (user_id,),
            ).fetchall()
        return [self._row_to_session(r) for r in rows]

    def get_session(self, user_id: str, session_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM working_sessions WHERE id = ? AND user_id = ?",
                (session_id, user_id),
            ).fetchone()
        return self._row_to_session(row) if row else None

    def delete_session(self, user_id: str, session_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM working_sessions WHERE id = ? AND user_id = ?",
                (session_id, user_id),
            )
        return cur.rowcount > 0

    @staticmethod
    def _row_to_session(row: sqlite3.Row) -> dict[str, Any]:
        keys = row.keys()
        return {
            "id": row["id"],
            "user_id": row["user_id"],
            "session_date": row["session_date"],
            "online_minutes": row["online_minutes"],
            "active_minutes": row["active_minutes"],
            "restaurant_wait_minutes": row["restaurant_wait_minutes"],
            "dark_store_wait_minutes": row["dark_store_wait_minutes"],
            "travel_without_order_minutes": row["travel_without_order_minutes"],
            "work_km": row["work_km"],
            "empty_return_km": row["empty_return_km"],
            "distance_source": row["distance_source"] if "distance_source" in keys else "estimated",
            "start_time_ist": row["start_time_ist"] if "start_time_ist" in keys else "",
            "end_time_ist": row["end_time_ist"] if "end_time_ist" in keys else "",
            "odometer_start": row["odometer_start"] if "odometer_start" in keys else None,
            "odometer_end": row["odometer_end"] if "odometer_end" in keys else None,
            "is_demo": bool(row["is_demo"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    # --- Demo Data Management ---
    def clear_demo_data(self, user_id: str) -> int:
        deleted = 0
        with self._connect() as conn:
            for table in ("earnings_records", "expense_records", "working_sessions"):
                cur = conn.execute(
                    f"DELETE FROM {table} WHERE user_id = ? AND is_demo = 1",
                    (user_id,),
                )
                deleted += cur.rowcount
        return deleted

    # --- Delivery Orders (Order Check History) ---
    def create_order_check(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        oid = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO delivery_orders (
                    id, user_id, platform_slug, payout_paise, pickup_km, delivery_km,
                    return_km, total_km, delivery_minutes, return_minutes,
                    extra_cost_paise, operating_cost_paise, profit_paise,
                    hourly_profit_paise, verdict, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    oid,
                    user_id,
                    data.get("platform_slug", "independent"),
                    data["payout_paise"],
                    data["pickup_km"],
                    data["delivery_km"],
                    data["return_km"],
                    data["total_km"],
                    data["delivery_minutes"],
                    data["return_minutes"],
                    data["extra_cost_paise"],
                    data["operating_cost_paise"],
                    data["profit_paise"],
                    data.get("hourly_profit_paise"),
                    data["verdict"],
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM delivery_orders WHERE id = ?", (oid,)).fetchone()
        return dict(row)

    def list_order_checks(self, user_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM delivery_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
                (user_id,),
            ).fetchall()
        return [dict(r) for r in rows]

    def delete_order_check(self, user_id: str, order_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM delivery_orders WHERE id = ? AND user_id = ?",
                (order_id, user_id),
            )
        return cur.rowcount > 0

    # --- Monthly Reports History ---
    def create_monthly_report(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        rid = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO monthly_reports (
                    id, user_id, report_month, total_gross_paise, total_expenses_paise,
                    operating_profit_paise, net_hourly_paise, includes_demo, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    rid,
                    user_id,
                    data["report_month"],
                    data["total_gross_paise"],
                    data["total_expenses_paise"],
                    data["operating_profit_paise"],
                    data.get("net_hourly_paise"),
                    int(data.get("includes_demo", False)),
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM monthly_reports WHERE id = ?", (rid,)).fetchone()
        res = dict(row)
        res["includes_demo"] = bool(res["includes_demo"])
        return res

    def list_monthly_reports(self, user_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM monthly_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 30",
                (user_id,),
            ).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            d["includes_demo"] = bool(d["includes_demo"])
            out.append(d)
        return out

    # --- Heatmap Consent & Coarse Zone Contributions ---
    def get_zone_consent(self, user_id: str) -> bool:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT zone_contribution_opt_in FROM user_preferences WHERE user_id = ?",
                (user_id,),
            ).fetchone()
        return bool(row["zone_contribution_opt_in"]) if row else False

    def set_zone_consent(self, user_id: str, opt_in: bool) -> bool:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO user_preferences (user_id, zone_contribution_opt_in, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    zone_contribution_opt_in = excluded.zone_contribution_opt_in,
                    updated_at = excluded.updated_at
                """,
                (user_id, int(opt_in), now),
            )
        return opt_in

    def add_zone_contribution(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        cid = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO zone_contributions (
                    id, user_id, city, zone_code, time_slot, platform_slug, vehicle_type,
                    earnings_paise, distance_km, fuel_cost_paise, wait_minutes,
                    net_hourly_paise, contribution_date, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    cid,
                    user_id,
                    data.get("city", "Indore"),
                    data["zone_code"],
                    data["time_slot"],
                    data["platform_slug"],
                    data["vehicle_type"],
                    data["earnings_paise"],
                    data["distance_km"],
                    data["fuel_cost_paise"],
                    data["wait_minutes"],
                    data["net_hourly_paise"],
                    data["contribution_date"],
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM zone_contributions WHERE id = ?", (cid,)).fetchone()
        return dict(row)

    def delete_user_zone_contributions(self, user_id: str) -> int:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM zone_contributions WHERE user_id = ?", (user_id,))
        self.set_zone_consent(user_id, False)
        return cur.rowcount

    def export_user_data(self, user_id: str) -> dict[str, Any]:
        return {
            "profile": self.get_or_create_profile(user_id),
            "vehicle": self.get_or_create_vehicle(user_id),
            "earnings": self.list_earnings(user_id),
            "expenses": self.list_expenses(user_id),
            "sessions": self.list_sessions(user_id),
            "order_checks": self.list_order_checks(user_id),
            "monthly_reports": self.list_monthly_reports(user_id),
            "zone_contribution_opt_in": self.get_zone_consent(user_id),
        }

    def delete_all_user_data(self, user_id: str) -> int:
        total_deleted = 0
        tables = (
            "earnings_records",
            "uploaded_screenshots",
            "expense_records",
            "working_sessions",
            "delivery_orders",
            "monthly_reports",
            "zone_contributions",
            "vehicle_details",
            "rider_profiles",
            "user_preferences",
        )
        with self._connect() as conn:
            for tbl in tables:
                cur = conn.execute(f"DELETE FROM {tbl} WHERE user_id = ?", (user_id,))
                total_deleted += cur.rowcount
            conn.execute("DELETE FROM active_shifts WHERE user_id = ?", (user_id,))
            conn.execute("DELETE FROM vehicle_snapshots WHERE user_id = ?", (user_id,))
        return total_deleted

    # --- Active Shifts & Monthly Snapshots (Prompt 17) ---
    def get_active_shift(self, user_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM active_shifts WHERE user_id = ?", (user_id,)
            ).fetchone()
        return dict(row) if row else None

    def start_active_shift(
        self, user_id: str, session_date: str, start_time_ist: str, odometer_start: int | None
    ) -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO active_shifts (user_id, session_date, start_time_ist, odometer_start, created_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    session_date = excluded.session_date,
                    start_time_ist = excluded.start_time_ist,
                    odometer_start = excluded.odometer_start,
                    created_at = excluded.created_at
                """,
                (user_id, session_date, start_time_ist, odometer_start, now),
            )
        return self.get_active_shift(user_id)  # type: ignore[return-value]

    def clear_active_shift(self, user_id: str) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM active_shifts WHERE user_id = ?", (user_id,))

    def update_session_times(
        self, user_id: str, session_id: str, start_time_ist: str, end_time_ist: str, online_minutes: int, session_date: str
    ) -> dict[str, Any] | None:
        if self.get_session(user_id, session_id) is None:
            return None
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE working_sessions
                SET session_date = ?, start_time_ist = ?, end_time_ist = ?, online_minutes = ?, updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (session_date, start_time_ist, end_time_ist, online_minutes, now, session_id, user_id),
            )
        return self.get_session(user_id, session_id)

    def save_vehicle_snapshot(self, user_id: str, effective_month: str, snapshot: dict[str, Any]) -> dict[str, Any]:
        import json
        sid = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO vehicle_snapshots (id, user_id, effective_month, snapshot_json, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (sid, user_id, effective_month, json.dumps(snapshot), now),
            )
        return {"id": sid, "effective_month": effective_month, "snapshot": snapshot, "created_at": now}

    def list_vehicle_snapshots(self, user_id: str) -> list[dict[str, Any]]:
        import json
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM vehicle_snapshots WHERE user_id = ? ORDER BY created_at DESC",
                (user_id,),
            ).fetchall()
        return [
            {
                "id": r["id"],
                "effective_month": r["effective_month"],
                "snapshot": json.loads(r["snapshot_json"]),
                "created_at": r["created_at"],
            }
            for r in rows
        ]

    # --- Order Outcome & Notification Preferences (Prompt 20) ---
    def mark_order_outcome(
        self, user_id: str, order_id: str, took_order: bool, actual_profit_paise: int | None
    ) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM delivery_orders WHERE id = ? AND user_id = ?",
                (order_id, user_id),
            ).fetchone()
            if not row:
                return None
            conn.execute(
                """
                UPDATE delivery_orders
                SET took_order = ?, actual_profit_paise = ?
                WHERE id = ? AND user_id = ?
                """,
                (int(took_order), actual_profit_paise, order_id, user_id),
            )
            updated = conn.execute("SELECT * FROM delivery_orders WHERE id = ?", (order_id,)).fetchone()
        return dict(updated)

    def get_notification_prefs(self, user_id: str) -> dict[str, Any]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM notification_preferences WHERE user_id = ?", (user_id,)
            ).fetchone()
        if not row:
            return {
                "user_id": user_id,
                "enabled": False,
                "permission_granted": False,
                "reminder_time": "09:00",
                "quiet_start": "22:00",
                "quiet_end": "07:00",
            }
        return {
            "user_id": row["user_id"],
            "enabled": bool(row["enabled"]),
            "permission_granted": bool(row["permission_granted"]),
            "reminder_time": row["reminder_time"],
            "quiet_start": row["quiet_start"],
            "quiet_end": row["quiet_end"],
        }

    def save_notification_prefs(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO notification_preferences (
                    user_id, enabled, permission_granted, reminder_time, quiet_start, quiet_end, subscription_json, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    enabled = excluded.enabled,
                    permission_granted = excluded.permission_granted,
                    reminder_time = excluded.reminder_time,
                    quiet_start = excluded.quiet_start,
                    quiet_end = excluded.quiet_end,
                    subscription_json = excluded.subscription_json,
                    updated_at = excluded.updated_at
                """,
                (
                    user_id,
                    int(data.get("enabled", False)),
                    int(data.get("permission_granted", False)),
                    data.get("reminder_time", "09:00"),
                    data.get("quiet_start", "22:00"),
                    data.get("quiet_end", "07:00"),
                    data.get("subscription_json", ""),
                    now,
                ),
            )
        return self.get_notification_prefs(user_id)

    def count_notifications_today(self, user_id: str, date_ist: str) -> int:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM notification_logs WHERE user_id = ? AND sent_date_ist = ? AND sent_ok = 1",
                (user_id, date_ist),
            ).fetchone()
        return int(row["cnt"]) if row else 0

    def log_notification(self, user_id: str, date_ist: str, kind: str, sent_ok: bool) -> None:
        nid = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO notification_logs (id, user_id, sent_date_ist, kind, sent_ok, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (nid, user_id, date_ist, kind, int(sent_ok), now),
            )

    def get_real_zone_aggregates(
        self,
        *,
        city: str = "Indore",
        platform: str = "all",
        time_slot: str = "all",
        vehicle_type: str = "all",
        date_filter: str = "",
    ) -> list[dict[str, Any]]:
        clauses = ["city = ?"]
        params: list[Any] = [city]
        if platform != "all":
            clauses.append("platform_slug = ?")
            params.append(platform)
        if time_slot != "all":
            clauses.append("time_slot = ?")
            params.append(time_slot)
        if vehicle_type != "all":
            clauses.append("vehicle_type = ?")
            params.append(vehicle_type)
        if date_filter:
            clauses.append("contribution_date = ?")
            params.append(date_filter)

        where_sql = " AND ".join(clauses)
        with self._connect() as conn:
            rows = conn.execute(
                f"""
                SELECT
                    zone_code,
                    COUNT(*) AS observation_count,
                    COUNT(DISTINCT user_id) AS distinct_rider_count,
                    ROUND(AVG(earnings_paise)) AS avg_earnings_paise,
                    ROUND(AVG(distance_km), 1) AS avg_distance_km,
                    ROUND(AVG(fuel_cost_paise)) AS avg_fuel_cost_paise,
                    ROUND(AVG(wait_minutes), 1) AS avg_wait_minutes,
                    ROUND(AVG(net_hourly_paise)) AS avg_net_hourly_paise
                FROM zone_contributions
                WHERE {where_sql}
                GROUP BY zone_code
                """,
                params,
            ).fetchall()

        results: list[dict[str, Any]] = []
        for r in rows:
            obs = int(r["observation_count"])
            riders = int(r["distinct_rider_count"])
            # Privacy threshold: >= 20 observations from >= 5 distinct riders
            if obs >= 20 and riders >= 5:
                results.append(
                    {
                        "zone_code": r["zone_code"],
                        "real_stats_available": True,
                        "observation_count": obs,
                        "distinct_rider_count": riders,
                        "avg_earnings_paise": int(r["avg_earnings_paise"]),
                        "avg_distance_km": float(r["avg_distance_km"]),
                        "avg_fuel_cost_paise": int(r["avg_fuel_cost_paise"]),
                        "avg_wait_minutes": float(r["avg_wait_minutes"]),
                        "avg_net_hourly_paise": int(r["avg_net_hourly_paise"]),
                    }
                )
            else:
                results.append(
                    {
                        "zone_code": r["zone_code"],
                        "real_stats_available": False,
                        "observation_count": obs,
                        "distinct_rider_count": riders,
                        "avg_earnings_paise": None,
                        "avg_distance_km": None,
                        "avg_fuel_cost_paise": None,
                        "avg_wait_minutes": None,
                        "avg_net_hourly_paise": None,
                    }
                )
        return results

    # --- Privacy Centre & Referrals (Prompt 22) ---
    def get_privacy_preferences(self, user_id: str) -> dict[str, Any]:
        heatmap_opt_in = self.get_zone_consent(user_id)
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM privacy_preferences WHERE user_id = ?",
                (user_id,),
            ).fetchone()
        if not row:
            return {
                "analytics_opt_in": False,
                "heatmap_opt_in": heatmap_opt_in,
                "voice_opt_in": True,
                "sahayak_assisted": False,
            }
        return {
            "analytics_opt_in": bool(row["analytics_opt_in"]),
            "heatmap_opt_in": heatmap_opt_in,
            "voice_opt_in": bool(row["voice_opt_in"]),
            "sahayak_assisted": bool(row["sahayak_assisted"]),
        }

    def update_privacy_preferences(
        self,
        user_id: str,
        *,
        analytics_opt_in: bool | None = None,
        heatmap_opt_in: bool | None = None,
        voice_opt_in: bool | None = None,
        sahayak_assisted: bool | None = None,
    ) -> dict[str, Any]:
        current = self.get_privacy_preferences(user_id)
        a_opt = current["analytics_opt_in"] if analytics_opt_in is None else bool(analytics_opt_in)
        h_opt = current["heatmap_opt_in"] if heatmap_opt_in is None else bool(heatmap_opt_in)
        v_opt = current["voice_opt_in"] if voice_opt_in is None else bool(voice_opt_in)
        s_opt = current["sahayak_assisted"] if sahayak_assisted is None else bool(sahayak_assisted)
        now = datetime.now(timezone.utc).isoformat()
        self.set_zone_consent(user_id, h_opt)
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO privacy_preferences (user_id, analytics_opt_in, heatmap_opt_in, voice_opt_in, sahayak_assisted, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    analytics_opt_in = excluded.analytics_opt_in,
                    heatmap_opt_in = excluded.heatmap_opt_in,
                    voice_opt_in = excluded.voice_opt_in,
                    sahayak_assisted = excluded.sahayak_assisted,
                    updated_at = excluded.updated_at
                """,
                (user_id, int(a_opt), int(h_opt), int(v_opt), int(s_opt), now),
            )
        return self.get_privacy_preferences(user_id)

    def get_or_create_referral_code(self, user_id: str) -> str:
        import hashlib
        with self._connect() as conn:
            row = conn.execute(
                "SELECT code FROM referral_codes WHERE user_id = ?",
                (user_id,),
            ).fetchone()
            if row:
                return str(row["code"])
            digest = hashlib.sha256(user_id.encode("utf-8")).hexdigest()[:6].upper()
            code = f"KS-{digest}"
            now = datetime.now(timezone.utc).isoformat()
            conn.execute(
                "INSERT OR IGNORE INTO referral_codes (user_id, code, created_at) VALUES (?, ?, ?)",
                (user_id, code, now),
            )
            return code

    def get_referral_stats(self, user_id: str) -> dict[str, Any]:
        code = self.get_or_create_referral_code(user_id)
        with self._connect() as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM referral_redemptions WHERE referrer_user_id = ?",
                (user_id,),
            ).fetchone()
            redeemed_row = conn.execute(
                "SELECT code FROM referral_redemptions WHERE new_user_id = ?",
                (user_id,),
            ).fetchone()
        return {
            "code": code,
            "friends_joined": int(row["cnt"]) if row else 0,
            "already_redeemed_code": str(redeemed_row["code"]) if redeemed_row else None,
        }

    def redeem_referral_code(self, new_user_id: str, code: str) -> tuple[bool, str]:
        cleaned = code.strip().upper()
        if not cleaned:
            return False, "Please enter a valid invite code."
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT code FROM referral_redemptions WHERE new_user_id = ?",
                (new_user_id,),
            ).fetchone()
            if existing:
                return False, "This account has already used a referral code."
            ref = conn.execute(
                "SELECT user_id FROM referral_codes WHERE code = ?",
                (cleaned,),
            ).fetchone()
            if not ref:
                return False, "Invite code not found."
            referrer_id = str(ref["user_id"])
            if referrer_id == new_user_id:
                return False, "You cannot use your own referral code."
            now = datetime.now(timezone.utc).isoformat()
            conn.execute(
                "INSERT INTO referral_redemptions (new_user_id, referrer_user_id, code, created_at) VALUES (?, ?, ?, ?)",
                (new_user_id, referrer_id, cleaned, now),
            )
        return True, "Referral recorded!"


repo = LocalRepository()
