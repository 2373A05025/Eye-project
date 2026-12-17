"""
EyeGuard AI: Database Manager Module
Handles SQLite connection, schema migrations, user CRUD, sessions, streaks,
Eye Coins, Rewards, Scratch Cards, Badges, Telemetry logging, and Wellness Reports.
"""

import sqlite3
import os
import json
import random
import urllib.parse
from datetime import datetime, date, timedelta
from werkzeug.security import generate_password_hash, check_password_hash

DEFAULT_DB_PATH = os.path.join(os.path.dirname(__file__), 'eyeguard.db')
_env_db_path = os.environ.get('DATABASE_PATH')
if _env_db_path:
    if os.path.isabs(_env_db_path):
        DB_PATH = _env_db_path
    else:
        _project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
        DB_PATH = os.path.abspath(os.path.join(_project_root, _env_db_path))
else:
    DB_PATH = DEFAULT_DB_PATH

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), 'schema.sql')


def get_db_connection():
    """Establishes SQLite connection with row factory, foreign keys, and 30s busy timeout enabled."""
    db_dir = os.path.dirname(DB_PATH)
    if db_dir:
        os.makedirs(db_dir, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=30.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 30000")
    return conn


def init_db():
    """Initializes tables from schema.sql and performs idempotent schema migrations & seeding."""
    conn = get_db_connection()
    try:
        try:
            conn.execute("PRAGMA journal_mode = WAL")
            conn.execute("PRAGMA synchronous = NORMAL")
        except sqlite3.OperationalError:
            pass

        with open(SCHEMA_PATH, 'r', encoding='utf-8') as f:
            conn.executescript(f.read())

        cursor = conn.cursor()

        # Migration: Add eye_coins, applied_theme, applied_frame columns to users if not exists
        cursor.execute("PRAGMA table_info(users)")
        u_cols = [col['name'] for col in cursor.fetchall()]
        if 'eye_coins' not in u_cols:
            cursor.execute("ALTER TABLE users ADD COLUMN eye_coins INTEGER DEFAULT 100")
        if 'applied_theme' not in u_cols:
            cursor.execute("ALTER TABLE users ADD COLUMN applied_theme TEXT DEFAULT 'default'")
        if 'applied_frame' not in u_cols:
            cursor.execute("ALTER TABLE users ADD COLUMN applied_frame TEXT DEFAULT 'default'")
        conn.commit()

        # Migration: Add is_active column to screen_sessions if not exists
        cursor.execute("PRAGMA table_info(screen_sessions)")
        session_cols = [col['name'] for col in cursor.fetchall()]
        if 'is_active' not in session_cols:
            cursor.execute("ALTER TABLE screen_sessions ADD COLUMN is_active INTEGER DEFAULT 0")
            conn.commit()

        # Migration: Add coins_awarded column to user_badges if not exists
        cursor.execute("PRAGMA table_info(user_badges)")
        badge_cols = [col['name'] for col in cursor.fetchall()]
        if 'coins_awarded' not in badge_cols:
            cursor.execute("ALTER TABLE user_badges ADD COLUMN coins_awarded INTEGER DEFAULT 0")
            conn.commit()

        # Migration: Add applied column to user_rewards if not exists
        cursor.execute("PRAGMA table_info(user_rewards)")
        ur_cols = [col['name'] for col in cursor.fetchall()]
        if 'applied' not in ur_cols:
            cursor.execute("ALTER TABLE user_rewards ADD COLUMN applied INTEGER DEFAULT 0")
            conn.commit()

        # Migration: Add code column to rewards if not exists
        cursor.execute("PRAGMA table_info(rewards)")
        r_cols = [col['name'] for col in cursor.fetchall()]
        if 'code' not in r_cols:
            cursor.execute("ALTER TABLE rewards ADD COLUMN code TEXT DEFAULT ''")
            conn.commit()

        # Migration: Add extra_settings_json column to user_settings if not exists
        cursor.execute("PRAGMA table_info(user_settings)")
        us_cols = [col['name'] for col in cursor.fetchall()]
        if 'extra_settings_json' not in us_cols:
            cursor.execute("ALTER TABLE user_settings ADD COLUMN extra_settings_json TEXT DEFAULT '{}'")
            conn.commit()

        # Migration: Create comfort_risk_logs table if not exists
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS comfort_risk_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                session_id INTEGER,
                risk_level TEXT NOT NULL,
                risk_score INTEGER NOT NULL,
                primary_reason TEXT NOT NULL,
                contributing_factors_json TEXT,
                logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)

        # Migration: Create user_progress table if not exists
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS user_progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE,
                xp INTEGER DEFAULT 0,
                level INTEGER DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_user_progress_user ON user_progress(user_id)")

        # Migration: Create daily_missions table if not exists
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS daily_missions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                mission_type TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                target INTEGER NOT NULL,
                progress INTEGER DEFAULT 0,
                reward_coins INTEGER DEFAULT 20,
                reward_xp INTEGER DEFAULT 20,
                completed INTEGER DEFAULT 0,
                mission_date DATE NOT NULL,
                completed_at TIMESTAMP,
                UNIQUE(user_id, mission_type, mission_date),
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_daily_missions_user_date ON daily_missions(user_id, mission_date)")

        # Migration: Create xp_transactions table if not exists
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS xp_transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                amount INTEGER NOT NULL,
                source TEXT NOT NULL,
                description TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_xp_tx_user ON xp_transactions(user_id, created_at)")
        conn.commit()

        # Seed default catalog rewards only when empty (preserves existing reward IDs & user purchases)
        cursor.execute("SELECT COUNT(*) as count FROM rewards")
        if cursor.fetchone()['count'] == 0:
            default_rewards = [
                ("Aurora Theme", "Premium northern lights deep indigo & emerald glow theme.", 500, "theme", "Sparkles", "theme_aurora"),
                ("Ocean Theme", "Calming deep oceanic blue & cyan water theme.", 500, "theme", "Droplets", "theme_ocean"),
                ("Sunset Theme", "Warm evening twilight amber & rose relaxation theme.", 500, "theme", "Sun", "theme_sunset"),
                ("Streak Flame Frame", "Fiery animated flame profile avatar border.", 300, "profile_frame", "Flame", "frame_streak"),
                ("Golden Profile Frame", "Luminous polished gold prestige avatar ring.", 400, "profile_frame", "Star", "frame_golden"),
                ("Diamond Profile Frame", "Brilliant crystalline diamond avatar border.", 750, "profile_frame", "ShieldCheck", "frame_diamond"),
                ("Vision Master Frame", "Royal crown avatar frame for eye wellness leaders.", 1000, "profile_frame", "Trophy", "frame_vision_master"),
                ("Champion Badge Frame", "Ultimate B.Tech Champion golden achievement frame.", 1200, "frame", "Award", "frame_champion")
            ]
            cursor.executemany("""
                INSERT INTO rewards (title, description, coin_cost, category, icon, code)
                VALUES (?, ?, ?, ?, ?, ?)
            """, default_rewards)
            conn.commit()

        # Seed default user if not exists
        cursor.execute("SELECT id FROM users WHERE email = ?", ('alex.rivera@university.edu',))
        if not cursor.fetchone():
            hashed_pw = generate_password_hash('eyeguard123')
            cursor.execute("""
                INSERT INTO users (name, email, password_hash, role, target_daily_screen_minutes, wears_glasses, eye_conditions_notes, eye_coins)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, ('Alex Rivera', 'alex.rivera@university.edu', hashed_pw, 'B.Tech CSE Student', 360, 1, 'Mild digital eye strain in evenings', 240))
            user_id = cursor.lastrowid

            cursor.execute("""
                INSERT INTO user_settings (user_id, break_interval_minutes, break_duration_seconds, distance_threshold_ratio, distance_audio_alert)
                VALUES (?, 20, 20, 0.32, 1)
            """, (user_id,))

            today_str = date.today().isoformat()
            cursor.execute("""
                INSERT INTO streaks (user_id, current_streak, longest_streak, last_completed_date)
                VALUES (?, 5, 7, ?)
            """, (user_id, today_str))

            for i in range(7, 0, -1):
                s_date = (date.today() - timedelta(days=i)).isoformat()
                cursor.execute("""
                    INSERT INTO screen_sessions (user_id, start_time, end_time, duration_minutes, breaks_taken, distance_warnings_count, average_blink_rate, wellness_score, session_date)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (user_id, f"{s_date} 09:00:00", f"{s_date} 17:00:00", 320 + i * 15, 10 - (i % 3), 4 + (i % 5), 14.5 + (i * 0.2), 82 + (i % 10), s_date))

            default_badges = [
                (user_id, 'streak-7', '7-Day Eye Guardian', 'Maintained 7 consecutive days of eye care habits', 'Flame'),
                (user_id, 'break-master', '20-20-20 Champion', 'Regularly rested eyes every 20 minutes', 'Award'),
                (user_id, 'distance-pro', 'Ergonomic Pro', 'Kept 50-70cm distance during focus work', 'ShieldCheck'),
                (user_id, 'water-hero', 'Hydration Hero', 'Kept tear-film moisture optimal with water logs', 'Sparkles'),
            ]
            cursor.executemany("""
                INSERT OR IGNORE INTO user_badges (user_id, badge_id, badge_name, badge_description, badge_icon)
                VALUES (?, ?, ?, ?, ?)
            """, default_badges)

            cursor.execute("""
                INSERT INTO user_scratch_cards (user_id, coins_won, is_scratched)
                VALUES (?, 50, 0)
            """, (user_id,))

            conn.commit()
    finally:
        conn.close()


# ---------------- USER AUTHENTICATION ---------------- #

def register_user(name, email, password, target_screen_mins=480, wears_glasses=False, role='User'):
    """Registers a new user with hashed password and initial Eye Coins."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        pw_hash = generate_password_hash(password)
        cursor.execute("""
            INSERT INTO users (name, email, password_hash, role, target_daily_screen_minutes, wears_glasses, eye_coins)
            VALUES (?, ?, ?, ?, ?, ?, 100)
        """, (name, email, pw_hash, role, target_screen_mins, 1 if wears_glasses else 0))
        user_id = cursor.lastrowid

        cursor.execute("INSERT INTO user_settings (user_id) VALUES (?)", (user_id,))
        cursor.execute("INSERT INTO streaks (user_id, current_streak, longest_streak) VALUES (?, 0, 0)", (user_id,))
        
        # Award welcome badge
        cursor.execute("""
            INSERT OR IGNORE INTO user_badges (user_id, badge_id, badge_name, badge_description, badge_icon)
            VALUES (?, 'welcome', 'Eye Care Pioneer', 'Joined EyeGuard AI for smart vision wellness', 'Sparkles')
        """, (user_id,))

        conn.commit()
        return {'success': True, 'user_id': user_id}
    except sqlite3.IntegrityError:
        return {'success': False, 'error': 'Email already registered'}
    finally:
        conn.close()


def authenticate_user(email, password):
    """Authenticates email & password against stored hash (case-insensitive email)."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM users WHERE LOWER(email) = LOWER(?)", (email,))
        user = cursor.fetchone()
        if user and check_password_hash(user['password_hash'], password):
            return dict(user)
        return None
    finally:
        conn.close()


def get_user_by_id(user_id):
    """Fetches user details by primary key with fallback avatar URL and camelCase aliases."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT id, name, email, role, avatar, target_daily_screen_minutes,
                   wears_glasses, eye_conditions_notes, eye_coins, created_at,
                   applied_theme, applied_frame
            FROM users WHERE id = ?
        """, (user_id,))
        user = cursor.fetchone()
    finally:
        conn.close()
    if not user:
        return None
    d = dict(user)
    if not d.get('avatar'):
        name_encoded = urllib.parse.quote_plus(d.get('name') or 'User')
        d['avatar'] = f"https://ui-avatars.com/api/?name={name_encoded}&background=0D9488&color=fff&bold=true"
    # Provide camelCase fields alongside snake_case so both Python and React clients match cleanly
    d['targetDailyScreenMinutes'] = d.get('target_daily_screen_minutes') or 480
    d['wearsGlasses'] = bool(d.get('wears_glasses', 0))
    d['eyeConditionsNotes'] = d.get('eye_conditions_notes') or ''
    d['eyeCoins'] = d.get('eye_coins') if d.get('eye_coins') is not None else 100
    d['createdAt'] = d.get('created_at') or ''
    d['appliedTheme'] = d.get('applied_theme') or 'default'
    d['appliedFrame'] = d.get('applied_frame') or 'default'
    return d


def update_user_profile(user_id, name=None, target_screen_mins=None, wears_glasses=None, notes=None, role=None):
    """Updates user profile information."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE users
            SET name = COALESCE(?, name),
                target_daily_screen_minutes = COALESCE(?, target_daily_screen_minutes),
                wears_glasses = COALESCE(?, wears_glasses),
                eye_conditions_notes = COALESCE(?, eye_conditions_notes),
                role = COALESCE(?, role)
            WHERE id = ?
        """, (
            name,
            int(target_screen_mins) if target_screen_mins is not None else None,
            1 if wears_glasses else (0 if wears_glasses is not None else None),
            notes,
            role,
            user_id,
        ))
        conn.commit()
    finally:
        conn.close()
    return get_user_by_id(user_id)


