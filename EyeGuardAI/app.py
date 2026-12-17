"""
EyeGuard AI: Smart Digital Eye Care Assistant
Main Flask Application & Backend REST API
Final-Year B.Tech CSE Major Project
"""

import sys
import os
import atexit
import binascii
import cv2
import json
import sqlite3
import jwt
import time
import uuid
import base64
from functools import wraps
from datetime import datetime, date, timedelta, timezone
from flask import Flask, render_template, request, jsonify, session, Response, send_from_directory
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

try:
    from dotenv import load_dotenv
    _root_env = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '.env'))
    if os.path.isfile(_root_env):
        load_dotenv(_root_env)
    else:
        load_dotenv()
except ImportError:
    pass

# Ensure EyeGuardAI package directory is importable regardless of working directory
_EYEGUARD_DIR = os.path.abspath(os.path.dirname(__file__))
if _EYEGUARD_DIR not in sys.path:
    sys.path.insert(0, _EYEGUARD_DIR)

# Import local database manager functions
from database.db_manager import (
    init_db, get_db_connection, register_user, authenticate_user,
    get_user_by_id, update_user_profile, update_user_avatar, delete_user_avatar,
    get_user_settings, update_user_settings,
    log_exercise, get_user_streak, add_user_coins, get_rewards_catalog,
    redeem_reward, get_user_scratch_cards, scratch_card, get_user_badges,
    update_today_session, log_distance_warning, log_blink_telemetry,
    get_blink_history, log_break_event, get_break_history,
    calculate_dynamic_wellness_score, get_reports_summary, get_user_notifications,
    add_notification, mark_notifications_read, generate_personalized_recommendations,
    dismiss_recommendation, get_analytics_report, get_coin_transactions,
    calculate_user_level, evaluate_user_badges, get_user_challenges, claim_challenge_reward,
    start_or_restore_screen_session, heartbeat_screen_session, finalize_screen_session, get_screen_time_stats,
    get_weekly_screen_time_pulse, log_comfort_risk, get_latest_comfort_risk,
    get_eyefit_summary, complete_eyefit_mission,
    get_user_progress, get_daily_missions, get_xp_transactions, add_user_xp,
    apply_user_reward, get_user_customization
)
from services.eye_comfort_risk import evaluate_eye_comfort_risk
from services.desktop_notifier import send_desktop_toast
from services.audio_service import audio_service
from services.background_monitor import background_monitor
from camera.face_mesh_provider import shared_face_mesh_provider

app = Flask(__name__)
app.secret_key = os.environ.get('FLASK_SECRET_KEY') or os.environ.get('SECRET_KEY') or 'eyeguard-btech-major-project-secret-key-2026-sha256'

# Enable CORS for React frontend (Vite dev server & local production builds)
_cors_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5000",
    "http://127.0.0.1:5000",
]
_env_cors = os.environ.get('CORS_ORIGIN', '')
for _origin in _env_cors.split(','):
    _origin = _origin.strip()
    if _origin and _origin not in _cors_origins:
        _cors_origins.append(_origin)

CORS(app, supports_credentials=True, origins=_cors_origins)

# Bootstrap SQLite database
with app.app_context():
    init_db()


def _parse_int(val, default=0, min_val=None, max_val=None):
    try:
        parsed = int(val)
    except (ValueError, TypeError):
        return default
    if min_val is not None:
        parsed = max(min_val, parsed)
    if max_val is not None:
        parsed = min(max_val, parsed)
    return parsed


def _parse_float(val, default=0.0, min_val=None, max_val=None):
    try:
        parsed = float(val)
    except (ValueError, TypeError):
        return default
    if min_val is not None:
        parsed = max(min_val, parsed)
    if max_val is not None:
        parsed = min(max_val, parsed)
    return parsed


# ---------------- JWT AUTHENTICATION HELPERS ---------------- #

def generate_jwt_token(user_id):
    """Generates signed JWT bearer token with 7-day expiration."""
    now = datetime.now(timezone.utc)
    payload = {
        'user_id': user_id,
        'exp': now + timedelta(days=7),
        'iat': now
    }
    return jwt.encode(payload, app.secret_key, algorithm='HS256')


def decode_jwt_token(token):
    """Decodes JWT bearer token and returns user_id or None if invalid/expired."""
    try:
        payload = jwt.decode(token, app.secret_key, algorithms=['HS256'])
        return payload['user_id']
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        return None


