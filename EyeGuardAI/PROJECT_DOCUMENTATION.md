# EyeGuard AI: Smart Digital Eye Care Assistant
### Final-Year B.Tech Computer Science & Engineering Major Project

---

## 1. Executive Summary & Purpose
With prolonged exposure to visual display terminals (VDTs), over 65% of computer users suffer from **Computer Vision Syndrome (CVS)** or Digital Eye Strain (DES), characterized by ocular dry eye, asthenopia, blurred vision, and ciliary muscle spasms.

**EyeGuard AI** is a non-invasive, proactive digital eye wellness and behavioral modification assistant. It integrates real-time computer vision (OpenCV & MediaPipe Face Mesh), algorithmic screen distance monitoring, Eye Aspect Ratio (EAR) blink frequency analysis, 20-20-20 rule enforcement, and structured ocular relaxation routines backed by SQLite persistent storage.

> **Important Academic Disclaimer**: EyeGuard AI is an awareness, habit tracking, and ergonomics reminder system. It is strictly **NOT** a medical diagnosis or disease treatment platform.

---

## 2. System Architecture

```
+-------------------------------------------------------------------------+
|                              USER CLIENT                                |
|  [ Modern UI: Dashboard | Webcam Monitor | 20-20-20 | Exercises | Stats ] |
+------------------------------------+------------------------------------+
                                     |
              +----------------------+----------------------+
              |                                             |
              v                                             v
+-----------------------------+               +---------------------------+
|  COMPUTER VISION SUBSYSTEM  |               |    FLASK REST / DB API    |
| - MediaPipe 468 Face Mesh   |               | - Session Auth & CRUD     |
| - Inter-Pupillary Distance  |               | - Screen Time Logger      |
| - Eye Aspect Ratio (EAR)    |               | - Anti-Duplicate Streak   |
| - Blink Frequency Tracker   |               | - Wellness Score Engine   |
+-----------------------------+               +-------------+-------------+
                                                            |
                                                            v
                                              +---------------------------+
                                              |       SQLite DATABASE     |
                                              | - users, sessions, streaks|
                                              | - exercises, reports      |
                                              +---------------------------+
```

---

## 3. Mathematical Models & Formulations

### A. Real-Time Screen Distance Estimation
Distance from the user's cornea to the screen monitor ($D$) is approximated using pinhole camera geometry and facial bounding box proportions:

$$D = \frac{H_{\text{real}} \times f}{H_{\text{pixels}}}$$

Where:
- $H_{\text{real}}$: Standard anthropometric human facial height ($\approx 19.5 \text{ cm}$).
- $f$: Calibrated focal length in pixels.
- $H_{\text{pixels}}$: Detected bounding box height in frame coordinates ($y_{\max} - y_{\min}$).

**Distance Decision Rules:**
- $\text{Face Ratio} > (\theta_{\text{threshold}} + 0.04) \implies$ **"Move Back! Too Close (<45cm)"**
- $0.16 \le \text{Face Ratio} \le \theta_{\text{threshold}} \implies$ **"Good Distance (50–70cm)"**
- $\text{Face Ratio} < 0.16 \implies$ **"Far Distance (>85cm)"**

---

### B. Blink Detection & Eye Aspect Ratio (EAR)
For each detected face, MediaPipe extracts 6 coordinates around each eye socket:
- **Left Eye Indices**: $P_1(33), P_2(160), P_3(158), P_4(133), P_5(153), P_6(144)$
- **Right Eye Indices**: $P_1(362), P_2(385), P_3(387), P_4(263), P_5(373), P_6(380)$

The Eye Aspect Ratio (Soukupová and Čech, 2016) is formulated as:

$$\text{EAR} = \frac{\|P_2 - P_6\| + \|P_3 - P_5\|}{2 \cdot \|P_1 - P_4\|}$$