def get_user_settings(user_id):
    """Fetches user ergonomic & notification settings from SQLite (creating defaults if missing)."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM user_settings WHERE user_id = ?", (user_id,))
        row = cursor.fetchone()
        if not row:
            cursor.execute("INSERT OR IGNORE INTO user_settings (user_id) VALUES (?)", (user_id,))
            conn.commit()
            cursor.execute("SELECT * FROM user_settings WHERE user_id = ?", (user_id,))
            row = cursor.fetchone()
    finally:
        conn.close()

    if not row:
        return {
            'userId': user_id,
            'breakIntervalMinutes': 20,
            'breakDurationSeconds': 20,
            'distanceThresholdRatio': 0.32,
            'distanceAudioAlert': True,
            'blinkLowAlert': True,
            'waterReminderIntervalMinutes': 60,
            'soundVolume': 75,
            'eyeRelaxTheme': 'forest-calm',
        }

    r = dict(row)
    extra = {}
    if r.get('extra_settings_json'):
        try:
            extra = json.loads(r['extra_settings_json']) or {}
        except (ValueError, TypeError):
            extra = {}

    merged = {
        'userId': user_id,
        'breakIntervalMinutes': r.get('break_interval_minutes', 20),
        'breakDurationSeconds': r.get('break_duration_seconds', 20),
        'distanceThresholdRatio': r.get('distance_threshold_ratio', 0.32),
        'distanceAudioAlert': bool(r.get('distance_audio_alert', 1)),
        'blinkLowAlert': bool(r.get('blink_low_alert', 1)),
        'waterReminderIntervalMinutes': r.get('water_reminder_interval_minutes', 60),
        'soundVolume': r.get('sound_volume', 75),
        'eyeRelaxTheme': r.get('eye_relax_theme', 'forest-calm'),
    }
    for k, v in extra.items():
        if k not in merged:
            merged[k] = v
    return merged


def update_user_settings(user_id, settings_dict):
    """Persists user ergonomic, audio, and notification settings to SQLite."""
    current = get_user_settings(user_id)
    updated = {**current, **(settings_dict or {}), 'userId': user_id}

    core_keys = {
        'userId', 'breakIntervalMinutes', 'breakDurationSeconds',
        'distanceThresholdRatio', 'distanceAudioAlert', 'blinkLowAlert',
        'waterReminderIntervalMinutes', 'soundVolume', 'eyeRelaxTheme',
    }
    extra = {k: v for k, v in updated.items() if k not in core_keys}

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO user_settings (
                user_id, break_interval_minutes, break_duration_seconds,
                distance_threshold_ratio, distance_audio_alert, blink_low_alert,
                water_reminder_interval_minutes, sound_volume, eye_relax_theme,
                extra_settings_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                break_interval_minutes = excluded.break_interval_minutes,
                break_duration_seconds = excluded.break_duration_seconds,
                distance_threshold_ratio = excluded.distance_threshold_ratio,
                distance_audio_alert = excluded.distance_audio_alert,
                blink_low_alert = excluded.blink_low_alert,
                water_reminder_interval_minutes = excluded.water_reminder_interval_minutes,
                sound_volume = excluded.sound_volume,
                eye_relax_theme = excluded.eye_relax_theme,
                extra_settings_json = excluded.extra_settings_json
        """, (
            user_id,
            max(5, min(120, int(updated['breakIntervalMinutes']))),
            max(5, min(300, int(updated['breakDurationSeconds']))),
            max(0.20, min(0.50, float(updated['distanceThresholdRatio']))),
            1 if updated['distanceAudioAlert'] else 0,
            1 if updated['blinkLowAlert'] else 0,
            max(15, min(240, int(updated['waterReminderIntervalMinutes']))),
            max(0, min(100, int(updated['soundVolume']))),
            str(updated['eyeRelaxTheme'] or 'forest-calm'),
            json.dumps(extra),
        ))
        conn.commit()
    finally:
        conn.close()
    return get_user_settings(user_id)


def update_user_avatar(user_id, avatar_url):
    """Updates user profile avatar URL in SQLite."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET avatar = ? WHERE id = ?", (avatar_url, user_id))
    conn.commit()
    conn.close()
    return get_user_by_id(user_id)


def delete_user_avatar(user_id):
    """Removes custom profile avatar URL from SQLite."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET avatar = NULL WHERE id = ?", (user_id,))
    conn.commit()
    conn.close()
    return get_user_by_id(user_id)


# ---------------- EYE COINS & GAMIFICATION ---------------- #

def add_user_coins(user_id, amount, action_type='reward_earned', description='Earned Eye Coins'):
    """Adds or deducts Eye Coins from user balance and logs transaction ledger."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET eye_coins = MAX(0, eye_coins + ?) WHERE id = ?", (amount, user_id))
    try:
        cursor.execute("""
            INSERT INTO coin_transactions (user_id, amount, action_type, description)
            VALUES (?, ?, ?, ?)
        """, (user_id, amount, action_type, description))
    except Exception:
        pass
    conn.commit()
    cursor.execute("SELECT eye_coins FROM users WHERE id = ?", (user_id,))
    new_balance = cursor.fetchone()['eye_coins']
    conn.close()
    return new_balance


def get_coin_transactions(user_id, limit=20):
    """Fetches recent coin transactions ledger for user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT * FROM coin_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?
    """, (user_id, limit))
    txs = [dict(t) for t in cursor.fetchall()]
    conn.close()
    return txs


def update_user_streak(user_id, activity_date=None):
    """
    Updates user streak based on consecutive active days.
    If last active date was yesterday -> increment streak.
    If last active date was today -> maintain streak.
    If last active date was > 1 day ago -> reset current streak to 1.
    """
    if not activity_date:
        activity_date = date.today().isoformat()

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM streaks WHERE user_id = ?", (user_id,))
    stk = cursor.fetchone()

    today_dt = date.fromisoformat(activity_date)

    if not stk or not stk['last_completed_date']:
        current_streak = 1
        longest_streak = 1
    else:
        last_dt = date.fromisoformat(stk['last_completed_date'])
        diff_days = (today_dt - last_dt).days

        if diff_days == 0:
            current_streak = stk['current_streak']
            longest_streak = stk['longest_streak']
        elif diff_days == 1:
            current_streak = stk['current_streak'] + 1
            longest_streak = max(stk['longest_streak'], current_streak)
        else:
            current_streak = 1
            longest_streak = stk['longest_streak']

    cursor.execute("""
        INSERT INTO streaks (user_id, current_streak, longest_streak, last_completed_date, updated_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
            current_streak = excluded.current_streak,
            longest_streak = excluded.longest_streak,
            last_completed_date = excluded.last_completed_date,
            updated_at = CURRENT_TIMESTAMP
    """, (user_id, current_streak, longest_streak, activity_date))

    conn.commit()
    conn.close()

    return {
        'current_streak': current_streak,
        'longest_streak': longest_streak,
        'last_completed_date': activity_date
    }


def get_user_streak(user_id):
    """Fetches streak information for user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM streaks WHERE user_id = ?", (user_id,))
    stk = cursor.fetchone()
    conn.close()

    if stk:
        return {
            'current_streak': stk['current_streak'],
            'longest_streak': stk['longest_streak'],
            'last_completed_date': stk['last_completed_date']
        }
    return {'current_streak': 0, 'longest_streak': 0, 'last_completed_date': None}


def get_rewards_catalog(user_id):
    """Returns all cosmetic customization rewards with ownership, applied status, and current user coins."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT eye_coins, applied_theme, applied_frame FROM users WHERE id = ?", (user_id,))
    u_row = cursor.fetchone()
    current_coins = u_row['eye_coins'] if u_row else 100
    applied_theme = u_row['applied_theme'] if u_row and u_row['applied_theme'] else 'default'
    applied_frame = u_row['applied_frame'] if u_row and u_row['applied_frame'] else 'default'

    cursor.execute("SELECT * FROM rewards WHERE is_active = 1 ORDER BY coin_cost ASC")
    catalog_rows = [dict(r) for r in cursor.fetchall()]

    cursor.execute("SELECT reward_id, applied FROM user_rewards WHERE user_id = ?", (user_id,))
    user_rewards_rows = {r['reward_id']: r['applied'] for r in cursor.fetchall()}

    for item in catalog_rows:
        r_id = item['id']
        is_owned = r_id in user_rewards_rows
        item['is_owned'] = is_owned
        item['is_unlocked'] = is_owned
        item['is_applied'] = (user_rewards_rows.get(r_id, 0) == 1) or (
            item['category'] == 'theme' and item.get('code') == applied_theme
        ) or (
            item['category'] in ['profile_frame', 'frame'] and item.get('code') == applied_frame
        )

    conn.close()
    return {
        'catalog': catalog_rows,
        'eyeCoins': current_coins,
        'appliedTheme': applied_theme,
        'appliedFrame': applied_frame
    }


def redeem_reward(user_id, reward_id):
    """
    Atomic purchase transaction:
    1. Authenticates user & checks reward existence.
    2. Validates server-side price and user coin balance.
    3. Checks duplicate purchase (one-time buy).
    4. Deducts coins, records user_rewards record, and logs coin_transactions ledger.
    """
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM rewards WHERE id = ? AND is_active = 1", (reward_id,))
    reward = cursor.fetchone()
    if not reward:
        conn.close()
        return {'success': False, 'error': 'Reward item not found'}

    price = reward['coin_cost']

    cursor.execute("SELECT eye_coins FROM users WHERE id = ?", (user_id,))
    user = cursor.fetchone()
    if not user:
        conn.close()
        return {'success': False, 'error': 'User account not found'}

    # 1. Duplicate purchase check (one-time buy)
    cursor.execute("SELECT id FROM user_rewards WHERE user_id = ? AND reward_id = ?", (user_id, reward_id))
    if cursor.fetchone():
        conn.close()
        return {'success': False, 'error': 'You already own this reward'}

    # 2. Coin balance check
    current_coins = user['eye_coins']
    if current_coins < price:
        conn.close()
        return {
            'success': False,
            'error': f'Not enough coins. You need {price} coins but have {current_coins} coins.',
            'required': price,
            'current': current_coins
        }

    # ATOMIC PURCHASE TRANSACTION
    new_coins = current_coins - price
    cursor.execute("UPDATE users SET eye_coins = ? WHERE id = ?", (new_coins, user_id))

    cursor.execute("""
        INSERT INTO user_rewards (user_id, reward_id, unlocked_at, applied)
        VALUES (?, ?, CURRENT_TIMESTAMP, 0)
    """, (user_id, reward_id))

    cursor.execute("""
        INSERT INTO coin_transactions (user_id, amount, action_type, description)
        VALUES (?, ?, 'reward_purchase', ?)
    """, (user_id, -price, f"Purchased '{reward['title']}' (-{price} Eye Coins)"))

    conn.commit()
    conn.close()

    return {
        'success': True,
        'message': f"Unlocked '{reward['title']}'!",
        'reward_id': reward_id,
        'eyeCoins': new_coins
    }


def apply_user_reward(user_id, reward_id):
    """Validates ownership and applies cosmetic theme or profile frame to user profile."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM rewards WHERE id = ?", (reward_id,))
    reward = cursor.fetchone()
    if not reward:
        conn.close()
        return {'success': False, 'error': 'Reward item not found'}

    cursor.execute("SELECT id FROM user_rewards WHERE user_id = ? AND reward_id = ?", (user_id, reward_id))
    if not cursor.fetchone():
        conn.close()
        return {'success': False, 'error': 'You do not own this reward'}

    reward_dict = dict(reward)
    category = reward_dict['category']
    reward_code = reward_dict.get('code') or f"theme_{reward_id}"

    if category == 'theme':
        cursor.execute("""
            UPDATE user_rewards SET applied = 0 
            WHERE user_id = ? AND reward_id IN (SELECT id FROM rewards WHERE category = 'theme')
        """, (user_id,))
        cursor.execute("UPDATE user_rewards SET applied = 1 WHERE user_id = ? AND reward_id = ?", (user_id, reward_id))
        cursor.execute("UPDATE users SET applied_theme = ? WHERE id = ?", (reward_code, user_id))
    elif category in ['profile_frame', 'frame']:
        cursor.execute("""
            UPDATE user_rewards SET applied = 0 
            WHERE user_id = ? AND reward_id IN (SELECT id FROM rewards WHERE category IN ('profile_frame', 'frame'))
        """, (user_id,))
        cursor.execute("UPDATE user_rewards SET applied = 1 WHERE user_id = ? AND reward_id = ?", (user_id, reward_id))
        cursor.execute("UPDATE users SET applied_frame = ? WHERE id = ?", (reward_code, user_id))

    conn.commit()

    cursor.execute("SELECT applied_theme, applied_frame FROM users WHERE id = ?", (user_id,))
    u_row = cursor.fetchone()

    conn.close()

    return {
        'success': True,
        'appliedTheme': u_row['applied_theme'],
        'appliedFrame': u_row['applied_frame']
    }