def token_required(f):
    """Decorator to enforce strict JWT authentication on protected REST API endpoints."""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        auth_header = request.headers.get('Authorization')
        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.split(' ')[1]

        if not token:
            token = request.args.get('token')
        if not token:
            token = session.get('token')

        user_id = None
        if token:
            user_id = decode_jwt_token(token)

        if not user_id:
            return jsonify({'error': 'Unauthorized', 'message': 'Authentication token missing or invalid. Please log in.'}), 401

        user = get_user_by_id(user_id)
        if not user:
            return jsonify({'error': 'Unauthorized', 'message': 'User profile not found or session expired.'}), 401

        request.current_user = user
        return f(*args, **kwargs)
    return decorated


# ---------------- HEALTH & INDEX ---------------- #

DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'dist'))
if not os.path.exists(DIST_DIR):
    DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), 'dist'))
if hasattr(sys, '_MEIPASS'):
    meipass_dist = os.path.join(sys._MEIPASS, 'dist')
    if os.path.exists(meipass_dist):
        DIST_DIR = meipass_dist

@app.route('/api/health')
def api_health():
    """Main application API health check."""
    auth_header = request.headers.get('Authorization')
    user_id = None
    if auth_header and auth_header.startswith('Bearer '):
        user_id = decode_jwt_token(auth_header.split(' ', 1)[1])
    if not user_id and session.get('token'):
        user_id = decode_jwt_token(session.get('token'))

    user = get_user_by_id(user_id) if user_id else None
    db_ok = True
    try:
        conn = get_db_connection()
        conn.execute("SELECT 1")
        conn.close()
    except Exception:
        db_ok = False

    return jsonify({
        'status': 'online' if db_ok else 'degraded',
        'application': 'EyeGuard AI: Smart Digital Eye Care Assistant',
        'project_type': 'B.Tech CSE Major Project Architecture',
        'active_user': user['name'] if user else 'Guest',
        'database': 'connected' if db_ok else 'error',
        'cv': shared_face_mesh_provider.get_status(),
    })


@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_spa(path):
    """Serves static React build assets or falls back to index.html for SPA routing."""
    if path.startswith('api/') or path == 'video_feed' or path.startswith('uploads/'):
        return jsonify({'error': 'Endpoint not found', 'path': path}), 404

    target_file = os.path.join(DIST_DIR, path)
    if path and os.path.exists(target_file) and os.path.isfile(target_file):
        return send_from_directory(DIST_DIR, path)

    if os.path.exists(os.path.join(DIST_DIR, 'index.html')):
        return send_from_directory(DIST_DIR, 'index.html')

    return jsonify({'status': 'online', 'message': 'EyeGuard AI Flask Backend Running'}), 200


# ---------------- AUTHENTICATION APIS ---------------- #

@app.route('/api/auth/register', methods=['POST'])
def api_register():
    data = request.get_json(silent=True) or {}
    name = str(data.get('name', '')).strip()
    email = str(data.get('email', '')).strip()
    password = str(data.get('password', '')).strip()
    target_screen_mins = _parse_int(data.get('targetDailyScreenMinutes', data.get('target_screen_mins', 480)), default=480, min_val=30, max_val=1440)
    wears_glasses = bool(data.get('wearsGlasses', data.get('wears_glasses', False)))
    role = str(data.get('role', 'Screen Professional')).strip() or 'Screen Professional'

    if not name or not email or not password:
        return jsonify({'error': 'Name, email, and password are required.'}), 400

    if '@' not in email:
        return jsonify({'error': 'Please enter a valid email address.'}), 400

    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters long.'}), 400

    result = register_user(name, email, password, target_screen_mins, wears_glasses, role)
    if result.get('success'):
        user_id = result['user_id']
        token = generate_jwt_token(user_id)
        session['user_id'] = user_id
        session['token'] = token
        user = get_user_by_id(user_id)
        return jsonify({
            'message': 'User registered successfully',
            'token': token,
            'user': user
        }), 201
    return jsonify({'error': result.get('error')}), 400


@app.route('/api/auth/login', methods=['POST'])
def api_login():
    data = request.get_json(silent=True) or {}
    email = data.get('email', '').strip()
    password = data.get('password', '').strip()

    if not email:
        return jsonify({'error': 'Please enter your email address.'}), 400

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE LOWER(email) = LOWER(?)", (email,))
    user_row = cursor.fetchone()
    conn.close()

    if not user_row:
        return jsonify({'error': 'No account found with this email address. Please register.'}), 401

    # Check password strictly against stored Werkzeug hash
    is_valid_pw = check_password_hash(user_row['password_hash'], password) if password else False

    if is_valid_pw:
        token = generate_jwt_token(user_row['id'])
        session['user_id'] = user_row['id']
        session['token'] = token
        user = get_user_by_id(user_row['id'])
        return jsonify({
            'message': 'Login successful',
            'token': token,
            'user': user
        }), 200

    return jsonify({'error': 'Invalid email or password.'}), 401


