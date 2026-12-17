"""
EyeGuard AI: Eye Comfort Risk Engine
Evaluates live screen-use comfort risk levels (Low Risk, Moderate Risk, Elevated Risk)
independently from the long-term Eye Wellness Score.
"""

from datetime import datetime

def evaluate_eye_comfort_risk(user_id=1, blink_rate=15.0, distance_cm=50.0, face_ratio=0.28, continuous_mins=15, breaks_taken=0, distance_warnings_today=0):
    """
    Evaluates real-time screen-use comfort risk levels (0-100 risk score).
    Factors evaluated:
    1. Live Blink Rate (0-30 pts)
    2. Live Viewing Distance / Face Ratio (0-30 pts)
    3. Continuous Screen Usage Duration (0-25 pts)
    4. Overdue 20-20-20 Break Adherence (0-15 pts)
    """
    blink_pts = 0
    distance_pts = 0
    session_pts = 0
    break_pts = 0

    contributing_factors = []

    # 1. Blink Rate Evaluation (0 - 30 pts)
    if blink_rate < 10.0:
        blink_pts = 30
        contributing_factors.append({
            'factor': 'Blink Activity',
            'severity': 'high',
            'message': 'Blink frequency is low (< 10 bpm) during active screen use.'
        })
    elif blink_rate < 13.0:
        blink_pts = 15
        contributing_factors.append({
            'factor': 'Blink Activity',
            'severity': 'medium',
            'message': 'Blink frequency is slightly reduced.'
        })
    else:
        contributing_factors.append({
            'factor': 'Blink Activity',
            'severity': 'normal',
            'message': 'Blink frequency is within a comfortable range.'
        })

    # 2. Viewing Distance Evaluation (0 - 30 pts)
    if distance_cm < 35.0 or face_ratio > 0.40:
        distance_pts = 30
        contributing_factors.append({
            'factor': 'Viewing Distance',
            'severity': 'high',
            'message': 'Viewing distance is consistently too close (< 35 cm).'
        })
    elif distance_cm < 45.0 or face_ratio > 0.32:
        distance_pts = 15
        contributing_factors.append({
            'factor': 'Viewing Distance',
            'severity': 'medium',
            'message': 'Viewing distance is slightly close.'
        })
    else:
        contributing_factors.append({
            'factor': 'Viewing Distance',
            'severity': 'normal',
            'message': 'Viewing distance is in an ergonomic range (> 45 cm).'
        })

    # 3. Continuous Screen Duration Evaluation (0 - 25 pts)
    if continuous_mins >= 50:
        session_pts = 25
        contributing_factors.append({
            'factor': 'Continuous Usage',
            'severity': 'high',
            'message': 'Long continuous screen session without a rest break.'
        })
    elif continuous_mins >= 30:
        session_pts = 12
        contributing_factors.append({
            'factor': 'Continuous Usage',
            'severity': 'medium',
            'message': 'Continuous screen session is getting long (> 30 mins).'
        })
    else:
        contributing_factors.append({
            'factor': 'Continuous Usage',
            'severity': 'normal',
            'message': 'Continuous screen duration is well-paced.'
        })

    # 4. Overdue 20-20-20 Break Evaluation (0 - 15 pts)
    expected_breaks = max(0, continuous_mins // 30)
    if expected_breaks > breaks_taken:
        break_pts = 15
        contributing_factors.append({
            'factor': 'Break Adherence',
            'severity': 'medium',
            'message': 'A 20-20-20 eye rest break is recommended.'
        })

    # Total Risk Score (0 - 100)
    risk_score = min(100, blink_pts + distance_pts + session_pts + break_pts)

    # Determine Risk Level & Primary Reason
    if risk_score > 60:
        risk_level = 'Elevated Risk'
        status_color = 'red'
    elif risk_score > 25:
        risk_level = 'Moderate Risk'
        status_color = 'yellow'
    else:
        risk_level = 'Low Risk'
        status_color = 'green'

    # Select Primary Concise Reason (Non-Medical)
    high_factors = [f['message'] for f in contributing_factors if f['severity'] == 'high']
    medium_factors = [f['message'] for f in contributing_factors if f['severity'] == 'medium']

    if len(high_factors) >= 2:
        primary_reason = "Multiple comfort warning conditions are active."
    elif len(high_factors) == 1:
        primary_reason = high_factors[0]
    elif len(medium_factors) > 0:
        primary_reason = medium_factors[0]
    else:
        primary_reason = "Screen-use comfort conditions are optimal."

    timestamp_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

    return {
        'user_id': user_id,
        'risk_level': risk_level,
        'risk_score': risk_score,
        'status_color': status_color,
        'primary_reason': primary_reason,
        'contributing_factors': contributing_factors,
        'breakdown_scores': {
            'blink_pts': blink_pts,
            'distance_pts': distance_pts,
            'session_pts': session_pts,
            'break_pts': break_pts
        },
        'timestamp': timestamp_str
    }