def get_user_customization(user_id):
    """Returns currently applied theme, frame, and list of owned rewards for user."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT applied_theme, applied_frame FROM users WHERE id = ?", (user_id,))
    u_row = cursor.fetchone()
    theme = u_row['applied_theme'] if u_row and u_row['applied_theme'] else 'default'
    frame = u_row['applied_frame'] if u_row and u_row['applied_frame'] else 'default'

    cursor.execute("""
        SELECT r.*, ur.applied FROM user_rewards ur
        JOIN rewards r ON ur.reward_id = r.id
        WHERE ur.user_id = ?
    """, (user_id,))
    owned = [dict(row) for row in cursor.fetchall()]

    conn.close()

    return {
        'appliedTheme': theme,
        'appliedFrame': frame,
        'ownedRewards': owned
    }


def generate_daily_scratch_card(user_id):
    """
    Generates 1 daily login scratch card if user hasn't received one today.
    Uses server-side weighted probability distribution:
    - 50% chance: 30 Eye Coins (Common)
    - 30% chance: 50 Eye Coins (Uncommon)
    - 15% chance: 100 Eye Coins (Rare)
    - 5% chance: 250 Eye Coins (Jackpot)
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()

    # Check if a card was created today
    cursor.execute("""
        SELECT id FROM user_scratch_cards 
        WHERE user_id = ? AND DATE(created_at) = ?
    """, (user_id, today_str))

    if not cursor.fetchone():
        # Weighted random coin prize assignment
        rand_val = random.random()
        if rand_val < 0.50:
            coins_won = 30
        elif rand_val < 0.80:
            coins_won = 50
        elif rand_val < 0.95:
            coins_won = 100
        else:
            coins_won = 250

        cursor.execute("""
            INSERT INTO user_scratch_cards (user_id, coins_won, is_scratched)
            VALUES (?, ?, 0)
        """, (user_id, coins_won))
        conn.commit()

    conn.close()


def get_user_scratch_cards(user_id):
    """Generates daily card if eligible and fetches all scratch cards for the user."""
    generate_daily_scratch_card(user_id)

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM user_scratch_cards WHERE user_id = ? ORDER BY created_at DESC", (user_id,))
    cards = [dict(c) for c in cursor.fetchall()]
    conn.close()
    return cards


def scratch_card(user_id, card_id):
    """
    Claims coins from an eligible scratch card.
    Prevents duplicate claims, replay attacks, and client manipulation.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM user_scratch_cards WHERE id = ? AND user_id = ?", (card_id, user_id))
    card = cursor.fetchone()

    if not card:
        conn.close()
        return {'success': False, 'error': 'Scratch card not found or unauthorized access'}

    if card['is_scratched']:
        conn.close()
        return {'success': False, 'error': 'Scratch card has already been claimed'}

    coins_won = card['coins_won']
    today_str = date.today().isoformat()

    # 1. Mark card as scratched
    cursor.execute("""
        UPDATE user_scratch_cards SET is_scratched = 1, scratched_at = ? WHERE id = ?
    """, (today_str, card_id))

    # 2. Add coins to user balance
    cursor.execute("UPDATE users SET eye_coins = eye_coins + ? WHERE id = ?", (coins_won, user_id))

    # 3. Insert transaction into coin_transactions ledger
    try:
        cursor.execute("""
            INSERT INTO coin_transactions (user_id, amount, action_type, description)
            VALUES (?, ?, ?, ?)
        """, (user_id, coins_won, 'scratch_card', f'Scratched Daily Milestone Card (+{coins_won} Eye Coins)'))
    except Exception:
        pass

    conn.commit()

    cursor.execute("SELECT eye_coins FROM users WHERE id = ?", (user_id,))
    new_coins = cursor.fetchone()['eye_coins']
    conn.close()
    return {'success': True, 'coins_won': coins_won, 'total_coins': new_coins}


def get_user_badges(user_id):
    """Fetches all badges earned by the user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM user_badges WHERE user_id = ? ORDER BY unlocked_at DESC", (user_id,))
    badges = [dict(b) for b in cursor.fetchall()]
    conn.close()
    return badges


# ---------------- EXERCISES & STREAKS ---------------- #

def log_exercise(user_id, exercise_id, exercise_name, duration_seconds):
    """Logs exercise completion, updates streak, awards Eye Coins (+15), and generates scratch card on milestone."""
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()
    yesterday_str = (date.today() - timedelta(days=1)).isoformat()

    # Log exercise
    cursor.execute("""
        INSERT INTO exercise_history (user_id, exercise_id, exercise_name, duration_seconds, log_date)
        VALUES (?, ?, ?, ?, ?)
    """, (user_id, exercise_id, exercise_name, duration_seconds, today_str))

    # Award +15 Eye Coins & log transaction
    cursor.execute("UPDATE users SET eye_coins = eye_coins + 15 WHERE id = ?", (user_id,))
    try:
        cursor.execute("""
            INSERT INTO coin_transactions (user_id, amount, action_type, description)
            VALUES (?, ?, ?, ?)
        """, (user_id, 15, 'exercise_completed', f'Completed exercise "{exercise_name}" (+15 Eye Coins)'))
    except Exception:
        pass

    # Update streak
    cursor.execute("SELECT * FROM streaks WHERE user_id = ?", (user_id,))
    streak_row = cursor.fetchone()

    current_streak = 1
    longest_streak = 1

    if streak_row:
        current_streak = streak_row['current_streak']
        longest_streak = streak_row['longest_streak']
        last_date = streak_row['last_completed_date']

        if last_date == today_str:
            pass # Already completed today
        elif last_date == yesterday_str:
            current_streak += 1
            longest_streak = max(longest_streak, current_streak)
            cursor.execute("""
                UPDATE streaks SET current_streak = ?, longest_streak = ?, last_completed_date = ?, updated_at = CURRENT_TIMESTAMP
                WHERE user_id = ?
            """, (current_streak, longest_streak, today_str, user_id))
        else:
            current_streak = 1
            longest_streak = max(longest_streak, 1)
            cursor.execute("""
                UPDATE streaks SET current_streak = ?, longest_streak = ?, last_completed_date = ?, updated_at = CURRENT_TIMESTAMP
                WHERE user_id = ?
            """, (current_streak, longest_streak, today_str, user_id))
    else:
        cursor.execute("""
            INSERT INTO streaks (user_id, current_streak, longest_streak, last_completed_date)
            VALUES (?, 1, 1, ?)
        """, (user_id, today_str))

    # Check for streak milestone scratch card reward (every 3 streak days)
    if current_streak > 0 and current_streak % 3 == 0:
        cursor.execute("""
            INSERT INTO user_scratch_cards (user_id, coins_won) VALUES (?, ?)
        """, (user_id, random.choice([30, 50, 75, 100])))

    conn.commit()
    conn.close()
    return {'success': True, 'message': 'Exercise recorded! Earned +15 Eye Coins.', 'current_streak': current_streak}


def get_user_streak(user_id):
    """Returns current and longest streak and weekly history."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM streaks WHERE user_id = ?", (user_id,))
    streak = cursor.fetchone()

    history = []
    for i in range(6, -1, -1):
        d = date.today() - timedelta(days=i)
        d_str = d.isoformat()
        cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ? AND log_date = ?", (user_id, d_str))
        cnt = cursor.fetchone()['count']
        history.append({
            'date': d_str,
            'dayName': d.strftime('%a'),
            'completed': cnt > 0,
            'exercisesCount': cnt
        })

    conn.close()
    return {
        'current_streak': streak['current_streak'] if streak else 0,
        'longest_streak': streak['longest_streak'] if streak else 0,
        'weekly_history': history
    }


# ---------------- SCREEN SESSIONS & TELEMETRY ---------------- #

def update_today_session(user_id, duration_inc=0, breaks_inc=0, distance_warnings_inc=0):
    """Updates or creates today's active screen session in SQLite."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        today_str = date.today().isoformat()
        now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

        cursor.execute("""
            SELECT * FROM screen_sessions
            WHERE user_id = ? AND session_date = ?
            ORDER BY is_active DESC, id DESC LIMIT 1
        """, (user_id, today_str))
        session_row = cursor.fetchone()

        if session_row:
            session_id = session_row['id']
            new_duration = session_row['duration_minutes'] + duration_inc
            new_breaks = session_row['breaks_taken'] + breaks_inc
            new_warnings = session_row['distance_warnings_count'] + distance_warnings_inc

            cursor.execute("""
                UPDATE screen_sessions
                SET duration_minutes = ?, breaks_taken = ?, distance_warnings_count = ?
                WHERE id = ?
            """, (new_duration, new_breaks, new_warnings, session_id))
        else:
            cursor.execute("""
                INSERT INTO screen_sessions (user_id, start_time, duration_minutes, breaks_taken, distance_warnings_count, session_date, is_active)
                VALUES (?, ?, ?, ?, ?, ?, 1)
            """, (user_id, now_str, duration_inc, breaks_inc, distance_warnings_inc, today_str))
            session_id = cursor.lastrowid

        # Award +10 coins per break taken and log break_logs + coin_transactions
        if breaks_inc > 0:
            coins_awarded = 10 * int(breaks_inc)
            cursor.execute("""
                INSERT INTO break_logs (user_id, session_id, status, duration_seconds, coins_earned)
                VALUES (?, ?, 'completed', 20, ?)
            """, (user_id, session_id, coins_awarded))
            cursor.execute("UPDATE users SET eye_coins = eye_coins + ? WHERE id = ?", (coins_awarded, user_id))
            cursor.execute("""
                INSERT INTO coin_transactions (user_id, amount, action_type, description)
                VALUES (?, ?, 'break_completed', ?)
            """, (user_id, coins_awarded, f'Completed 20-20-20 break (+{coins_awarded} Eye Coins)'))

        conn.commit()
        return {'success': True}
    finally:
        conn.close()


def start_or_restore_screen_session(user_id):
    """Starts or restores an active screen-time session for the user today in SQLite."""
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()
    now_dt = datetime.now()
    now_str = now_dt.strftime('%Y-%m-%d %H:%M:%S')

    # Look for active session today
    cursor.execute("""
        SELECT * FROM screen_sessions
        WHERE user_id = ? AND session_date = ? AND is_active = 1
        ORDER BY id DESC LIMIT 1
    """, (user_id, today_str))
    session_row = cursor.fetchone()

    if session_row:
        sess_dict = dict(session_row)
        conn.close()
        return sess_dict
    else:
        # Create new active session
        cursor.execute("""
            INSERT INTO screen_sessions (user_id, start_time, duration_minutes, breaks_taken, distance_warnings_count, average_blink_rate, wellness_score, session_date, is_active)
            VALUES (?, ?, 0, 0, 0, 15.0, 95, ?, 1)
        """, (user_id, now_str, today_str))
        session_id = cursor.lastrowid
        conn.commit()
        cursor.execute("SELECT * FROM screen_sessions WHERE id = ?", (session_id,))
        new_sess = dict(cursor.fetchone())
        conn.close()
        return new_sess


def heartbeat_screen_session(user_id, additional_minutes=0, duration_minutes=None):
    """Heartbeats and updates duration for active screen session."""
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()

    cursor.execute("""
        SELECT * FROM screen_sessions
        WHERE user_id = ? AND session_date = ? AND is_active = 1
        ORDER BY id DESC LIMIT 1
    """, (user_id, today_str))
    session_row = cursor.fetchone()

    if session_row:
        sess_dict = dict(session_row)
        if duration_minutes is not None:
            new_dur = max(sess_dict['duration_minutes'], int(duration_minutes))
        else:
            new_dur = sess_dict['duration_minutes'] + additional_minutes
            
        cursor.execute("UPDATE screen_sessions SET duration_minutes = ? WHERE id = ?", (new_dur, sess_dict['id']))
        conn.commit()
        conn.close()
        return {'success': True, 'duration_minutes': new_dur, 'sessionId': sess_dict['id']}
    else:
        conn.close()
        new_s = start_or_restore_screen_session(user_id)
        if duration_minutes is not None:
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute("UPDATE screen_sessions SET duration_minutes = ? WHERE id = ?", (int(duration_minutes), new_s['id']))
            conn.commit()
            conn.close()
            new_s['duration_minutes'] = int(duration_minutes)
        return {'success': True, 'duration_minutes': new_s['duration_minutes'], 'sessionId': new_s['id']}


def finalize_screen_session(user_id, session_id=None, final_duration=None):
    """Finalizes active screen session on pause/reset/logout."""
    conn = get_db_connection()
    cursor = conn.cursor()
    now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

    if session_id:
        cursor.execute("SELECT * FROM screen_sessions WHERE id = ? AND user_id = ?", (session_id, user_id))
    else:
        cursor.execute("SELECT * FROM screen_sessions WHERE user_id = ? AND is_active = 1", (user_id,))
        
    rows = cursor.fetchall()

    for r in rows:
        dur = final_duration if (final_duration is not None and (session_id is None or session_id == r['id'])) else r['duration_minutes']
        cursor.execute("""
            UPDATE screen_sessions
            SET end_time = ?, duration_minutes = ?, is_active = 0
            WHERE id = ?
        """, (now_str, max(0, dur), r['id']))

    conn.commit()
    conn.close()
    return {'success': True}