@app.route('/api/auth/logout', methods=['POST'])
def api_logout():
    try:
        background_monitor.sign_out()
    except Exception as e:
        print("Error signing out background monitor:", e)
    session.pop('user_id', None)
    session.pop('token', None)
    return jsonify({'message': 'Logged out successfully'}), 200


@app.route('/api/auth/me', methods=['GET'])
@token_required
def api_auth_me():
    return jsonify({'user': request.current_user})


@app.route('/api/user/profile', methods=['GET', 'PUT'])
@token_required
def api_user_profile():
    user = request.current_user
    if request.method == 'GET':
        return jsonify(user)

    data = request.get_json(silent=True) or {}
    target_mins_raw = data.get('targetDailyScreenMinutes', data.get('target_daily_screen_minutes'))
    target_mins = _parse_int(target_mins_raw, default=user['targetDailyScreenMinutes'], min_val=30, max_val=1440) if target_mins_raw is not None else None
    wears_glasses = data.get('wearsGlasses', data.get('wears_glasses'))
    notes = data.get('eyeConditionsNotes', data.get('eye_conditions_notes'))
    updated_user = update_user_profile(
        user['id'],
        name=str(data['name']).strip() if data.get('name') else None,
        target_screen_mins=target_mins,
        wears_glasses=bool(wears_glasses) if wears_glasses is not None else None,
        notes=notes,
        role=str(data['role']).strip() if data.get('role') else None
    )
    return jsonify({'message': 'Profile updated successfully', 'user': updated_user})


@app.route('/api/user/settings', methods=['GET', 'PUT'])
@token_required
def api_user_settings():
    user_id = request.current_user['id']
    if request.method == 'GET':
        return jsonify({'success': True, 'settings': get_user_settings(user_id)})

    data = request.get_json(silent=True) or {}
    updated = update_user_settings(user_id, data)
    if background_monitor.user_id == user_id:
        background_monitor.update_settings(updated)
    return jsonify({'success': True, 'settings': updated})


# ---------------- PROFILE AVATAR UPLOAD & STORAGE ---------------- #

UPLOAD_AVATAR_FOLDER = os.path.abspath(os.path.join(os.path.dirname(__file__), 'static', 'uploads', 'avatars'))
os.makedirs(UPLOAD_AVATAR_FOLDER, exist_ok=True)
ALLOWED_AVATAR_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}

def allowed_avatar_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_AVATAR_EXTENSIONS


@app.route('/uploads/avatars/<path:filename>')
def serve_avatar(filename):
    return send_from_directory(UPLOAD_AVATAR_FOLDER, filename)


@app.route('/api/user/avatar', methods=['POST'])
@token_required
def api_upload_avatar():
    user_id = request.current_user['id']

    # 1. File Upload (multipart/form-data)
    if 'file' in request.files:
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400

        if not allowed_avatar_file(file.filename):
            return jsonify({'error': 'Invalid file format. Allowed formats: PNG, JPG, JPEG, WEBP'}), 400

        file.seek(0, os.SEEK_END)
        file_length = file.tell()
        file.seek(0)
        if file_length > 5 * 1024 * 1024:
            return jsonify({'error': 'File size exceeds 5 MB limit'}), 400

        ext = file.filename.rsplit('.', 1)[1].lower()
        unique_name = f"avatar_{user_id}_{int(time.time())}_{uuid.uuid4().hex[:8]}.{ext}"
        filepath = os.path.join(UPLOAD_AVATAR_FOLDER, unique_name)
        file.save(filepath)

        avatar_url = f"{request.host_url.rstrip('/')}/uploads/avatars/{unique_name}"
        updated_user = update_user_avatar(user_id, avatar_url)
        return jsonify({'message': 'Avatar updated successfully', 'avatarUrl': avatar_url, 'user': updated_user}), 200

    # 2. Base64 / JSON payload upload
    data = request.get_json(silent=True) or {}
    image_data = data.get('imageData')
    if image_data and isinstance(image_data, str) and image_data.startswith('data:image/') and ',' in image_data:
        header, base64_str = image_data.split(',', 1)
        mime_type = header.split(';')[0].split(':')[1]
        if mime_type not in ['image/png', 'image/jpeg', 'image/jpg', 'image/webp']:
            return jsonify({'error': 'Invalid image format. Allowed formats: PNG, JPG, JPEG, WEBP'}), 400

        try:
            raw_bytes = base64.b64decode(base64_str, validate=True)
        except (binascii.Error, ValueError):
            return jsonify({'error': 'Invalid base64 image encoding'}), 400

        if len(raw_bytes) > 5 * 1024 * 1024:
            return jsonify({'error': 'Image size exceeds 5 MB limit'}), 400

        ext = 'png' if 'png' in mime_type else ('webp' if 'webp' in mime_type else 'jpg')
        unique_name = f"avatar_{user_id}_{int(time.time())}_{uuid.uuid4().hex[:8]}.{ext}"
        filepath = os.path.join(UPLOAD_AVATAR_FOLDER, unique_name)
        with open(filepath, 'wb') as f:
            f.write(raw_bytes)

        avatar_url = f"{request.host_url.rstrip('/')}/uploads/avatars/{unique_name}"
        updated_user = update_user_avatar(user_id, avatar_url)
        return jsonify({'message': 'Avatar updated successfully', 'avatarUrl': avatar_url, 'user': updated_user}), 200

    return jsonify({'error': 'No image file or image data provided'}), 400