**State Machine Logic:**
- When eyes are open, $\text{EAR} \approx 0.28 - 0.35$.
- When eyelid closes, $\text{EAR}$ drops rapidly below threshold ($\text{EAR}_{\text{th}} = 0.21$).
- If $\text{EAR} < \text{EAR}_{\text{th}}$ for $2 \le N_{\text{frames}} \le 8$, a valid physiological blink is recorded.
- Blinks per Minute ($\text{BPM}$) are calculated over a rolling 60-second window. Normal rate: **12–18 BPM**. Lower rates ($<10\text{ BPM}$) trigger dry-eye hydration reminders.

---

### C. Eye Wellness Score Algorithm (0–100 Scale)
$$\text{Score} = S_{\text{Screen}} + S_{\text{Breaks}} + S_{\text{Distance}} + S_{\text{Exercise}} + S_{\text{Blink}}$$

1. **Screen Time Compliance ($S_{\text{Screen}} \in [10, 30]$)**:
   $$S_{\text{Screen}} = \max\left(10, 30 - 5 \times \frac{\max(0, T_{\text{actual}} - T_{\text{target}})}{60}\right)$$
2. **20-20-20 Break Compliance ($S_{\text{Breaks}} \in [0, 25]$)**:
   $$S_{\text{Breaks}} = \min\left(25, \frac{\text{Breaks Taken}}{\lceil T_{\text{screen}} / 30 \rceil} \times 25\right)$$
3. **Distance Discipline ($S_{\text{Distance}} \in [5, 20]$)**:
   $$S_{\text{Distance}} = \max(5, 20 - 2 \times N_{\text{warnings}})$$
4. **Exercise Completion ($S_{\text{Exercise}} \in [3, 15]$)**:
   $15\text{ pts}$ for $\ge 2$ exercises, $10\text{ pts}$ for 1 exercise, $3\text{ pts}$ for 0.
5. **Blink Rate Health ($S_{\text{Blink}} \in [4, 10]$)**:
   $10\text{ pts}$ for $12 \le \text{BPM} \le 22$; $7\text{ pts}$ for $10 \le \text{BPM} < 12$; $4\text{ pts}$ for $\text{BPM} < 10$.

---

## 4. SQLite Database Schema (Entity-Relationship)

- **users** (`id`, `name`, `email`, `password_hash`, `target_daily_screen_minutes`, `wears_glasses`, `created_at`)
- **user_settings** (`user_id`, `break_interval_minutes`, `distance_threshold_ratio`, `distance_audio_alert`, `blink_low_alert`)
- **screen_sessions** (`id`, `user_id`, `start_time`, `end_time`, `duration_minutes`, `breaks_taken`, `distance_warnings_count`, `average_blink_rate`, `wellness_score`, `session_date`)
- **exercise_history** (`id`, `user_id`, `exercise_id`, `exercise_name`, `duration_seconds`, `log_date`)
- **streaks** (`user_id`, `current_streak`, `longest_streak`, `last_completed_date`)
- **wellness_reports** (`id`, `user_id`, `report_date`, `score`, `screen_score`, `breaks_score`, `distance_score`, `exercise_score`, `blink_score`)

---

## 5. B.Tech Viva Frequently Asked Questions

**Q1: Why is MediaPipe used instead of Haar Cascades?**
*Answer:* Haar cascades only yield 2D bounding boxes and are vulnerable to head rotations and illumination variations. MediaPipe Face Mesh yields 468 high-precision 3D facial landmarks with landmark tracking in sub-milliseconds on CPU, enabling accurate Eye Aspect Ratio calculation.

**Q2: How does the system prevent duplicate streak abuse?**
*Answer:* The `log_exercise` routine checks `streaks.last_completed_date`. If the user completes multiple exercises in the same 24-hour day, individual exercise log entries are added to `exercise_history`, but `current_streak` is updated at most once per calendar date.

**Q3: How is user privacy guaranteed during webcam monitoring?**
*Answer:* Video frames are processed entirely in volatile memory (RAM) on a frame-by-frame basis. No video streams, raw camera images, or facial photographs are saved to disk or transmitted to external servers.