def get_screen_time_stats(user_id):
    """Calculates comprehensive real-time screen-time statistics for user from SQLite."""
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()

    # 1. Fetch completed sessions today
    cursor.execute("""
        SELECT SUM(duration_minutes) as completed_mins, COUNT(id) as completed_count
        FROM screen_sessions
        WHERE user_id = ? AND session_date = ? AND is_active = 0
    """, (user_id, today_str))
    comp_row = cursor.fetchone()
    completed_today_mins = comp_row['completed_mins'] or 0
    completed_count = comp_row['completed_count'] or 0

    # 2. Fetch active session today
    cursor.execute("""
        SELECT * FROM screen_sessions
        WHERE user_id = ? AND session_date = ? AND is_active = 1
        ORDER BY id DESC LIMIT 1
    """, (user_id, today_str))
    active_row = cursor.fetchone()
    active_dict = dict(active_row) if active_row else None
    
    active_dur_mins = active_dict['duration_minutes'] if active_dict else 0
    today_total_mins = completed_today_mins + active_dur_mins
    total_sessions_count = completed_count + (1 if active_dict else 0)

    # 3. Target daily screen time
    cursor.execute("SELECT target_daily_screen_minutes FROM users WHERE id = ?", (user_id,))
    u_row = cursor.fetchone()
    target_mins = u_row['target_daily_screen_minutes'] if u_row else 480

    # 4. Weekly past 7 days history
    weekly_history = []
    total_7d_mins = 0
    max_session_mins = 0

    for i in range(6, -1, -1):
        d = date.today() - timedelta(days=i)
        d_str = d.isoformat()
        cursor.execute("""
            SELECT SUM(duration_minutes) as day_mins, MAX(duration_minutes) as max_mins
            FROM screen_sessions
            WHERE user_id = ? AND session_date = ?
        """, (user_id, d_str))
        d_row = cursor.fetchone()
        day_mins = d_row['day_mins'] or 0
        total_7d_mins += day_mins
        max_session_mins = max(max_session_mins, d_row['max_mins'] or 0)

        weekly_history.append({
            'date': d_str,
            'dayName': d.strftime('%a'),
            'durationMinutes': day_mins,
            'targetMinutes': target_mins,
        })

    avg_daily_mins = round(total_7d_mins / 7.0, 1)

    # 5. Recent 10 sessions history list
    cursor.execute("""
        SELECT * FROM screen_sessions
        WHERE user_id = ?
        ORDER BY id DESC LIMIT 10
    """, (user_id,))
    recent_sessions = [dict(s) for s in cursor.fetchall()]

    conn.close()

    return {
        'completedTodayMinutes': completed_today_mins,
        'todayTotalMinutes': today_total_mins,
        'activeSession': active_dict,
        'sessionCountToday': max(1, total_sessions_count),
        'targetDailyMinutes': target_mins,
        'averageDailyMinutes': avg_daily_mins,
        'longestSessionMinutes': max(max_session_mins, today_total_mins),
        'weeklyHistory': weekly_history,
        'recentSessions': recent_sessions
    }


def get_weekly_screen_time_pulse(user_id):
    """
    Computes real-time data for the EyeGuard 7-Day Pulse AI Analytics visualization.
    Returns 7-day wave points, target status zones, Eye Wellness score breakdown,
    dynamic AI insight string, healthy target streak, and day detail metrics.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    today_dt = date.today()
    today_str = today_dt.isoformat()

    # 1. Fetch user daily screen time target
    cursor.execute("SELECT target_daily_screen_minutes FROM users WHERE id = ?", (user_id,))
    u_row = cursor.fetchone()
    target_mins = u_row['target_daily_screen_minutes'] if u_row else 180  # Default 3h 0m (180 mins)

    # 2. Fetch active session today (duration_minutes is maintained by heartbeats as single source of truth)
    cursor.execute("""
        SELECT *
        FROM screen_sessions
        WHERE user_id = ? AND session_date = ? AND is_active = 1
        ORDER BY id DESC LIMIT 1
    """, (user_id, today_str))
    active_row = cursor.fetchone()
    active_elapsed = max(0, active_row['duration_minutes'] or 0) if active_row else 0

    weekly_points = []
    healthy_streak = 0
    streak_active = True

    total_7d_mins = 0
    overtime_days_count = 0

    # Past 7 live days (6 days ago rolling through today)
    for i in range(6, -1, -1):
        d = today_dt - timedelta(days=i)
        d_str = d.isoformat()
        day_name = d.strftime('%a')
        full_day_name = d.strftime('%A')
        is_today = (d_str == today_str)

        cursor.execute("""
            SELECT SUM(duration_minutes) as sum_dur, AVG(average_blink_rate) as avg_blink,
                   SUM(breaks_taken) as sum_breaks, SUM(distance_warnings_count) as sum_warnings
            FROM screen_sessions
            WHERE user_id = ? AND session_date = ?
        """, (user_id, d_str))
        agg = cursor.fetchone()

        dur_mins = (agg['sum_dur'] or 0)
        if is_today and active_row:
            dur_mins = max(dur_mins, active_elapsed)

        total_7d_mins += dur_mins

        blink_rate = round(agg['avg_blink'] or 15.0, 1)
        breaks_taken = agg['sum_breaks'] or 0
        distance_warnings = agg['sum_warnings'] or 0

        # Calculate wellness score for that date
        w_score_data = calculate_dynamic_wellness_score(user_id, session_date=d_str)
        day_w_score = w_score_data['total_score']

        # Determine status & zone based on screen time duration
        if dur_mins <= target_mins:
            status = 'Healthy'
            status_color = 'green'
        elif dur_mins <= target_mins + 120:
            status = 'Moderate'
            status_color = 'yellow'
        else:
            status = 'High Usage'
            status_color = 'red'

        diff_mins = dur_mins - target_mins
        h_dur, m_dur = divmod(dur_mins, 60)
        h_tar, m_tar = divmod(target_mins, 60)
        h_diff, m_diff = divmod(abs(diff_mins), 60)

        formatted_time = f"{h_dur}h {m_dur:02d}m" if h_dur > 0 else f"{m_dur}m"
        formatted_target = f"{h_tar}h {m_tar:02d}m" if h_tar > 0 else f"{m_tar}m"

        if diff_mins > 0:
            formatted_diff = f"+{h_diff}h {m_diff:02d}m" if h_diff > 0 else f"+{m_diff}m"
        elif diff_mins < 0:
            formatted_diff = f"-{h_diff}h {m_diff:02d}m" if h_diff > 0 else f"-{m_diff}m"
        else:
            formatted_diff = "On Target"

        if status == 'High Usage' or dur_mins > target_mins:
            overtime_days_count += 1
            if streak_active and not is_today:
                streak_active = False

        if streak_active and dur_mins <= target_mins:
            healthy_streak += 1

        weekly_points.append({
            'date': d_str,
            'day': day_name,
            'fullDay': full_day_name,
            'screen_time_mins': dur_mins,
            'target_mins': target_mins,
            'formatted_time': formatted_time,
            'formatted_target': formatted_target,
            'formatted_diff': formatted_diff,
            'blink_rate': blink_rate,
            'viewing_distance_warnings': distance_warnings,
            'breaks_taken': breaks_taken,
            'wellness_score': day_w_score,
            'status': status,
            'statusColor': status_color,
            'is_today': is_today
        })

    # 3. Overall current Eye Wellness score & breakdown
    today_w_data = calculate_dynamic_wellness_score(user_id, session_date=today_str)
    overall_wellness_score = today_w_data['total_score']
    score_breakdown = {
        'screenTimeScore': today_w_data['screen_score'],
        'breaksScore': today_w_data['breaks_score'],
        'distanceScore': today_w_data['distance_score'],
        'exerciseScore': today_w_data['exercise_score'],
        'blinkScore': today_w_data['blink_score']
    }

    # 4. Generate intelligent AI Insight dynamically from SQLite data trends
    today_point = weekly_points[-1]
    prev_days = weekly_points[:-1]
    prev_avg_mins = round(sum(p['screen_time_mins'] for p in prev_days) / 6.0, 1) if prev_days else 0

    insights = []
    if today_point['screen_time_mins'] > target_mins:
        over_h, over_m = divmod(today_point['screen_time_mins'] - target_mins, 60)
        over_str = f"{over_h}h {over_m:02d}m" if over_h > 0 else f"{over_m}m"
        insights.append(f"Your screen time reached {today_point['formatted_time']} today, exceeding your daily target of {today_point['formatted_target']} by {over_str}.")
    elif today_point['screen_time_mins'] > 0:
        insights.append(f"Great job staying within your daily screen budget of {today_point['formatted_target']} today ({today_point['formatted_time']} logged).")
    else:
        insights.append("Screen time monitoring active today. Take regular 20-20-20 breaks during screen sessions.")

    if today_point['screen_time_mins'] > prev_avg_mins and prev_avg_mins > 0:
        insights.append("Usage increased compared to your previous 6-day average.")
    elif today_point['screen_time_mins'] < prev_avg_mins and prev_avg_mins > 0:
        insights.append("Usage decreased compared to your previous 6-day average.")

    if today_w_data['breaks_score'] >= 20:
        insights.append("Break compliance is excellent — ciliary eye muscles are properly rested.")
    else:
        insights.append("Consider taking regular 20-second eye breaks every 20 minutes to relax eye focus.")

    ai_insight_text = " ".join(insights)

    conn.close()

    return {
        'weekly_points': weekly_points,
        'target_minutes': target_mins,
        'overall_wellness_score': overall_wellness_score,
        'score_breakdown': score_breakdown,
        'ai_insight': ai_insight_text,
        'healthy_streak': healthy_streak,
        'total_7d_minutes': total_7d_mins,
        'overtime_days_count': overtime_days_count
    }


def log_distance_warning(user_id, distance_cm=40.0, face_ratio=0.38, status='too_close'):
    """Logs distance infraction to SQLite distance_logs table."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        today_str = date.today().isoformat()

        cursor.execute("""
            SELECT id FROM screen_sessions
            WHERE user_id = ? AND session_date = ?
            ORDER BY is_active DESC, id DESC LIMIT 1
        """, (user_id, today_str))
        sess = cursor.fetchone()
        session_id = sess['id'] if sess else None

        cursor.execute("""
            INSERT INTO distance_logs (user_id, session_id, estimated_distance_cm, face_ratio, status)
            VALUES (?, ?, ?, ?, ?)
        """, (user_id, session_id, distance_cm, face_ratio, status))

        if session_id:
            cursor.execute("""
                UPDATE screen_sessions SET distance_warnings_count = distance_warnings_count + 1 WHERE id = ?
            """, (session_id,))

        conn.commit()
        return {'success': True, 'logged': True}
    finally:
        conn.close()


def log_blink_telemetry(user_id, bpm=15.0, ear=0.28, is_blinking=False):
    """Logs blink frequency & EAR measurements to SQLite blink_logs table."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        today_str = date.today().isoformat()

        cursor.execute("""
            SELECT id FROM screen_sessions
            WHERE user_id = ? AND session_date = ?
            ORDER BY is_active DESC, id DESC LIMIT 1
        """, (user_id, today_str))
        sess = cursor.fetchone()
        session_id = sess['id'] if sess else None

        cursor.execute("""
            INSERT INTO blink_logs (user_id, session_id, blinks_per_minute, eye_aspect_ratio, is_blinking)
            VALUES (?, ?, ?, ?, ?)
        """, (user_id, session_id, bpm, ear, 1 if is_blinking else 0))

        if session_id:
            cursor.execute("UPDATE screen_sessions SET average_blink_rate = ? WHERE id = ?", (bpm, session_id))

        conn.commit()
        return {'success': True, 'logged': True}
    finally:
        conn.close()


def get_blink_history(user_id, limit=50):
    """Fetches recent blink telemetry logs for user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT * FROM blink_logs WHERE user_id = ? ORDER BY logged_at DESC LIMIT ?
    """, (user_id, limit))
    logs = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return logs


def log_comfort_risk(user_id, risk_level, risk_score, primary_reason, factors_json=None):
    """Logs Eye Comfort Risk evaluation entry to SQLite comfort_risk_logs table."""
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()

    cursor.execute("SELECT id FROM screen_sessions WHERE user_id = ? AND session_date = ? ORDER BY id DESC LIMIT 1", (user_id, today_str))
    sess = cursor.fetchone()
    session_id = sess['id'] if sess else None

    cursor.execute("""
        INSERT INTO comfort_risk_logs (user_id, session_id, risk_level, risk_score, primary_reason, contributing_factors_json)
        VALUES (?, ?, ?, ?, ?, ?)
    """, (user_id, session_id, risk_level, risk_score, primary_reason, factors_json))

    conn.commit()
    conn.close()
    return {'success': True, 'logged': True}


def get_latest_comfort_risk(user_id):
    """Fetches latest logged Eye Comfort Risk entry for user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT * FROM comfort_risk_logs WHERE user_id = ? ORDER BY id DESC LIMIT 1
    """, (user_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None


def log_break_event(user_id, status='completed', duration_seconds=20):
    """Logs a 20-20-20 reminder break event (completed / skipped / triggered)."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        today_str = date.today().isoformat()
        now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

        cursor.execute("""
            SELECT id FROM screen_sessions
            WHERE user_id = ? AND session_date = ?
            ORDER BY is_active DESC, id DESC LIMIT 1
        """, (user_id, today_str))
        sess = cursor.fetchone()
        if sess:
            session_id = sess['id']
        else:
            cursor.execute("""
                INSERT INTO screen_sessions (user_id, start_time, duration_minutes, breaks_taken, distance_warnings_count, average_blink_rate, wellness_score, session_date, is_active)
                VALUES (?, ?, 0, 0, 0, 15.0, 95, ?, 1)
            """, (user_id, now_str, today_str))
            session_id = cursor.lastrowid

        coins = 10 if status == 'completed' else 0
        cursor.execute("""
            INSERT INTO break_logs (user_id, session_id, status, duration_seconds, coins_earned)
            VALUES (?, ?, ?, ?, ?)
        """, (user_id, session_id, status, duration_seconds, coins))

        if status == 'completed':
            cursor.execute("UPDATE screen_sessions SET breaks_taken = breaks_taken + 1 WHERE id = ?", (session_id,))
            cursor.execute("UPDATE users SET eye_coins = eye_coins + 10 WHERE id = ?", (user_id,))
            cursor.execute("""
                INSERT INTO coin_transactions (user_id, amount, action_type, description)
                VALUES (?, ?, ?, ?)
            """, (user_id, 10, 'break_completed', 'Completed 20-20-20 break (+10 Eye Coins)'))

        conn.commit()
        return {'success': True, 'status': status, 'coins_earned': coins}
    finally:
        conn.close()