@app.route('/api/user/avatar', methods=['DELETE'])
@token_required
def api_delete_avatar():
    user_id = request.current_user['id']
    updated_user = delete_user_avatar(user_id)
    return jsonify({'message': 'Avatar removed successfully', 'user': updated_user}), 200


# ---------------- DASHBOARD & SESSIONS ---------------- #

@app.route('/api/dashboard/summary', methods=['GET'])
@token_required
def api_dashboard_summary():
    user = request.current_user
    user_id = user['id']
    streak_data = get_user_streak(user_id)
    score_data = calculate_dynamic_wellness_score(user_id)

    return jsonify({
        'user': user,
        'todayScreenMinutes': score_data['duration_minutes'],
        'targetDailyScreenMinutes': user['target_daily_screen_minutes'] if user else 480,
        'breaksTaken': score_data['breaks_taken'],
        'distanceWarnings': score_data['distance_warnings'],
        'avgBlinkRate': score_data['avg_blink_rate'],
        'eyeWellnessScore': score_data['total_score'],
        'scoreBreakdown': {
            'screenTimeScore': score_data['screen_score'],
            'breaksScore': score_data['breaks_score'],
            'distanceScore': score_data['distance_score'],
            'exerciseScore': score_data['exercise_score'],
            'blinkScore': score_data['blink_score']
        },
        'currentStreak': streak_data['current_streak'],
        'longestStreak': streak_data['longest_streak'],
        'weeklyStreakHistory': streak_data['weekly_history'],
        'eyeCoins': user['eye_coins'] if user else 100
    })


@app.route('/api/sessions/start', methods=['POST'])
@token_required
def api_start_session():
    user_id = request.current_user['id']
    active_session = start_or_restore_screen_session(user_id)
    return jsonify({
        'success': True,
        'session': active_session
    })


@app.route('/api/sessions/active', methods=['GET'])
@token_required
def api_get_active_session():
    user_id = request.current_user['id']
    stats = get_screen_time_stats(user_id)
    return jsonify({
        'success': True,
        'activeSession': stats['activeSession'],
        'completedTodayMinutes': stats.get('completedTodayMinutes', 0),
        'todayTotalMinutes': stats['todayTotalMinutes'],
        'sessionCountToday': stats.get('sessionCountToday', 1)
    })


@app.route('/api/sessions/heartbeat', methods=['POST'])
@token_required
def api_heartbeat_session():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    add_mins = _parse_int(data.get('additionalMinutes', 0), default=0, min_val=0, max_val=1440)
    dur_raw = data.get('durationMinutes')
    dur_mins = _parse_int(dur_raw, default=0, min_val=0, max_val=1440) if dur_raw is not None else None
    res = heartbeat_screen_session(user_id, additional_minutes=add_mins, duration_minutes=dur_mins)
    return jsonify(res)


@app.route('/api/sessions/finalize', methods=['POST'])
@token_required
def api_finalize_session():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    sess_id = data.get('sessionId')
    final_dur = data.get('finalDuration')
    res = finalize_screen_session(user_id, session_id=sess_id, final_duration=final_dur)
    return jsonify(res)


@app.route('/api/sessions/stats', methods=['GET'])
@token_required
def api_get_session_stats():
    user_id = request.current_user['id']
    stats = get_screen_time_stats(user_id)
    return jsonify({
        'success': True,
        'stats': stats
    })


@app.route('/api/screen-time/weekly', methods=['GET'])
@token_required
def api_get_weekly_screen_time_pulse():
    user_id = request.current_user['id']
    pulse_data = get_weekly_screen_time_pulse(user_id)
    return jsonify({
        'success': True,
        'data': pulse_data
    })


