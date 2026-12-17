-- =========================================================================
-- EyeGuard AI: Smart Digital Eye Care Assistant
-- Final-Year B.Tech CSE Major Project Database Schema (SQLite)
-- =========================================================================

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'User',
    avatar TEXT,
    target_daily_screen_minutes INTEGER DEFAULT 480,
    wears_glasses INTEGER DEFAULT 0,
    eye_conditions_notes TEXT,
    eye_coins INTEGER DEFAULT 100,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. User Settings Table
CREATE TABLE IF NOT EXISTS user_settings (
    user_id INTEGER PRIMARY KEY,
    break_interval_minutes INTEGER DEFAULT 20,
    break_duration_seconds INTEGER DEFAULT 20,
    distance_threshold_ratio REAL DEFAULT 0.32,
    distance_audio_alert INTEGER DEFAULT 1,
    blink_low_alert INTEGER DEFAULT 1,
    water_reminder_interval_minutes INTEGER DEFAULT 60,
    sound_volume INTEGER DEFAULT 75,
    eye_relax_theme TEXT DEFAULT 'forest-calm',
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Screen Sessions Table
CREATE TABLE IF NOT EXISTS screen_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    duration_minutes INTEGER DEFAULT 0,
    breaks_taken INTEGER DEFAULT 0,
    distance_warnings_count INTEGER DEFAULT 0,
    average_blink_rate REAL DEFAULT 15.0,
    wellness_score INTEGER DEFAULT 85,
    session_date DATE NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. Exercise History Table
CREATE TABLE IF NOT EXISTS exercise_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    exercise_id TEXT NOT NULL,
    exercise_name TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL,
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    log_date DATE NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. Streaks Table (tracks anti-duplicate streaks)
CREATE TABLE IF NOT EXISTS streaks (
    user_id INTEGER PRIMARY KEY,
    current_streak INTEGER DEFAULT 0,
    longest_streak INTEGER DEFAULT 0,
    last_completed_date DATE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 6. Distance Warning Logs
CREATE TABLE IF NOT EXISTS distance_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    session_id INTEGER,
    estimated_distance_cm REAL,
    face_ratio REAL,
    status TEXT NOT NULL, -- 'too_close', 'good', 'too_far'
    logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(session_id) REFERENCES screen_sessions(id) ON DELETE SET NULL
);

-- 7. Notifications & Reminders Table
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL, -- 'break', 'distance', 'water', 'exercise', 'streak', 'tip'
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    action_tab TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 8. Daily Wellness Reports Table
CREATE TABLE IF NOT EXISTS wellness_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    report_date DATE NOT NULL,
    score INTEGER NOT NULL,
    total_screen_minutes INTEGER NOT NULL,
    breaks_taken INTEGER NOT NULL,
    distance_warnings INTEGER NOT NULL,
    exercises_completed INTEGER NOT NULL,
    avg_blink_rate REAL NOT NULL,
    screen_score INTEGER NOT NULL,
    breaks_score INTEGER NOT NULL,
    distance_score INTEGER NOT NULL,
    exercise_score INTEGER NOT NULL,
    blink_score INTEGER NOT NULL,
    recommendations_json TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, report_date),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 9. Rewards Catalog Table
CREATE TABLE IF NOT EXISTS rewards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    coin_cost INTEGER NOT NULL,
    category TEXT NOT NULL, -- 'theme', 'badge', 'soundpack'
    icon TEXT NOT NULL,
    is_active INTEGER DEFAULT 1
);

-- 10. User Rewards Table
CREATE TABLE IF NOT EXISTS user_rewards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    reward_id INTEGER NOT NULL,
    unlocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, reward_id),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(reward_id) REFERENCES rewards(id) ON DELETE CASCADE
);

-- 11. User Scratch Cards Table
CREATE TABLE IF NOT EXISTS user_scratch_cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    coins_won INTEGER NOT NULL,
    is_scratched INTEGER DEFAULT 0,
    scratched_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 12. User Badges Table
CREATE TABLE IF NOT EXISTS user_badges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    badge_id TEXT NOT NULL,
    badge_name TEXT NOT NULL,
    badge_description TEXT NOT NULL,
    badge_icon TEXT NOT NULL,
    unlocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, badge_id),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 13. Blink Telemetry Logs
CREATE TABLE IF NOT EXISTS blink_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    session_id INTEGER,
    blinks_per_minute REAL DEFAULT 15.0,
    eye_aspect_ratio REAL DEFAULT 0.28,
    is_blinking INTEGER DEFAULT 0,
    logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(session_id) REFERENCES screen_sessions(id) ON DELETE SET NULL
);

-- 14. 20-20-20 Break Reminder History Logs
CREATE TABLE IF NOT EXISTS break_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    session_id INTEGER,
    status TEXT NOT NULL, -- 'completed', 'skipped', 'triggered'
    duration_seconds INTEGER DEFAULT 20,
    coins_earned INTEGER DEFAULT 0,
    logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(session_id) REFERENCES screen_sessions(id) ON DELETE SET NULL
);

-- 15. Dismissed User Recommendations Table
CREATE TABLE IF NOT EXISTS dismissed_recommendations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    rule_id TEXT NOT NULL,
    dismissed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, rule_id),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_screen_sessions_user_date ON screen_sessions(user_id, session_date);
CREATE INDEX IF NOT EXISTS idx_exercise_history_user_date ON exercise_history(user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_user_badges ON user_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_user_rewards ON user_rewards(user_id);
CREATE INDEX IF NOT EXISTS idx_blink_logs_user ON blink_logs(user_id, logged_at);
CREATE INDEX IF NOT EXISTS idx_break_logs_user ON break_logs(user_id, logged_at);
CREATE INDEX IF NOT EXISTS idx_dismissed_recs_user ON dismissed_recommendations(user_id);

-- 16. Coin Transactions Ledger Table
CREATE TABLE IF NOT EXISTS coin_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    amount INTEGER NOT NULL,
    action_type TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_coin_tx_user ON coin_transactions(user_id, created_at);

-- 17. User Challenges Tracking Table
CREATE TABLE IF NOT EXISTS user_challenges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    challenge_id TEXT NOT NULL,
    progress INTEGER DEFAULT 0,
    is_completed INTEGER DEFAULT 0,
    claimed INTEGER DEFAULT 0,
    period_date DATE NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, challenge_id, period_date),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_challenges_user ON user_challenges(user_id, period_date);