def get_break_history(user_id, limit=50):
    """Fetches 20-20-20 break reminder history for user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT * FROM break_logs WHERE user_id = ? ORDER BY logged_at DESC LIMIT ?
    """, (user_id, limit))
    logs = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return logs


# ---------------- REPORTS & WELLNESS CALCULATIONS ---------------- #

def calculate_dynamic_wellness_score(user_id, session_date=None):
    """
    Centralized, explainable Eye Wellness Score Engine (0-100 scale).
    Evaluates 5 weighted metrics:
    1. Screen Time Budget Compliance (Max 30 pts)
    2. 20-20-20 Break Adherence (Max 25 pts)
    3. Distance Ergonomics Compliance (Max 20 pts)
    4. Eye Exercise Routines (Max 15 pts)
    5. Blink Rate Telemetry (Max 10 pts)
    """
    if not session_date:
        session_date = date.today().isoformat()

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT target_daily_screen_minutes FROM users WHERE id = ?", (user_id,))
    usr = cursor.fetchone()
    target_mins = usr['target_daily_screen_minutes'] if usr else 480

    cursor.execute("""
        SELECT SUM(duration_minutes) as sum_dur,
               SUM(breaks_taken) as sum_breaks,
               SUM(distance_warnings_count) as sum_warnings,
               AVG(average_blink_rate) as avg_blink
        FROM screen_sessions
        WHERE user_id = ? AND session_date = ?
    """, (user_id, session_date))
    sess = cursor.fetchone()

    cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ? AND log_date = ?", (user_id, session_date))
    ex_cnt = cursor.fetchone()['count']

    duration = sess['sum_dur'] if sess and sess['sum_dur'] is not None else 0
    breaks = sess['sum_breaks'] if sess and sess['sum_breaks'] is not None else 0
    warnings = sess['sum_warnings'] if sess and sess['sum_warnings'] is not None else 0
    avg_blink = round(sess['avg_blink'], 1) if sess and sess['avg_blink'] is not None else 15.0

    # 1. Screen Time Score (Max 30)
    screen_score = 30
    if duration > target_mins:
        overtime = (duration - target_mins) / 60.0
        screen_score = max(10, 30 - overtime * 5)
    elif duration == 0:
        screen_score = 30 # Default baseline

    # 2. Breaks Score (Max 25)
    expected_breaks = max(1, duration // 30) if duration > 0 else 1
    break_ratio = min(1.2, breaks / float(expected_breaks))
    breaks_score = int(min(25, break_ratio * 25))

    # 3. Distance Score (Max 20)
    distance_score = max(5, 20 - warnings * 2)

    # 4. Exercise Score (Max 15)
    exercise_score = 15 if ex_cnt >= 2 else (10 if ex_cnt == 1 else 3)

    # 5. Blink Score (Max 10)
    blink_score = 10 if 12 <= avg_blink <= 20 else (7 if avg_blink >= 10 else 4)

    total_score = min(100, max(10, int(screen_score + breaks_score + distance_score + exercise_score + blink_score)))

    # Determine Category
    if total_score >= 90:
        category = 'Excellent'
    elif total_score >= 75:
        category = 'Good'
    elif total_score >= 60:
        category = 'Needs Attention'
    else:
        category = 'Poor'

    # Explainable Drivers & Recommendations
    positive_drivers = []
    improvement_areas = []

    if breaks_score >= 20:
        positive_drivers.append("Consistent 20-20-20 break adherence relaxes ciliary muscles.")
    else:
        improvement_areas.append("Take more 20-20-20 breaks to reduce near-point accommodation strain.")

    if distance_score >= 16:
        positive_drivers.append("Maintained comfortable viewing distance (> 50cm).")
    else:
        improvement_areas.append("Position screen further away (> 45cm) to prevent eye strain.")

    if blink_score >= 8:
        positive_drivers.append("Normal blink frequency preserves corneal tear film.")
    else:
        improvement_areas.append("Blink rate is low; practice conscious blinking during focus work.")

    if screen_score >= 25:
        positive_drivers.append("Screen time is within your recommended daily budget.")
    else:
        improvement_areas.append("Overtime screen hours logged; schedule evening digital detox.")

    recs_json = json.dumps({
        'positive_drivers': positive_drivers,
        'improvement_areas': improvement_areas
    })

    # Persist report to SQLite database
    try:
        cursor.execute("""
            INSERT INTO wellness_reports (
                user_id, report_date, score, total_screen_minutes, breaks_taken,
                distance_warnings, exercises_completed, avg_blink_rate,
                screen_score, breaks_score, distance_score, exercise_score, blink_score,
                recommendations_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, report_date) DO UPDATE SET
                score = excluded.score,
                total_screen_minutes = excluded.total_screen_minutes,
                breaks_taken = excluded.breaks_taken,
                distance_warnings = excluded.distance_warnings,
                exercises_completed = excluded.exercises_completed,
                avg_blink_rate = excluded.avg_blink_rate,
                screen_score = excluded.screen_score,
                breaks_score = excluded.breaks_score,
                distance_score = excluded.distance_score,
                exercise_score = excluded.exercise_score,
                blink_score = excluded.blink_score,
                recommendations_json = excluded.recommendations_json
        """, (
            user_id, session_date, total_score, duration, breaks,
            warnings, ex_cnt, avg_blink,
            int(screen_score), breaks_score, distance_score, exercise_score, blink_score,
            recs_json
        ))
        conn.commit()
    except Exception as e:
        conn.rollback()

    conn.close()

    return {
        'total_score': total_score,
        'category': category,
        'screen_score': int(screen_score),
        'breaks_score': breaks_score,
        'distance_score': distance_score,
        'exercise_score': exercise_score,
        'blink_score': blink_score,
        'duration_minutes': duration,
        'breaks_taken': breaks,
        'distance_warnings': warnings,
        'avg_blink_rate': avg_blink,
        'exercises_completed': ex_cnt,
        'positive_drivers': positive_drivers,
        'improvement_areas': improvement_areas,
        'disclaimer': 'Application-based habit & ergonomics score (Non-Medical)'
    }


def get_reports_summary(user_id):
    """Fetches 7-day session telemetry and reports for user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT * FROM screen_sessions WHERE user_id = ? ORDER BY session_date DESC LIMIT 7
    """, (user_id,))
    sessions = [dict(s) for s in cursor.fetchall()]

    today_score = calculate_dynamic_wellness_score(user_id)
    conn.close()

    return {
        'today_score': today_score,
        'sessions': sessions
    }


def get_analytics_report(user_id, days=7):
    """
    Calculates comprehensive SQL aggregations, previous-period comparisons,
    today timeline logs, and habit scorecards for authentic analytics.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    today_obj = date.today()
    days_cnt = max(1, days)
    start_date = (today_obj - timedelta(days=days_cnt - 1)).isoformat()
    prev_start_date = (today_obj - timedelta(days=(days_cnt * 2) - 1)).isoformat()
    prev_end_date = (today_obj - timedelta(days=days_cnt)).isoformat()

    # Current Period Aggregations
    cursor.execute("""
        SELECT 
            COUNT(*) as session_count,
            COALESCE(SUM(duration_minutes), 0) as total_duration,
            COALESCE(AVG(duration_minutes), 0) as avg_duration,
            COALESCE(SUM(breaks_taken), 0) as total_breaks,
            COALESCE(SUM(distance_warnings_count), 0) as total_warnings,
            COALESCE(AVG(average_blink_rate), 15.0) as avg_blink_rate,
            COALESCE(AVG(wellness_score), 85.0) as avg_wellness_score
        FROM screen_sessions
        WHERE user_id = ? AND session_date >= ?
    """, (user_id, start_date))
    summary = dict(cursor.fetchone())

    # Previous Period Aggregations for Trend Comparison
    cursor.execute("""
        SELECT 
            COALESCE(AVG(wellness_score), 85.0) as avg_wellness_score,
            COALESCE(SUM(duration_minutes), 0) as total_duration,
            COALESCE(SUM(breaks_taken), 0) as total_breaks
        FROM screen_sessions
        WHERE user_id = ? AND session_date >= ? AND session_date <= ?
    """, (user_id, prev_start_date, prev_end_date))
    prev_summary = dict(cursor.fetchone())

    # Fetch daily session records for chart rendering
    cursor.execute("""
        SELECT * FROM screen_sessions
        WHERE user_id = ? AND session_date >= ?
        ORDER BY session_date ASC
    """, (user_id, start_date))
    sessions = [dict(s) for s in cursor.fetchall()]

    # Fetch total exercises completed in date range
    cursor.execute("""
        SELECT COUNT(*) as count FROM exercise_history
        WHERE user_id = ? AND log_date >= ?
    """, (user_id, start_date))
    summary['total_exercises'] = cursor.fetchone()['count']

    # Fetch today's chronological timeline events
    today_str = today_obj.isoformat()
    timeline = []

    # Add break events (from break_logs table)
    cursor.execute("""
        SELECT logged_at, status, duration_seconds FROM break_logs
        WHERE user_id = ? AND DATE(logged_at) = ?
        ORDER BY logged_at ASC
    """, (user_id, today_str))
    for b in cursor.fetchall():
        ts = b['logged_at'] or ''
        time_str = ts.split(' ')[1][:5] if ' ' in ts else 'Today'
        timeline.append({
            'time': time_str,
            'title': f"20-20-20 Break ({str(b['status']).capitalize()})",
            'detail': f"{b['duration_seconds']}s optical infinity focus break",
            'type': 'break',
            'timestamp': ts
        })

    # Add exercise events (completed_at + exercise_name in exercise_history table)
    cursor.execute("""
        SELECT completed_at, exercise_name, duration_seconds FROM exercise_history
        WHERE user_id = ? AND log_date = ?
        ORDER BY completed_at ASC
    """, (user_id, today_str))
    for e in cursor.fetchall():
        ts = e['completed_at'] or ''
        time_str = ts.split(' ')[1][:5] if ' ' in ts else 'Today'
        timeline.append({
            'time': time_str,
            'title': f"Ocular Exercise: {e['exercise_name']}",
            'detail': f"Completed {e['duration_seconds']}s guided relaxation routine",
            'type': 'exercise',
            'timestamp': ts
        })

    # Add distance warning events if present
    cursor.execute("""
        SELECT COALESCE(SUM(distance_warnings_count), 0) as total_warnings
        FROM screen_sessions
        WHERE user_id = ? AND session_date = ?
    """, (user_id, today_str))
    d_row = cursor.fetchone()
    if d_row and (d_row['total_warnings'] or 0) > 0:
        timeline.append({
            'time': 'Active',
            'title': 'Ergonomic Distance Warning',
            'detail': f"{d_row['total_warnings']} distance infractions (< 45cm) detected",
            'type': 'warning',
            'timestamp': f"{today_str} 12:00:00"
        })

    # Sort timeline by timestamp
    timeline.sort(key=lambda x: x.get('timestamp', ''))

    # Calculate Wellness Trend metrics
    curr_score = round(summary['avg_wellness_score'])
    prev_score = round(prev_summary['avg_wellness_score'])
    score_diff = curr_score - prev_score
    pct_change = round((score_diff / max(1, prev_score)) * 100, 1)

    trend_status = 'improving' if score_diff > 0 else ('needs_attention' if score_diff < -3 else 'stable')

    # Calculate Habit Scorecard
    total_dur = summary['total_duration']
    total_brk = summary['total_breaks']
    total_warn = summary['total_warnings']
    expected_breaks = max(1, total_dur // 30) if total_dur > 0 else 1

    break_adherence_pct = min(100, round((total_brk / expected_breaks) * 100))
    distance_compliance_pct = max(0, round(100 - (total_warn * 4)))
    exercise_pct = min(100, round((summary['total_exercises'] / max(1, days_cnt * 2)) * 100))
    consistency_pct = round((len(sessions) / days_cnt) * 100)

    # Active streak
    cursor.execute("SELECT current_streak FROM streaks WHERE user_id = ?", (user_id,))
    stk = cursor.fetchone()
    current_streak = stk['current_streak'] if stk else 0

    conn.close()

    return {
        'summary': summary,
        'sessions': sessions,
        'days': days_cnt,
        'wellness_trend': {
            'currentScore': curr_score,
            'prevScore': prev_score,
            'diff': score_diff,
            'percentChange': pct_change,
            'status': trend_status,
            'periodLabel': f"vs previous {days_cnt} days"
        },
        'habit_scorecard': {
            'breakAdherencePct': break_adherence_pct,
            'avgDailyScreenMins': round(summary['avg_duration']),
            'avgBlinkRate': round(summary['avg_blink_rate'], 1),
            'distanceCompliancePct': distance_compliance_pct,
            'exerciseCompletionPct': exercise_pct,
            'monitoringConsistencyPct': consistency_pct,
            'currentStreak': current_streak
        },
        'today_timeline': timeline,
        'disclaimer': 'General Ergonomic Analytics & Habit History (Non-Medical)'
    }


# ---------------- NOTIFICATIONS ---------------- #

def get_user_notifications(user_id):
    """Fetches in-app notifications for user."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20", (user_id,))
        notifs = []
        for n in cursor.fetchall():
            item = dict(n)
            item['read'] = bool(item.get('is_read', 0))
            item['timestamp'] = item.get('created_at') or ''
            notifs.append(item)
        return notifs
    finally:
        conn.close()