@app.route('/api/telemetry/comfort-risk', methods=['POST'])
@token_required
def api_evaluate_comfort_risk():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}

    blink_rate = _parse_float(data.get('blinkRate', 15.0), default=15.0, min_val=0.0, max_val=120.0)
    distance_cm = _parse_float(data.get('distanceCm', 50.0), default=50.0, min_val=5.0, max_val=300.0)
    face_ratio = _parse_float(data.get('faceRatio', 0.28), default=0.28, min_val=0.01, max_val=1.0)
    continuous_mins = _parse_int(data.get('continuousMinutes', 15), default=15, min_val=0, max_val=1440)
    breaks_taken = _parse_int(data.get('breaksTaken', 0), default=0, min_val=0, max_val=500)

    risk_eval = evaluate_eye_comfort_risk(
        user_id=user_id,
        blink_rate=blink_rate,
        distance_cm=distance_cm,
        face_ratio=face_ratio,
        continuous_mins=continuous_mins,
        breaks_taken=breaks_taken
    )

    log_comfort_risk(
        user_id=user_id,
        risk_level=risk_eval['risk_level'],
        risk_score=risk_eval['risk_score'],
        primary_reason=risk_eval['primary_reason'],
        factors_json=json.dumps(risk_eval['contributing_factors'])
    )

    return jsonify({
        'success': True,
        'comfortRisk': risk_eval
    })


@app.route('/api/telemetry/comfort-risk', methods=['GET'])
@token_required
def api_get_comfort_risk():
    user_id = request.current_user['id']
    latest_row = get_latest_comfort_risk(user_id)
    if latest_row:
        factors = json.loads(latest_row['contributing_factors_json']) if latest_row.get('contributing_factors_json') else []
        return jsonify({
            'success': True,
            'comfortRisk': {
                'user_id': user_id,
                'risk_level': latest_row['risk_level'],
                'risk_score': latest_row['risk_score'],
                'status_color': 'green' if latest_row['risk_level'] == 'Low Risk' else ('yellow' if latest_row['risk_level'] == 'Moderate Risk' else 'red'),
                'primary_reason': latest_row['primary_reason'],
                'contributing_factors': factors,
                'timestamp': latest_row['logged_at']
            }
        })
    else:
        default_risk = evaluate_eye_comfort_risk(user_id=user_id)
        return jsonify({
            'success': True,
            'comfortRisk': default_risk
        })


@app.route('/api/sessions/update', methods=['POST'])
@token_required
def api_update_session():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    duration_inc = _parse_int(data.get('additionalMinutes', 1), default=1, min_val=0, max_val=1440)
    
    heartbeat_screen_session(user_id, additional_minutes=duration_inc)
    return jsonify({'success': True})


@app.route('/api/sessions/break', methods=['POST'])
@token_required
def api_log_break():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    duration_seconds = _parse_int(data.get('durationSeconds', 20), default=20, min_val=5, max_val=600)
    log_break_event(user_id, status='completed', duration_seconds=duration_seconds)
    user = get_user_by_id(user_id)
    return jsonify({
        'success': True,
        'message': '20-20-20 Break recorded! Earned +10 Eye Coins.',
        'eyeCoins': user['eye_coins'] if user else 100
    })


@app.route('/api/telemetry/distance-warning', methods=['POST'])
@token_required
def api_distance_warning():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    dist_cm = _parse_float(data.get('distanceCm', 40.0), default=40.0, min_val=5.0, max_val=300.0)
    face_ratio = _parse_float(data.get('faceRatio', 0.38), default=0.38, min_val=0.01, max_val=1.0)

    log_distance_warning(user_id, distance_cm=dist_cm, face_ratio=face_ratio)
    return jsonify({'success': True, 'warningLogged': True})


@app.route('/api/desktop-notification', methods=['POST'])
def api_desktop_notification():
    """Triggers native Windows desktop toast notification over external apps via windows_toasts/WinRT."""
    data = request.get_json(silent=True) or {}
    title = data.get('title', 'EyeGuard AI')
    message = data.get('message', 'Wellness Alert')
    timeout = _parse_int(data.get('timeout', 5), default=5, min_val=1, max_val=30)

    try:
        success = send_desktop_toast(title, message, timeout_seconds=timeout)
        return jsonify({'success': success, 'notified': success}), 200
    except Exception as err:
        print("Desktop toast notification exception:", err)
        return jsonify({'success': False, 'error': str(err)}), 500



