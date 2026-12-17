# EyeGuard AI — Smart Digital Eye Care & Ocular Ergonomics Assistant

EyeGuard AI is an AI-powered digital eye care assistant combining real-time computer vision (OpenCV & MediaPipe Face Mesh / FaceLandmarker), active screen-time tracking, 20-20-20 break reminders, an explainable Eye Wellness Score engine, personalized ergonomic recommendations, guided ocular exercises, SQLite data persistence, and a gamified reward system.

---

## Python Version Compatibility

| Status | Python Version | Notes |
| --- | --- | --- |
| **Minimum (Full Features)** | **3.11** | Required by `windows-toasts>=1.3.0` for native WinRT toast notifications. (Python 3.10 works using the built-in PowerShell toast fallback.) |
| **Recommended** | **3.12** | Broadest prebuilt wheel compatibility across MediaPipe, OpenCV, NumPy, PyWebView, and Windows-Toasts. |
| **Maximum / Tested on This Machine** | **3.14 (3.14.5)** | Fully verified with `mediapipe>=1.0.1` (`FaceLandmarker` Tasks API + `models/face_landmarker.task`), `opencv-python`, `numpy`, `Flask`, `pywebview`, and `windows-toasts`. |

> **Windows Application Control Note:** On Windows systems where `pip.exe` is blocked by Application Control / Device Guard, always invoke `python -m pip` instead of `pip.exe`. When creating `.venv` on a system where newly downloaded unsigned `.pyd`/`.dll` binaries inside user folders are blocked by Application Control, create the venv with `--system-site-packages` so it uses your pre-approved Python site-packages while keeping an isolated `.venv` interpreter.

---

## Quick Installation (Windows)

### Prerequisites
- **Python**: 3.11 – 3.14 (tested on Python 3.14.5)
- **Node.js**: v18.0.0 or higher (with `npm`)
- **Webcam**: Optional for live distance & blink tracking (gracefully handled when unavailable)

### 1. Create & Configure Virtual Environment

Run from the project root (`eyeguard-ai_-smart-digital-eye-care-assistant (2)`):

```powershell
python -m venv --system-site-packages .venv
.venv\Scripts\python.exe -m pip install -r EyeGuardAI\requirements.txt
```

If `EyeGuardAI\models\face_landmarker.task` is not present (required for MediaPipe Tasks API on Python 3.13 / 3.14):

```powershell
New-Item -ItemType Directory -Force -Path EyeGuardAI\models | Out-Null
Invoke-WebRequest -Uri "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task" -OutFile "EyeGuardAI\models\face_landmarker.task"
```

### 2. Install Frontend Dependencies & Build

```powershell
npm install
npm run build
```

---

## Starting EyeGuard AI

### Option A: One-Click Windows Launcher (Recommended)

Double-click or run:

```bat
run_eyeguard.bat
```

This verifies `.venv`, Python version, and core packages, then launches:
- **Frontend UI (Vite):** `http://localhost:3000`
- **Backend API (Flask):** `http://127.0.0.1:5000`

### Option B: Manual Startup

**Terminal 1 — Flask Backend:**
```powershell
cd EyeGuardAI
..\.venv\Scripts\python.exe app.py
```

**Terminal 2 — Vite Frontend:**
```powershell
npm run dev
```

### Option C: Desktop App (PyWebView + System Tray)

```powershell
.venv\Scripts\python.exe desktop_app.py
```

---

## Automated Verification Tests

Run the comprehensive backend, database, computer vision, and integration test suite:

```powershell
.venv\Scripts\python.exe EyeGuardAI\tests\test_eyeguard_suite.py
```

Run frontend typecheck and production build:

```powershell
npm run lint
npm run build
```

---

## Project Structure

- `EyeGuardAI/app.py` — Flask REST API, JWT auth, SPA fallback, video feed endpoint
- `EyeGuardAI/database/db_manager.py` — SQLite persistence, migrations, wellness & gamification engines
- `EyeGuardAI/database/schema.sql` — Relational SQLite schema (17+ tables)
- `EyeGuardAI/camera/` — Unified `FaceMeshProvider` (`solutions` + `tasks`), `BlinkDetector`, `DistanceDetector`
- `EyeGuardAI/services/` — `BackgroundMonitorEngine`, `WindowsAudioService`, `desktop_notifier`, `eye_comfort_risk`
- `EyeGuardAI/models/face_landmarker.task` — MediaPipe FaceLandmarker TFLite model bundle
- `src/` — React 19 + TypeScript + Tailwind CSS frontend
- `run_eyeguard.bat` — Error-checked Windows startup launcher