def add_notification(user_id, notif_type, title, message, action_tab=None):
    """Inserts a notification record."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO notifications (user_id, type, title, message, action_tab)
        VALUES (?, ?, ?, ?, ?)
    """, (user_id, notif_type, title, message, action_tab))
    conn.commit()
    conn.close()
    return {'success': True}


def mark_notifications_read(user_id):
    """Marks all notifications read for user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (user_id,))
    conn.commit()
    conn.close()
    return {'success': True}


# ---------------- PERSONALIZED RECOMMENDATIONS ENGINE ---------------- #

def generate_personalized_recommendations(user_id):
    """
    Centralized Personalized Recommendation Engine.
    Evaluates real user telemetry (screen time, breaks, distance warnings, blinks, score)
    and returns prioritized, non-medical habit suggestions.
    Filters out rules dismissed by the user.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()

    # Get dismissed rule IDs
    cursor.execute("SELECT rule_id FROM dismissed_recommendations WHERE user_id = ?", (user_id,))
    dismissed_ids = set(r['rule_id'] for r in cursor.fetchall())

    # Get user profile
    cursor.execute("SELECT target_daily_screen_minutes FROM users WHERE id = ?", (user_id,))
    usr = cursor.fetchone()
    target_mins = usr['target_daily_screen_minutes'] if usr else 480

    # Get today session telemetry aggregated across all sessions today
    cursor.execute("""
        SELECT COALESCE(SUM(duration_minutes), 0) as sum_dur,
               COALESCE(SUM(breaks_taken), 0) as sum_breaks,
               COALESCE(SUM(distance_warnings_count), 0) as sum_warnings,
               COALESCE(AVG(average_blink_rate), 15.0) as avg_blink
        FROM screen_sessions WHERE user_id = ? AND session_date = ?
    """, (user_id, today_str))
    sess = cursor.fetchone()

    # Get exercise count
    cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ? AND log_date = ?", (user_id, today_str))
    ex_cnt = cursor.fetchone()['count']

    conn.close()

    duration = sess['sum_dur'] if sess else 0
    breaks = sess['sum_breaks'] if sess else 0
    warnings = sess['sum_warnings'] if sess else 0
    avg_blink = sess['avg_blink'] if sess and sess['avg_blink'] is not None else 15.0

    all_recommendations = []

    # Rule 1: Viewing Distance Warning (High Priority)
    if 'rec_distance_check' not in dismissed_ids:
        if warnings >= 2:
            all_recommendations.append({
                'id': 'rec_distance_check',
                'priority': 'High',
                'title': 'Adjust Screen Viewing Distance',
                'reason': f'{warnings} distance infractions (< 45cm) recorded today. Sitting too close increases intraocular lens accommodation strain.',
                'metric': 'Distance Ergonomics',
                'suggestedAction': 'Launch Distance HUD',
                'targetTab': 'monitor'
            })

    # Rule 2: Low 20-20-20 Break Adherence (High Priority)
    if 'rec_break_adherence' not in dismissed_ids:
        expected_breaks = max(1, duration // 30) if duration > 0 else 0
        if duration >= 30 and breaks < expected_breaks:
            all_recommendations.append({
                'id': 'rec_break_adherence',
                'priority': 'High',
                'title': 'Schedule 20-20-20 Ciliary Rest',
                'reason': f'Only {breaks} break(s) taken during {duration}m of screen usage. Ciliary eye muscles need periodic relaxation every 20-30 minutes.',
                'metric': '20-20-20 Breaks',
                'suggestedAction': 'Take 20s Break',
                'targetTab': 'break'
            })

    # Rule 3: Dry Eye & Low Blink Rate (Medium Priority)
    if 'rec_blink_routine' not in dismissed_ids:
        if avg_blink < 11.0:
            all_recommendations.append({
                'id': 'rec_blink_routine',
                'priority': 'Medium',
                'title': 'Conscious Blinking Routine',
                'reason': f'Average blink rate ({avg_blink:.1f} bpm) is lower than recommended (12-18 bpm). Staring at screens reduces blink frequency by 50%.',
                'metric': 'Blink Telemetry',
                'suggestedAction': '1-Min Blinking Routine',
                'targetTab': 'exercises'
            })

    # Rule 4: Excessive Daily Screen Budget Overtime (Medium Priority)
    if 'rec_screen_overtime' not in dismissed_ids:
        if duration > target_mins:
            all_recommendations.append({
                'id': 'rec_screen_overtime',
                'priority': 'Medium',
                'title': 'Daily Screen Budget Exceeded',
                'reason': f'Today\'s logged duration ({duration}m) has exceeded your target budget ({target_mins}m). Plan an evening digital detox.',
                'metric': 'Screen Time',
                'suggestedAction': 'Review Screen Budget',
                'targetTab': 'screentime'
            })

    # Rule 5: Healthy Behavior Milestone (Low Priority)
    if 'rec_optimal_habits' not in dismissed_ids:
        if (duration > 0 or breaks > 0) and warnings == 0 and breaks >= max(1, duration // 30):
            all_recommendations.append({
                'id': 'rec_optimal_habits',
                'priority': 'Low',
                'title': 'Maintain Excellent Vision Habits',
                'reason': 'Great job! Your break frequency, viewing distance, and screen habits are within optimal ergonomic limits.',
                'metric': 'Wellness Habits',
                'suggestedAction': 'Claim Reward Coins 🪙',
                'targetTab': 'rewards'
            })

    # Rule 6: Initial Setup / Insufficient Data Fallback (Low Priority)
    if 'rec_welcome_setup' not in dismissed_ids:
        if duration == 0 and len(all_recommendations) == 0:
            all_recommendations.append({
                'id': 'rec_welcome_setup',
                'priority': 'Low',
                'title': 'Initialize EyeGuard AI Vision Protection',
                'reason': 'Start your first active work session or launch live distance tracking to generate personalized ergonomics insights.',
                'metric': 'Setup',
                'suggestedAction': 'Start Live Eye Guard',
                'targetTab': 'monitor'
            })

    # Priority sorting: High > Medium > Low
    priority_order = {'High': 0, 'Medium': 1, 'Low': 2}
    all_recommendations.sort(key=lambda r: priority_order.get(r['priority'], 3))

    return {
        'recommendations': all_recommendations,
        'disclaimer': 'General wellness suggestions based on app telemetry (Non-Medical)'
    }


def dismiss_recommendation(user_id, rule_id):
    """Dismisses a recommendation rule for user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO dismissed_recommendations (user_id, rule_id)
            VALUES (?, ?)
            ON CONFLICT(user_id, rule_id) DO NOTHING
        """, (user_id, rule_id))
        conn.commit()
    finally:
        conn.close()
    return {'success': True, 'dismissed_rule_id': rule_id}


# ---------------- LEVEL PROGRESSION & BADGES ---------------- #

def calculate_user_level(user_id):
    """
    Centralized Level Progression Engine.
    Calculates XP = (eye_coins * 2) + (streak * 50) + (exercises * 20) + (breaks * 15).
    """
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT eye_coins FROM users WHERE id = ?", (user_id,))
    usr = cursor.fetchone()
    coins = usr['eye_coins'] if usr else 0

    cursor.execute("SELECT current_streak FROM streaks WHERE user_id = ?", (user_id,))
    stk = cursor.fetchone()
    streak = stk['current_streak'] if stk else 0

    cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ?", (user_id,))
    exercises = cursor.fetchone()['count']

    cursor.execute("SELECT COALESCE(SUM(breaks_taken), 0) as count FROM screen_sessions WHERE user_id = ?", (user_id,))
    breaks = cursor.fetchone()['count']

    conn.close()

    total_xp = (coins * 2) + (streak * 50) + (exercises * 20) + (breaks * 15)

    if total_xp >= 2000:
        level, title, next_xp = 5, "EyeGuard Champion", 3500
    elif total_xp >= 1200:
        level, title, next_xp = 4, "Ocular Master", 2000
    elif total_xp >= 700:
        level, title, next_xp = 3, "Ergonomics Guardian", 1200
    elif total_xp >= 300:
        level, title, next_xp = 2, "Eye Care Advocate", 700
    else:
        level, title, next_xp = 1, "Vision Novice", 300

    prev_xp = 0 if level == 1 else (300 if level == 2 else (700 if level == 3 else (1200 if level == 4 else 2000)))
    progress_percent = min(100, max(0, int(((total_xp - prev_xp) / float(next_xp - prev_xp)) * 100)))

    return {
        'level': level,
        'title': title,
        'totalXP': total_xp,
        'nextLevelXP': next_xp,
        'progressPercent': progress_percent
    }


def evaluate_user_badges(user_id):
    """Evaluates 8 real achievement badges with progress tracking and idempotent one-time coin rewards."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ?", (user_id,))
    ex_count = cursor.fetchone()['count']

    cursor.execute("SELECT current_streak, longest_streak FROM streaks WHERE user_id = ?", (user_id,))
    stk = cursor.fetchone()
    longest_streak = stk['longest_streak'] if stk else 0

    cursor.execute("SELECT COALESCE(SUM(breaks_taken), 0) as count FROM screen_sessions WHERE user_id = ?", (user_id,))
    breaks_count = cursor.fetchone()['count']

    cursor.execute("SELECT COALESCE(SUM(distance_warnings_count), 0) as count FROM screen_sessions WHERE user_id = ?", (user_id,))
    warnings_count = cursor.fetchone()['count']

    cursor.execute("SELECT COUNT(*) as count FROM screen_sessions WHERE user_id = ?", (user_id,))
    total_sessions = cursor.fetchone()['count']

    cursor.execute("SELECT COUNT(*) as count FROM blink_logs WHERE user_id = ?", (user_id,))
    blink_count = cursor.fetchone()['count']

    cursor.execute("SELECT MAX(score) as max_score FROM wellness_reports WHERE user_id = ?", (user_id,))
    max_score_row = cursor.fetchone()
    max_score = max_score_row['max_score'] if max_score_row and max_score_row['max_score'] else 0

    badge_rules = [
        ('badge_first_exercise', 'First Eye Stretch', 'Completed your first guided eye exercise routine', 'Sparkles', 50, ex_count >= 1, 1, min(1, ex_count)),
        ('badge_7day_streak', '7-Day Streak Warrior', 'Maintained active eye-care streak for 7 consecutive days', 'Flame', 100, longest_streak >= 7, 7, min(7, longest_streak)),
        ('badge_30day_streak', 'Monthly Vision Master', 'Maintained active eye-care streak for 30 consecutive days', 'Trophy', 300, longest_streak >= 30, 30, min(30, longest_streak)),
        ('badge_break_champion', '20-20-20 Break Champion', 'Completed 20+ optical infinity rest breaks', 'Coffee', 150, breaks_count >= 20, 20, min(20, breaks_count)),
        ('badge_distance_guardian', 'Ergonomic Distance Guardian', 'Maintained optimal viewing distance (>45cm) without warnings', 'ShieldCheck', 100, warnings_count == 0 and total_sessions >= 1, 1, 1 if (warnings_count == 0 and total_sessions >= 1) else 0),
        ('badge_blink_habit', 'Tear Film Preserver', 'Logged 50+ blink telemetry readings in optimal range', 'Droplets', 100, blink_count >= 50, 50, min(50, blink_count)),
        ('badge_wellness_90', 'Optimal Wellness Vanguard', 'Achieved 90+ Eye Wellness Score', 'HeartPulse', 250, max_score >= 90, 90, min(90, max_score)),
        ('badge_consistency', 'Consistency Champion', 'Completed 5+ total guided eye exercises', 'Award', 150, ex_count >= 5, 5, min(5, ex_count))
    ]

    newly_unlocked_events = []

    for b_id, b_name, b_desc, b_icon, coin_reward, is_eligible, target_val, prog_val in badge_rules:
        if is_eligible:
            # Check if badge was already unlocked
            cursor.execute("SELECT coins_awarded FROM user_badges WHERE user_id = ? AND badge_id = ?", (user_id, b_id))
            existing_row = cursor.fetchone()

            if not existing_row:
                # Newly Unlocked! Insert badge record & credit coins exactly once
                cursor.execute("""
                    INSERT INTO user_badges (user_id, badge_id, badge_name, badge_description, badge_icon, coins_awarded)
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (user_id, b_id, b_name, b_desc, b_icon, coin_reward))

                cursor.execute("UPDATE users SET eye_coins = eye_coins + ? WHERE id = ?", (coin_reward, user_id))

                cursor.execute("""
                    INSERT INTO coin_transactions (user_id, amount, action_type, description)
                    VALUES (?, ?, 'badge_unlock', ?)
                """, (user_id, coin_reward, f"Unlocked badge '{b_name}' (+{coin_reward} Eye Coins)"))

                newly_unlocked_events.append({
                    'badge_id': b_id,
                    'badge_name': b_name,
                    'coins_awarded': coin_reward
                })
            elif existing_row['coins_awarded'] is None or existing_row['coins_awarded'] == 0:
                # Migration for pre-existing unlocked badges that had 0 coins recorded
                cursor.execute("UPDATE user_badges SET coins_awarded = ? WHERE user_id = ? AND badge_id = ?", (coin_reward, user_id, b_id))
                cursor.execute("UPDATE users SET eye_coins = eye_coins + ? WHERE id = ?", (coin_reward, user_id))
                cursor.execute("""
                    INSERT INTO coin_transactions (user_id, amount, action_type, description)
                    VALUES (?, ?, 'badge_unlock', ?)
                """, (user_id, coin_reward, f"Unlocked badge '{b_name}' (+{coin_reward} Eye Coins)"))

    conn.commit()

    # Get current coins balance
    cursor.execute("SELECT eye_coins FROM users WHERE id = ?", (user_id,))
    u_row = cursor.fetchone()
    current_coins = u_row['eye_coins'] if u_row else 100

    cursor.execute("SELECT * FROM user_badges WHERE user_id = ? ORDER BY unlocked_at DESC", (user_id,))
    unlocked_rows = [dict(b) for b in cursor.fetchall()]
    unlocked_map = {b['badge_id']: b for b in unlocked_rows}

    all_badges = []
    for b_id, b_name, b_desc, b_icon, coin_reward, _, target_val, prog_val in badge_rules:
        is_unlocked = b_id in unlocked_map
        unlocked_at = unlocked_map[b_id]['unlocked_at'] if is_unlocked else None

        all_badges.append({
            'badge_id': b_id,
            'badge_name': b_name,
            'badge_description': b_desc,
            'badge_icon': b_icon,
            'coin_reward': coin_reward,
            'is_unlocked': is_unlocked,
            'unlocked_at': unlocked_at,
            'target': target_val,
            'progress': target_val if is_unlocked else prog_val
        })

    conn.close()
    return {
        'badges': all_badges,
        'newlyUnlocked': newly_unlocked_events,
        'eyeCoins': current_coins
    }