@app.route('/api/telemetry/blink-stats', methods=['GET', 'POST'])
@token_required
def api_blink_stats():
    user_id = request.current_user['id']
    if request.method == 'GET':
        logs = get_blink_history(user_id)
        return jsonify({'success': True, 'blinkLogs': logs})

    data = request.get_json(silent=True) or {}
    try:
        bpm = float(data.get('blinksPerMinute', 15.0))
        ear = float(data.get('eyeAspectRatio', 0.28))
        is_blinking = bool(data.get('isBlinking', False))
    except (ValueError, TypeError):
        return jsonify({'error': 'Invalid numeric parameters for telemetry'}), 400

    # Range validation
    bpm = max(0.0, min(120.0, bpm))
    ear = max(0.0, min(1.0, ear))

    log_blink_telemetry(user_id, bpm=bpm, ear=ear, is_blinking=is_blinking)
    return jsonify({'success': True, 'logged': True})


@app.route('/api/reminders/history', methods=['GET', 'POST'])
@token_required
def api_reminders_history():
    user_id = request.current_user['id']
    if request.method == 'GET':
        history = get_break_history(user_id)
        return jsonify({'success': True, 'breakHistory': history})

    data = request.get_json(silent=True) or {}
    status = str(data.get('status', 'completed'))
    if status not in ('completed', 'skipped', 'triggered'):
        return jsonify({'error': 'Invalid break status'}), 400

    duration = _parse_int(data.get('durationSeconds', 20), default=20, min_val=1, max_val=3600)
    res = log_break_event(user_id, status=status, duration_seconds=duration)
    return jsonify(res)


@app.route('/api/recommendations', methods=['GET'])
@token_required
def api_get_recommendations():
    user_id = request.current_user['id']
    res = generate_personalized_recommendations(user_id)
    return jsonify(res)


@app.route('/api/recommendations/dismiss', methods=['POST'])
@token_required
def api_dismiss_recommendation():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    rule_id = str(data.get('ruleId', ''))
    if not rule_id:
        return jsonify({'error': 'Missing ruleId'}), 400

    res = dismiss_recommendation(user_id, rule_id)
    return jsonify(res)


# ---------------- EXERCISE APIS ---------------- #

@app.route('/api/exercises/log', methods=['POST'])
@token_required
def api_log_exercise():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    exercise_id = data.get('exerciseId', 'palming')
    exercise_name = data.get('exerciseName', 'Palming Warmth')
    duration_seconds = _parse_int(data.get('durationSeconds', 60), default=60, min_val=1, max_val=3600)

    result = log_exercise(user_id, exercise_id, exercise_name, duration_seconds)
    streak_info = get_user_streak(user_id)
    user = get_user_by_id(user_id)

    return jsonify({
        'success': True,
        'message': result['message'],
        'streak': streak_info,
        'eyeCoins': user['eye_coins'] if user else 100
    })


# ---------------- GAMIFICATION (REWARDS, SCRATCH CARDS, BADGES) ---------------- #

# ---------------- EYEFiT ARENA ROUTES ---------------- #

@app.route('/api/eyefit/summary', methods=['GET'])
@token_required
def api_get_eyefit_summary():
    user_id = request.current_user['id']
    summary = get_eyefit_summary(user_id)
    return jsonify({
        'success': True,
        'data': summary
    })


@app.route('/api/eyefit/complete-mission', methods=['POST'])
@token_required
def api_complete_eyefit_mission():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    exercise_id = str(data.get('exerciseId', 'follow-orb'))
    exercise_name = str(data.get('exerciseName', 'Follow the Orb'))
    duration = _parse_int(data.get('durationSeconds', 40), default=40, min_val=1, max_val=3600)
    score = _parse_int(data.get('score', 95), default=95, min_val=0, max_val=100)

    res = complete_eyefit_mission(user_id, exercise_id, exercise_name, duration, score)
    return jsonify(res)


@app.route('/api/badges', methods=['GET'])
@token_required
def api_get_user_badges():
    user_id = request.current_user['id']
    badge_data = evaluate_user_badges(user_id)
    return jsonify({
        'success': True,
        'badges': badge_data['badges'],
        'newlyUnlocked': badge_data['newlyUnlocked'],
        'eyeCoins': badge_data['eyeCoins']
    })


@app.route('/api/coins', methods=['GET'])
@token_required
def api_get_user_coins():
    user_id = request.current_user['id']
    user = get_user_by_id(user_id)
    return jsonify({
        'success': True,
        'eyeCoins': user['eye_coins'] if user else 100
    })


@app.route('/api/progress', methods=['GET'])
@token_required
def api_get_user_progress():
    user_id = request.current_user['id']
    level_info = get_user_progress(user_id)
    return jsonify({
        'success': True,
        'progress': level_info
    })


@app.route('/api/missions', methods=['GET'])
@token_required
def api_get_daily_missions():
    user_id = request.current_user['id']
    missions_data = get_daily_missions(user_id)
    return jsonify({
        'success': True,
        'missions': missions_data['missions'],
        'newlyCompleted': missions_data['newlyCompleted']
    })