# ---------------- DAILY / WEEKLY CHALLENGES ---------------- #

def get_user_challenges(user_id):
    """Calculates progress for daily/weekly challenges and returns status."""
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()

    # Get today metrics
    cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ? AND log_date = ?", (user_id, today_str))
    ex_today = cursor.fetchone()['count']

    cursor.execute("SELECT COALESCE(SUM(breaks_taken), 0) as sum_breaks FROM screen_sessions WHERE user_id = ? AND session_date = ?", (user_id, today_str))
    sess = cursor.fetchone()
    breaks_today = sess['sum_breaks'] if sess else 0

    cursor.execute("SELECT current_streak FROM streaks WHERE user_id = ?", (user_id,))
    stk = cursor.fetchone()
    streak_val = stk['current_streak'] if stk else 0

    score_val = calculate_dynamic_wellness_score(user_id)['total_score']

    challenge_defs = [
        ('chal_exercises', 'Daily Eye Exercises', 'Complete 3 guided eye exercises today', 'exercises', 3, ex_today, 30),
        ('chal_breaks', '20-20-20 Break Master', 'Take 5 20-20-20 optical infinity breaks', 'breaks', 5, breaks_today, 25),
        ('chal_streak', 'Streak Maintainer', 'Maintain a 3-day active eye care streak', 'streak', 3, streak_val, 50),
        ('chal_wellness', 'Ergonomic Excellence', 'Achieve an 85+ Eye Wellness Score today', 'wellness', 85, score_val, 40)
    ]

    challenges = []
    for c_id, title, desc, c_type, target, actual_progress, reward_coins in challenge_defs:
        progress = min(target, actual_progress)
        is_completed = 1 if progress >= target else 0

        # Check claim status in SQLite DB
        cursor.execute("""
            SELECT claimed FROM user_challenges 
            WHERE user_id = ? AND challenge_id = ? AND period_date = ?
        """, (user_id, c_id, today_str))
        c_row = cursor.fetchone()
        claimed = c_row['claimed'] if c_row else 0

        # Upsert progress
        cursor.execute("""
            INSERT INTO user_challenges (user_id, challenge_id, progress, is_completed, claimed, period_date)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, challenge_id, period_date) DO UPDATE SET
                progress = excluded.progress,
                is_completed = excluded.is_completed
        """, (user_id, c_id, progress, is_completed, claimed, today_str))

        challenges.append({
            'id': c_id,
            'title': title,
            'description': desc,
            'type': c_type,
            'target': target,
            'progress': progress,
            'reward': reward_coins,
            'isCompleted': is_completed == 1,
            'claimed': claimed == 1
        })

    conn.commit()
    conn.close()

    return {
        'challenges': challenges,
        'periodDate': today_str
    }


def claim_challenge_reward(user_id, challenge_id):
    """Claims Eye Coins reward for a completed challenge."""
    today_str = date.today().isoformat()

    # Re-eval challenges first to ensure updated status
    ch_data = get_user_challenges(user_id)
    target_chal = next((c for c in ch_data['challenges'] if c['id'] == challenge_id), None)

    if not target_chal:
        return {'success': False, 'error': 'Challenge not found'}

    if not target_chal['isCompleted']:
        return {'success': False, 'error': 'Challenge target not yet completed'}

    if target_chal['claimed']:
        return {'success': False, 'error': 'Challenge reward already claimed'}

    reward_coins = int(target_chal['reward'])

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE user_challenges
            SET claimed = 1, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ? AND challenge_id = ? AND period_date = ? AND claimed = 0
        """, (user_id, challenge_id, today_str))
        if cursor.rowcount == 0:
            conn.rollback()
            return {'success': False, 'error': 'Challenge reward already claimed'}

        cursor.execute("UPDATE users SET eye_coins = eye_coins + ? WHERE id = ?", (reward_coins, user_id))
        cursor.execute("""
            INSERT INTO coin_transactions (user_id, amount, action_type, description)
            VALUES (?, ?, 'challenge_reward', ?)
        """, (user_id, reward_coins, f"Claimed challenge '{target_chal['title']}' (+{reward_coins} Eye Coins)"))
        conn.commit()

        cursor.execute("SELECT eye_coins FROM users WHERE id = ?", (user_id,))
        u_row = cursor.fetchone()
        new_coins = u_row['eye_coins'] if u_row else reward_coins
        return {'success': True, 'claimed_coins': reward_coins, 'total_coins': new_coins}
    finally:
        conn.close()


# ---------------- EYEFiT ARENA GAMIFICATION ENGINE ---------------- #

EYEFIT_LEVELS = [
    (1, "Eye Explorer", 0, 300),
    (2, "Focus Starter", 300, 700),
    (3, "Blink Buddy", 700, 1200),
    (4, "Vision Runner", 1200, 1800),
    (5, "Focus Master", 1800, 2500),
    (6, "Eye Guardian", 2500, 3300),
    (7, "Wellness Warrior", 3300, 4200),
    (8, "Vision Explorer", 4200, 5200),
    (9, "Eye Champion", 5200, 6500),
    (10, "EyeFit Elite", 6500, 10000)
]


def calculate_eyefit_level(total_xp):
    """Calculates EyeFit Arena level (1-10) and progression based on total XP."""
    curr_level = 1
    curr_title = "Eye Explorer"
    prev_xp = 0
    next_xp = 300

    for lvl, title, min_xp, max_xp in EYEFIT_LEVELS:
        if total_xp >= min_xp:
            curr_level = lvl
            curr_title = title
            prev_xp = min_xp
            next_xp = max_xp

    progress_percent = min(100, max(0, int(((total_xp - prev_xp) / float(next_xp - prev_xp)) * 100))) if next_xp > prev_xp else 100

    return {
        'level': curr_level,
        'title': curr_title,
        'currentXP': total_xp,
        'prevLevelXP': prev_xp,
        'nextLevelXP': next_xp,
        'progressPercent': progress_percent
    }


def get_eyefit_summary(user_id):
    """Generates complete EyeFit Arena gamification state, quests, levels, AI Coach recommendation, and weekly activity."""
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()

    # 1. Total exercise logs count & XP calculation
    cursor.execute("SELECT COUNT(*) as count, COALESCE(SUM(duration_seconds), 0) as total_secs FROM exercise_history WHERE user_id = ?", (user_id,))
    ex_row = cursor.fetchone()
    ex_count = ex_row['count']
    total_secs = ex_row['total_secs']

    cursor.execute("SELECT current_streak, longest_streak FROM streaks WHERE user_id = ?", (user_id,))
    stk = cursor.fetchone()
    current_streak = stk['current_streak'] if stk else 0
    longest_streak = stk['longest_streak'] if stk else 0

    cursor.execute("SELECT COALESCE(SUM(breaks_taken), 0) as count FROM screen_sessions WHERE user_id = ?", (user_id,))
    breaks_count = cursor.fetchone()['count']

    # Total XP formula
    total_xp = (ex_count * 50) + (current_streak * 75) + (breaks_count * 20)

    # 2. Level info
    level_info = calculate_eyefit_level(total_xp)

    # 3. Today's missions completed
    cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ? AND log_date = ?", (user_id, today_str))
    today_missions_count = cursor.fetchone()['count']

    # 4. AI Adaptive Coach logic (Intelligent recommendation based on live metrics)
    cursor.execute("""
        SELECT COALESCE(SUM(duration_minutes), 0) as sum_dur,
               COALESCE(SUM(distance_warnings_count), 0) as sum_warn,
               COALESCE(SUM(breaks_taken), 0) as sum_breaks
        FROM screen_sessions WHERE user_id = ? AND session_date = ?
    """, (user_id, today_str))
    today_sess = cursor.fetchone()
    screen_mins = today_sess['sum_dur'] if today_sess else 0
    distance_warns = today_sess['sum_warn'] if today_sess else 0
    breaks_taken = today_sess['sum_breaks'] if today_sess else 0

    cursor.execute("SELECT AVG(blinks_per_minute) as avg_bpm FROM blink_logs WHERE user_id = ? AND date(logged_at) = ?", (user_id, today_str))
    blink_row = cursor.fetchone()
    avg_bpm = blink_row['avg_bpm'] if blink_row and blink_row['avg_bpm'] else 15.0

    wellness_res = calculate_dynamic_wellness_score(user_id)
    wellness_score = wellness_res['total_score']

    if screen_mins >= 180:
        coach_msg = "You've logged a high screen session today. Let's take a calm optical infinity break mission."
        recommended_exercise_id = "calm-break"
    elif avg_bpm < 12.0:
        coach_msg = "Your blink frequency is lower than normal today. Let's practice a rhythmic blink burst."
        recommended_exercise_id = "blink-burst"
    elif distance_warns > 3:
        coach_msg = "Viewing distance has been consistently close. Let's practice a near-far focus transition."
        recommended_exercise_id = "focus-rocket"
    elif breaks_taken < 2:
        coach_msg = "Taking regular eye breaks builds long-term ocular comfort. Let's complete a smooth infinity flow."
        recommended_exercise_id = "infinity-flow"
    else:
        coach_msg = "Your eye wellness metrics are looking great today! Ready for an eye focus tracking challenge?"
        recommended_exercise_id = "follow-orb"

    # 5. Daily Quests (Reset daily)
    daily_quests = [
        {
            'id': 'quest_1',
            'title': 'Complete 1 Eye Mission',
            'description': 'Finish any short EyeFit Arena wellness mission today',
            'target': 1,
            'progress': min(1, today_missions_count),
            'rewardXP': 50,
            'isCompleted': today_missions_count >= 1
        },
        {
            'id': 'quest_2',
            'title': 'Complete a Focus Mission',
            'description': 'Complete Follow the Orb, Focus Rocket, or Focus Hunter',
            'target': 1,
            'progress': min(1, today_missions_count),
            'rewardXP': 75,
            'isCompleted': today_missions_count >= 1
        },
        {
            'id': 'quest_3',
            'title': 'Complete a 20-Second Break',
            'description': 'Take a 20-20-20 optical infinity rest break today',
            'target': 1,
            'progress': min(1, breaks_taken),
            'rewardXP': 50,
            'isCompleted': breaks_taken >= 1
        }
    ]

    # 6. Weekly Activity Graph Data (Last 7 Days)
    weekly_activity = []
    for i in range(6, -1, -1):
        day_date = date.today() - timedelta(days=i)
        d_str = day_date.isoformat()
        day_name = day_date.strftime('%a')
        
        cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ? AND log_date = ?", (user_id, d_str))
        cnt = cursor.fetchone()['count']
        xp_gained = cnt * 50

        weekly_activity.append({
            'date': d_str,
            'day': day_name,
            'missions': cnt,
            'xp': xp_gained
        })

    # 7. Unlocked Badges (return badges list so callers can filter directly)
    badges_res = evaluate_user_badges(user_id)
    badges = badges_res.get('badges', []) if isinstance(badges_res, dict) else badges_res

    conn.close()

    return {
        'levelInfo': level_info,
        'currentStreak': current_streak,
        'longestStreak': longest_streak,
        'totalMissionsCompleted': ex_count,
        'totalTimeMinutes': round(total_secs / 60.0, 1),
        'todayMissionsCompleted': today_missions_count,
        'dailyMissionsTarget': 3,
        'adaptiveCoach': {
            'message': coach_msg,
            'recommendedExerciseId': recommended_exercise_id,
            'screenMinutesToday': screen_mins,
            'avgBlinkBpm': round(avg_bpm, 1),
            'wellnessScore': wellness_score
        },
        'dailyQuests': daily_quests,
        'weeklyActivity': weekly_activity,
        'badges': badges
    }


def complete_eyefit_mission(user_id, exercise_id, exercise_name, duration_seconds, score=95):
    """Logs completed mission, updates streak/XP, awards Eye Coins, evaluates badges, and returns rewards."""
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()

    # 1. Insert exercise log
    cursor.execute("""
        INSERT INTO exercise_history (user_id, exercise_id, exercise_name, duration_seconds, log_date)
        VALUES (?, ?, ?, ?, ?)
    """, (user_id, exercise_id, exercise_name, duration_seconds, today_str))

    # 2. Update streak
    cursor.execute("SELECT current_streak, longest_streak, last_completed_date FROM streaks WHERE user_id = ?", (user_id,))
    stk = cursor.fetchone()

    current_streak = 1
    longest_streak = 1

    if stk:
        last_date = stk['last_completed_date']
        curr = stk['current_streak']
        long_stk = stk['longest_streak']

        if last_date == today_str:
            current_streak = curr
            longest_streak = long_stk
        elif last_date == (date.today() - timedelta(days=1)).isoformat():
            current_streak = curr + 1
            longest_streak = max(long_stk, current_streak)
        else:
            current_streak = 1
            longest_streak = max(long_stk, 1)

        cursor.execute("""
            UPDATE streaks SET current_streak = ?, longest_streak = ?, last_completed_date = ?, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
        """, (current_streak, longest_streak, today_str, user_id))
    else:
        cursor.execute("""
            INSERT INTO streaks (user_id, current_streak, longest_streak, last_completed_date)
            VALUES (?, 1, 1, ?)
        """, (user_id, today_str))

    conn.commit()
    conn.close()

    # 3. Award Eye Coins & calculate XP gained
    xp_earned = 50 + (10 if score >= 90 else 0)
    coins_earned = 15
    new_coins = add_user_coins(user_id, coins_earned, 'exercise_completion', f'Completed mission "{exercise_name}" (+15 Eye Coins)')

    # 4. Get updated state
    summary = get_eyefit_summary(user_id)

    return {
        'success': True,
        'xpEarned': xp_earned,
        'coinsEarned': coins_earned,
        'totalCoins': new_coins,
        'currentStreak': current_streak,
        'levelInfo': summary['levelInfo'],
        'nextRecommendedMissionId': summary['adaptiveCoach']['recommendedExerciseId'],
        'unlockedBadges': [b for b in summary['badges'] if (isinstance(b, dict) and b.get('is_unlocked')) or isinstance(b, str)]
    }


# ---------------- XP ENGINE & 10-LEVEL PROGRESSION SYSTEM ---------------- #

LEVEL_THRESHOLDS = [
    (1, "Eye Care Beginner", 0, 100),
    (2, "Vision Explorer", 100, 250),
    (3, "Eye Wellness Guardian", 250, 500),
    (4, "Focus Protector", 500, 1000),
    (5, "Vision Master", 1000, 1600),
    (6, "Eye Care Expert", 1600, 2500),
    (7, "Vision Defender", 2500, 3500),
    (8, "Eye Wellness Pro", 3500, 5000),
    (9, "Focus Champion", 5000, 7000),
    (10, "EyeGuard Champion", 7000, 100000)
]


def calculate_level_from_xp(total_xp):
    """Calculates user level (1-10) and progression based on total XP."""
    curr_lvl = 1
    curr_title = "Eye Care Beginner"
    min_xp = 0
    next_xp = 100

    for lvl, title, low, high in LEVEL_THRESHOLDS:
        if total_xp >= low:
            curr_lvl = lvl
            curr_title = title
            min_xp = low
            next_xp = high

    xp_needed = max(0, next_xp - total_xp) if curr_lvl < 10 else 0
    progress_pct = min(100, max(0, int(((total_xp - min_xp) / float(next_xp - min_xp)) * 100))) if next_xp > min_xp else 100

    return {
        'level': curr_lvl,
        'title': curr_title,
        'currentXP': total_xp,
        'minXP': min_xp,
        'nextLevelXP': next_xp,
        'xpNeeded': xp_needed,
        'progressPercent': progress_pct
    }


def add_user_xp(user_id, amount, source, description):
    """Idempotently adds XP to user_progress, records xp_transactions, and evaluates Level Up."""
    if amount <= 0:
        return {'success': False, 'leveledUp': False}

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT xp, level FROM user_progress WHERE user_id = ?", (user_id,))
    row = cursor.fetchone()

    if row:
        old_xp = row['xp']
    else:
        # Calculate baseline XP from existing activity
        cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ?", (user_id,))
        ex_cnt = cursor.fetchone()['count']
        cursor.execute("SELECT COALESCE(SUM(breaks_taken), 0) as count FROM screen_sessions WHERE user_id = ?", (user_id,))
        brk_cnt = cursor.fetchone()['count']
        cursor.execute("SELECT COUNT(*) as count FROM user_badges WHERE user_id = ?", (user_id,))
        bdg_cnt = cursor.fetchone()['count']

        old_xp = (ex_cnt * 20) + (brk_cnt * 15) + (bdg_cnt * 50)

    old_level_info = calculate_level_from_xp(old_xp)
    new_xp = old_xp + amount
    new_level_info = calculate_level_from_xp(new_xp)

    cursor.execute("""
        INSERT INTO user_progress (user_id, xp, level, updated_at)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
            xp = excluded.xp,
            level = excluded.level,
            updated_at = CURRENT_TIMESTAMP
    """, (user_id, new_xp, new_level_info['level']))

    cursor.execute("""
        INSERT INTO xp_transactions (user_id, amount, source, description)
        VALUES (?, ?, ?, ?)
    """, (user_id, amount, source, description))

    conn.commit()
    conn.close()

    leveled_up = new_level_info['level'] > old_level_info['level']

    return {
        'success': True,
        'xpAdded': amount,
        'newTotalXP': new_xp,
        'levelInfo': new_level_info,
        'leveledUp': leveled_up,
        'newLevelTitle': new_level_info['title'] if leveled_up else None
    }


def get_user_progress(user_id):
    """Returns total XP and calculated level info for user."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT xp FROM user_progress WHERE user_id = ?", (user_id,))
    row = cursor.fetchone()

    if row:
        total_xp = row['xp']
    else:
        # Baseline XP from historical activity logs
        cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ?", (user_id,))
        ex_cnt = cursor.fetchone()['count']
        cursor.execute("SELECT COALESCE(SUM(breaks_taken), 0) as count FROM screen_sessions WHERE user_id = ?", (user_id,))
        brk_cnt = cursor.fetchone()['count']
        cursor.execute("SELECT COUNT(*) as count FROM user_badges WHERE user_id = ?", (user_id,))
        bdg_cnt = cursor.fetchone()['count']

        total_xp = (ex_cnt * 20) + (brk_cnt * 15) + (bdg_cnt * 50)

        cursor.execute("""
            INSERT INTO user_progress (user_id, xp, level)
            VALUES (?, ?, ?)
            ON CONFLICT(user_id) DO NOTHING
        """, (user_id, total_xp, calculate_level_from_xp(total_xp)['level']))
        conn.commit()

    conn.close()
    return calculate_level_from_xp(total_xp)


def get_daily_missions(user_id):
    """Evaluates 3 daily missions for today's date from persisted EyeGuard metrics and awards rewards."""
    conn = get_db_connection()
    cursor = conn.cursor()
    today_str = date.today().isoformat()

    # Get today's real activity metrics
    cursor.execute("SELECT COUNT(*) as count FROM exercise_history WHERE user_id = ? AND log_date = ?", (user_id, today_str))
    ex_today = cursor.fetchone()['count']

    cursor.execute("""
        SELECT COALESCE(SUM(breaks_taken), 0) as sum_breaks,
               COALESCE(SUM(distance_warnings_count), 0) as sum_warnings,
               COALESCE(SUM(duration_minutes), 0) as sum_dur
        FROM screen_sessions WHERE user_id = ? AND session_date = ?
    """, (user_id, today_str))
    sess = cursor.fetchone()
    breaks_today = sess['sum_breaks'] if sess else 0
    distance_warns = sess['sum_warnings'] if sess else 0
    sess_duration = sess['sum_dur'] if sess else 0

    dist_progress = 1 if (distance_warns == 0 and sess_duration >= 1) else 0

    mission_defs = [
        ('exercise', 'Complete 1 Eye Exercise', 'Finish any guided eye exercise routine today', 1, min(1, ex_today), 20, 20),
        ('break', 'Complete a 20-20-20 Break', 'Take 1 optical infinity rest break today', 1, min(1, breaks_today), 20, 15),
        ('distance', 'Maintain Healthy Viewing Distance', 'Keep screen distance > 45 cm without posture warnings today', 1, dist_progress, 20, 20)
    ]

    result_missions = []
    newly_completed_list = []

    for m_type, title, desc, target, actual_progress, reward_coins, reward_xp in mission_defs:
        # Check if already completed in DB
        cursor.execute("""
            SELECT completed FROM daily_missions
            WHERE user_id = ? AND mission_type = ? AND mission_date = ?
        """, (user_id, m_type, today_str))
        m_row = cursor.fetchone()
        already_completed = (m_row['completed'] == 1) if m_row else False

        is_now_completed = actual_progress >= target

        if is_now_completed and not already_completed:
            # First time completed! Upsert & credit rewards exactly once
            cursor.execute("""
                INSERT INTO daily_missions (user_id, mission_type, title, description, target, progress, reward_coins, reward_xp, completed, mission_date, completed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(user_id, mission_type, mission_date) DO UPDATE SET
                    progress = excluded.progress,
                    completed = 1,
                    completed_at = CURRENT_TIMESTAMP
            """, (user_id, m_type, title, desc, target, actual_progress, reward_coins, reward_xp, today_str))

            # Credit Coins
            cursor.execute("UPDATE users SET eye_coins = eye_coins + ? WHERE id = ?", (reward_coins, user_id))
            cursor.execute("""
                INSERT INTO coin_transactions (user_id, amount, action_type, description)
                VALUES (?, ?, 'daily_mission', ?)
            """, (user_id, reward_coins, f"Completed daily mission '{title}' (+{reward_coins} Eye Coins)"))

            newly_completed_list.append({
                'title': title,
                'reward_coins': reward_coins,
                'reward_xp': reward_xp
            })
            already_completed = True
        else:
            # Sync progress
            cursor.execute("""
                INSERT INTO daily_missions (user_id, mission_type, title, description, target, progress, reward_coins, reward_xp, completed, mission_date)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, mission_type, mission_date) DO UPDATE SET
                    progress = excluded.progress
            """, (user_id, m_type, title, desc, target, actual_progress, reward_coins, reward_xp, 1 if already_completed else 0, today_str))

        result_missions.append({
            'mission_type': m_type,
            'title': title,
            'description': desc,
            'target': target,
            'progress': target if already_completed else actual_progress,
            'reward_coins': reward_coins,
            'reward_xp': reward_xp,
            'completed': already_completed
        })

    conn.commit()
    conn.close()

    # Credit XP outside open transaction lock
    for item in newly_completed_list:
        add_user_xp(user_id, item['reward_xp'], 'daily_mission', f"Completed daily mission '{item['title']}' (+{item['reward_xp']} XP)")

    return {
        'missions': result_missions,
        'newlyCompleted': newly_completed_list
    }


def get_xp_transactions(user_id):
    """Returns XP transaction history ledger for user."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM xp_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50", (user_id,))
    txs = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return txs