@app.route('/api/xp-history', methods=['GET'])
@token_required
def api_get_xp_history():
    user_id = request.current_user['id']
    history = get_xp_transactions(user_id)
    return jsonify({
        'success': True,
        'history': history
    })


@app.route('/api/rewards', methods=['GET'])
@token_required
def api_get_rewards():
    user = request.current_user
    res = get_rewards_catalog(user['id'])
    return jsonify(res)


@app.route('/api/rewards/purchase', methods=['POST'])
@app.route('/api/rewards/redeem', methods=['POST'])
@token_required
def api_redeem_reward():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    reward_id = int(data.get('rewardId', 0))

    res = redeem_reward(user_id, reward_id)
    if res.get('success'):
        return jsonify(res), 200
    return jsonify(res), 400


@app.route('/api/rewards/apply', methods=['POST'])
@token_required
def api_apply_reward():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    reward_id = int(data.get('rewardId', 0))

    res = apply_user_reward(user_id, reward_id)
    if res.get('success'):
        return jsonify(res), 200
    return jsonify(res), 400


@app.route('/api/profile/customization', methods=['GET'])
@token_required
def api_get_customization():
    user_id = request.current_user['id']
    res = get_user_customization(user_id)
    return jsonify({
        'success': True,
        'customization': res
    })


@app.route('/api/rewards/transactions', methods=['GET'])
@token_required
def api_get_coin_transactions():
    user_id = request.current_user['id']
    txs = get_coin_transactions(user_id)
    return jsonify({'transactions': txs})


@app.route('/api/scratch-cards', methods=['GET'])
@token_required
def api_get_scratch_cards():
    user_id = request.current_user['id']
    cards = get_user_scratch_cards(user_id)
    return jsonify({'scratchCards': cards})


@app.route('/api/scratch-cards/scratch', methods=['POST'])
@token_required
def api_scratch_card():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    card_id = _parse_int(data.get('cardId', 0), default=0, min_val=0)
    if card_id <= 0:
        return jsonify({'success': False, 'error': 'Invalid cardId'}), 400

    res = scratch_card(user_id, card_id)
    if res.get('success'):
        return jsonify(res), 200
    return jsonify(res), 400


@app.route('/api/challenges', methods=['GET'])
@token_required
def api_get_challenges():
    user_id = request.current_user['id']
    res = get_user_challenges(user_id)
    return jsonify(res)


@app.route('/api/challenges/claim', methods=['POST'])
@token_required
def api_claim_challenge():
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    challenge_id = str(data.get('challengeId', ''))
    if not challenge_id:
        return jsonify({'error': 'Missing challengeId'}), 400

    res = claim_challenge_reward(user_id, challenge_id)
    if res.get('success'):
        return jsonify(res), 200
    return jsonify(res), 400


@app.route('/api/level/summary', methods=['GET'])
@token_required
def api_get_level_summary():
    user_id = request.current_user['id']
    res = calculate_user_level(user_id)
    return jsonify(res)


# ---------------- REPORTS & NOTIFICATIONS ---------------- #

@app.route('/api/reports/summary', methods=['GET'])
@token_required
def api_reports_summary():
    user_id = request.current_user['id']
    summary = get_reports_summary(user_id)
    return jsonify(summary)


@app.route('/api/reports/analytics', methods=['GET'])
@token_required
def api_reports_analytics():
    user_id = request.current_user['id']
    range_param = request.args.get('range', '7days')
    days_map = {'today': 1, '7days': 7, '30days': 30}
    days = days_map.get(range_param, 7)

    analytics = get_analytics_report(user_id, days=days)
    return jsonify(analytics)


@app.route('/api/notifications', methods=['GET'])
@token_required
def api_get_notifications():
    user_id = request.current_user['id']
    notifs = get_user_notifications(user_id)
    return jsonify({'notifications': notifs})


@app.route('/api/notifications/read', methods=['POST'])
@token_required
def api_mark_notifications_read():
    user_id = request.current_user['id']
    mark_notifications_read(user_id)
    return jsonify({'success': True})


# ---------------- BACKGROUND CV & DESKTOP MONITORING APIS ---------------- #

@app.route('/api/monitor/start', methods=['POST'])
@token_required
def api_monitor_start():
    """Starts continuous background computer vision monitoring for authenticated user."""
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    settings = data.get('settings') or get_user_settings(user_id)
    res = background_monitor.start(user_id, settings=settings)
    return jsonify(res)


@app.route('/api/monitor/pause', methods=['POST'])
@token_required
def api_monitor_pause():
    """Pauses background computer vision monitoring without ending session."""
    user_id = request.current_user['id']
    if background_monitor.user_id is not None and background_monitor.user_id != user_id:
        return jsonify({'success': False, 'error': 'Cannot control another user monitoring session'}), 403
    res = background_monitor.pause()
    return jsonify(res)


@app.route('/api/monitor/resume', methods=['POST'])
@token_required
def api_monitor_resume():
    """Resumes background computer vision monitoring safely."""
    user_id = request.current_user['id']
    if background_monitor.user_id is not None and background_monitor.user_id != user_id:
        return jsonify({'success': False, 'error': 'Cannot control another user monitoring session'}), 403
    res = background_monitor.resume()
    return jsonify(res)


@app.route('/api/monitor/stop', methods=['POST'])
@token_required
def api_monitor_stop():
    """Stops background monitoring, terminates worker thread, and releases camera hardware."""
    user_id = request.current_user['id']
    if background_monitor.user_id is not None and background_monitor.user_id != user_id:
        return jsonify({'success': True, 'state': 'stopped'})
    res = background_monitor.stop()
    return jsonify(res)


@app.route('/api/monitor/status', methods=['GET'])
@token_required
def api_monitor_status():
    """Returns live telemetry, blink counts, BPM, distance, comfort risk, and screen-time metrics."""
    user_id = request.current_user['id']
    status_data = background_monitor.get_status(requesting_user_id=user_id)
    return jsonify({
        'success': True,
        'status': status_data
    })


@app.route('/api/monitor/settings', methods=['POST'])
@token_required
def api_monitor_settings():
    """Updates user notification and distance sensitivity settings live during monitoring."""
    user_id = request.current_user['id']
    data = request.get_json(silent=True) or {}
    saved = update_user_settings(user_id, data)
    if background_monitor.user_id == user_id:
        background_monitor.update_settings(saved)
    return jsonify({'success': True, 'settings': saved})


@app.route('/api/monitor/sound-test', methods=['POST'])
def api_monitor_sound_test():
    """Plays native Windows test sound for specified alert category."""
    data = request.get_json(silent=True) or {}
    category = data.get('category', '202020')
    audio_service.play_test_sound(category)
    return jsonify({'success': True, 'category': category})


# ---------------- VIDEO STREAMING (OPENCV FEED) ---------------- #

def generate_webcam_frames():
    """Streams processed video feed directly from the active background monitor with zero device lock contention."""
    import numpy as np
    while True:
        frame_bytes = background_monitor.get_latest_frame_bytes()
        if frame_bytes is not None:
            yield (b'--frame\r\n'
                   b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
        else:
            # If monitor not running, generate placeholder standby frame
            blank = np.zeros((480, 640, 3), dtype=np.uint8)
            cv2.putText(blank, "EyeGuard AI - Camera Standby", (130, 230),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, (148, 163, 184), 2)
            cv2.putText(blank, "Click 'Start Monitoring' to activate camera", (125, 270),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (100, 116, 139), 1)
            ret, buf = cv2.imencode('.jpg', blank)
            if ret:
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + buf.tobytes() + b'\r\n')
        time.sleep(0.055)


@app.route('/video_feed')
def video_feed():
    """Video streaming route for direct OpenCV webcam display."""
    return Response(generate_webcam_frames(), mimetype='multipart/x-mixed-replace; boundary=frame')


# ---------------- GLOBAL ERROR HANDLERS ---------------- #

@app.errorhandler(404)
def not_found_error(error):
    return jsonify({'error': 'Not Found', 'message': 'The requested endpoint or resource was not found on the EyeGuard server.'}), 404


@app.errorhandler(405)
def method_not_allowed_error(error):
    return jsonify({'error': 'Method Not Allowed', 'message': 'The HTTP method is not allowed for this route.'}), 405


@app.errorhandler(500)
def internal_server_error(error):
    return jsonify({'error': 'Internal Server Error', 'message': 'An unexpected backend error occurred. Please try again.'}), 500


def _cleanup_on_exit():
    try:
        background_monitor.stop()
    except Exception:
        pass
    try:
        shared_face_mesh_provider.close()
    except Exception:
        pass


atexit.register(_cleanup_on_exit)


if __name__ == '__main__':
    port = _parse_int(os.environ.get('PORT', 5000), default=5000, min_val=1, max_val=65535)
    debug_mode = os.environ.get('FLASK_DEBUG', 'false').lower() == 'true'
    print(f"Starting EyeGuard AI Python Flask Server on http://127.0.0.1:{port}...")
    app.run(host='0.0.0.0', port=port, debug=debug_mode, use_reloader=False)
